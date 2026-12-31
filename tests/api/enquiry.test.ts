import { beforeEach, describe, expect, it, vi } from "vitest";

const addMock = vi.fn().mockResolvedValue({ id: "mock-enquiry-id" });
let adminDbMock: unknown = {
  collection: () => ({
    add: addMock,
  }),
};

// FieldValue now ships from our REST shim rather than firebase-admin, so it is
// mocked from the same module as getAdminDb.
vi.mock("@/lib/firebase-admin", () => ({
  getAdminDb: () => adminDbMock,
  FieldValue: {
    serverTimestamp: vi.fn().mockReturnValue("__SERVER_TIMESTAMP__"),
  },
}));

import { POST } from "@/app/api/enquiry/route";
import { resetRateLimitMemory } from "@/lib/rate-limit";
import { scoreSubmission } from "@/lib/spam-check";

const validBody = {
  name: "Jane Smith",
  email: "jane@example.com",
  phone: "07700900000",
  service: "Initial Assessment",
  message: "I would like help with recurring shoulder pain after exercise.",
};

function makeRequest(body: object): Request {
  return new Request("http://localhost/api/enquiry", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("POST /api/enquiry", () => {
  beforeEach(() => {
    resetRateLimitMemory();
    vi.unstubAllEnvs();
    adminDbMock = {
      collection: () => ({
        add: addMock,
      }),
    };
    addMock.mockClear();
    global.fetch = vi.fn().mockResolvedValue(new Response("{}", { status: 200 }));
  });

  it("saves enquiry and reports email as unsent when Resend is not configured", async () => {
    const res = await POST(makeRequest(validBody));

    expect(res.status).toBe(200);
    expect(addMock).toHaveBeenCalledOnce();
    expect(global.fetch).not.toHaveBeenCalled();

    const data = (await res.json()) as { ok: boolean; emailSent: boolean; emailReason: string };
    expect(data).toMatchObject({
      ok: true,
      saved: true,
      emailSent: false,
      emailReason: "missing-api-key",
    });
  });

  it("sends notification email when Resend is configured", async () => {
    vi.stubEnv("RESEND_API_KEY", "resend_test_key");
    vi.stubEnv("ENQUIRY_EMAIL_TO", "hello@physioonclick.co.uk");

    const res = await POST(makeRequest(validBody));

    expect(res.status).toBe(200);
    expect(global.fetch).toHaveBeenCalledWith(
      "https://api.resend.com/emails",
      expect.objectContaining({
        method: "POST",
        headers: expect.objectContaining({
          Authorization: "Bearer resend_test_key",
        }),
      }),
    );

    const data = (await res.json()) as { ok: boolean; emailSent: boolean; emailReason: string };
    expect(data).toMatchObject({
      ok: true,
      saved: true,
      emailSent: true,
      emailReason: "",
    });
  });

  it("still sends notification email when server Firestore is not configured", async () => {
    adminDbMock = null;
    vi.stubEnv("RESEND_API_KEY", "resend_test_key");

    const res = await POST(makeRequest(validBody));

    expect(res.status).toBe(200);
    expect(addMock).not.toHaveBeenCalled();
    expect(global.fetch).toHaveBeenCalledOnce();

    const data = (await res.json()) as {
      ok: boolean;
      saved: boolean;
      saveReason: string;
      emailSent: boolean;
    };
    expect(data).toMatchObject({
      ok: true,
      saved: false,
      saveReason: "missing-admin-db",
      emailSent: true,
    });
  });

  it.each([
    ["invalid email", { email: "not-an-email" }, "Enter a valid email address."],
    ["email without TLD", { email: "jane@example" }, "Enter a valid email address."],
    ["over-long email", { email: "a".repeat(250) + "@b.co" }, "Enter a valid email address."],
    ["over-long name", { name: "x".repeat(81) }, "Name must be 80 characters or fewer."],
    ["junk phone", { phone: "not a phone" }, "Enter a valid UK phone number, or leave this blank."],
    ["over-long message", { message: "x".repeat(2001) }, "Keep this to 2000 characters or fewer."],
    ["too-short message", { message: "help" }, "Add a little more detail so the enquiry can be triaged properly."],
    ["over-long service", { service: "x".repeat(201) }, "Missing required enquiry fields."],
  ])("returns 400 for %s", async (_label, overrides, error) => {
    const res = await POST(makeRequest({ ...validBody, ...overrides }));

    expect(res.status).toBe(400);
    expect(addMock).not.toHaveBeenCalled();
    const data = (await res.json()) as { error: string };
    expect(data.error).toBe(error);
  });

  it("accepts a blank phone", async () => {
    const res = await POST(makeRequest({ ...validBody, phone: "" }));

    expect(res.status).toBe(200);
    expect(addMock).toHaveBeenCalledOnce();
  });

  it("returns 400 when required fields are missing", async () => {
    const { email: _removed, ...withoutEmail } = validBody;

    const res = await POST(makeRequest(withoutEmail));

    expect(res.status).toBe(400);
    expect(addMock).not.toHaveBeenCalled();
    const data = (await res.json()) as { error: string };
    expect(data.error).toBe("Missing required enquiry fields.");
  });
});

describe("POST /api/enquiry abuse protection", () => {
  beforeEach(() => {
    resetRateLimitMemory();
    addMock.mockClear();
    adminDbMock = { collection: () => ({ add: addMock }) };
  });

  it("keeps a message whose hidden field was filled (autofill) and marks it", async () => {
    const res = await POST(makeRequest({ ...validBody, hp_ref: "http://spam.example" }));
    expect(res.status).toBe(200);
    expect(addMock.mock.calls[0][0]).toMatchObject({ name: "Jane Smith", possibleSpam: true });
  });

  it("rate limits a client after 3 enquiries per minute", async () => {
    const statuses: number[] = [];
    for (let i = 0; i < 4; i++) {
      statuses.push((await POST(makeRequest(validBody))).status);
    }
    expect(statuses.slice(0, 3).every((s) => s !== 429)).toBe(true);
    expect(statuses[3]).toBe(429);
  });
});

describe("POST /api/enquiry spam filter", () => {
  const heldAddMock = vi.fn();
  const blockedGetMock = vi.fn();

  const pitch =
    "Dear team at PhysioOnClick, I've been building websites and automations for several years. I took a close " +
    "look at your website and found an error. I'll build you a preview of a new website, free and without " +
    "obligation. Try my phone assistant at https://example-systems.com/en/physioonclick . If this isn't of " +
    "interest, reply with Unsubscribe or Stop. WhatsApp +41 76 123 45 67";

  function spamDb() {
    return {
      collection: (name: string) => {
        if (name === "heldEnquiries") return { add: heldAddMock };
        if (name === "blockedSenders") return { doc: (id: string) => ({ get: () => blockedGetMock(id) }) };
        return { add: addMock };
      },
    };
  }

  beforeEach(() => {
    resetRateLimitMemory();
    vi.unstubAllEnvs();
    vi.stubEnv("RESEND_API_KEY", "resend_test_key");
    adminDbMock = spamDb();
    addMock.mockClear();
    heldAddMock.mockReset().mockResolvedValue({ id: "held-1" });
    blockedGetMock.mockReset().mockResolvedValue({ exists: false });
    global.fetch = vi.fn().mockResolvedValue(new Response("{}", { status: 200 }));
  });

  it("holds a cold sales pitch: saved apart, no alert email, sender sees the normal reply", async () => {
    const res = await POST(
      makeRequest({
        ...validBody,
        name: "Alex Example",
        email: "mail@examplestudio.eu",
        phone: "0761234567",
        message: pitch,
      }),
    );

    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ ok: true, saved: true, emailSent: true });
    expect(addMock).not.toHaveBeenCalled();
    expect(global.fetch).not.toHaveBeenCalled();
    expect(heldAddMock).toHaveBeenCalledOnce();
    expect(heldAddMock.mock.calls[0][0]).toMatchObject({
      name: "Alex Example",
      status: "held",
      spamHeld: true,
      heldBy: "auto",
    });
    expect(heldAddMock.mock.calls[0][0].spamScore).toBeGreaterThanOrEqual(6);
    expect(heldAddMock.mock.calls[0][0].spamReasons.length).toBeGreaterThan(0);
  });

  it("delivers a normal patient enquiry as before (saved to enquiries, alert email sent)", async () => {
    const res = await POST(makeRequest(validBody));

    expect(res.status).toBe(200);
    expect(heldAddMock).not.toHaveBeenCalled();
    expect(addMock).toHaveBeenCalledOnce();
    expect(addMock.mock.calls[0][0]).toMatchObject({ status: "new", possibleSpam: false });
    expect(global.fetch).toHaveBeenCalledOnce();
  });

  it("delivers a middling score with a [Possible spam] label instead of holding it", async () => {
    const message = "Hello, we would love to discuss a partnership with your clinic. Details are at www.example-sites.com.";
    expect(scoreSubmission({ ...validBody, message }).level).toBe("borderline");
    const res = await POST(makeRequest({ ...validBody, message }));

    expect(res.status).toBe(200);
    expect(heldAddMock).not.toHaveBeenCalled();
    expect(addMock.mock.calls[0][0]).toMatchObject({ status: "new", possibleSpam: true });
    const sent = JSON.parse((global.fetch as ReturnType<typeof vi.fn>).mock.calls[0][1].body);
    expect(sent.subject).toMatch(/^\[Possible spam\] /);
  });

  it("holds anything from a sender the owner marked as spam, whatever the wording", async () => {
    blockedGetMock.mockImplementation(async (id: string) => ({ exists: id === "email:jane@example.com" }));

    const res = await POST(makeRequest(validBody));

    expect(res.status).toBe(200);
    expect(heldAddMock).toHaveBeenCalledOnce();
    expect(heldAddMock.mock.calls[0][0]).toMatchObject({ heldBy: "blocked-sender" });
    expect(heldAddMock.mock.calls[0][0].spamReasons[0]).toMatch(/marked as spam/);
    expect(addMock).not.toHaveBeenCalled();
    expect(global.fetch).not.toHaveBeenCalled();
  });

  it("also recognises a blocked phone number written with +44", async () => {
    blockedGetMock.mockImplementation(async (id: string) => ({ exists: id === "phone:07700900000" }));

    await POST(makeRequest({ ...validBody, phone: "+44 7700 900000" }));

    expect(heldAddMock).toHaveBeenCalledOnce();
  });

  it("delivers normally if the blocklist lookup breaks (never lose a real message)", async () => {
    blockedGetMock.mockRejectedValue(new Error("firestore down"));

    const res = await POST(makeRequest(validBody));

    expect(res.status).toBe(200);
    expect(heldAddMock).not.toHaveBeenCalled();
    expect(addMock).toHaveBeenCalledOnce();
  });

  it("delivers a pitch normally, labelled, if saving it as held fails", async () => {
    heldAddMock.mockRejectedValue(new Error("write failed"));

    const res = await POST(makeRequest({ ...validBody, message: pitch, phone: "0761234567" }));

    expect(res.status).toBe(200);
    expect(addMock).toHaveBeenCalledOnce();
    expect(addMock.mock.calls[0][0]).toMatchObject({ possibleSpam: true });
    const sent = JSON.parse((global.fetch as ReturnType<typeof vi.fn>).mock.calls[0][1].body);
    expect(sent.subject).toMatch(/^\[Possible spam\] /);
  });

  it("still rejects invalid fields with 400 before any spam logic", async () => {
    const res = await POST(makeRequest({ ...validBody, email: "not-an-email", message: pitch }));

    expect(res.status).toBe(400);
    expect(heldAddMock).not.toHaveBeenCalled();
    expect(addMock).not.toHaveBeenCalled();
  });
});
