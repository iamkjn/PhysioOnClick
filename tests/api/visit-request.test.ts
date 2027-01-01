import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const addMock = vi.fn();
const heldAddMock = vi.fn();
const blockedGetMock = vi.fn();
let dbAvailable = true;
vi.mock("@/lib/firebase-admin", () => ({
  getAdminDb: () =>
    dbAvailable
      ? {
          collection: (name: string) => {
            if (name === "heldEnquiries") return { add: heldAddMock };
            if (name === "blockedSenders") return { doc: (id: string) => ({ get: () => blockedGetMock(id) }) };
            return { add: addMock };
          },
        }
      : null,
  FieldValue: { serverTimestamp: vi.fn().mockReturnValue("__TS__") },
}));

import { POST } from "@/app/api/visit-request/route";
import { resetRateLimitMemory } from "@/lib/rate-limit";

const fetchMock = vi.fn();

function req(body: object) {
  return new Request("http://localhost/api/visit-request", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

const valid = {
  name: "John Smith",
  phone: "07518 953611",
  email: "john@example.com",
  postcode: "g72 8fe",
  town: "Cambuslang",
  gender: "male",
  dateOfBirth: "1950-04-02",
  preferredDate: "2026-11-27",
  preferredTime: "morning",
  times: ["weekday-evening", "sunday"],
  note: "Struggling to walk far",
  channel: "fb-cambuslang",
  consent: true,
};

describe("POST /api/visit-request", () => {
  beforeEach(() => {
    resetRateLimitMemory();
    dbAvailable = true;
    addMock.mockReset().mockResolvedValue({ id: "enq1" });
    fetchMock.mockReset().mockResolvedValue({ ok: true, text: async () => "" });
    vi.stubGlobal("fetch", fetchMock);
    process.env.RESEND_API_KEY = "re_test";
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    delete process.env.RESEND_API_KEY;
  });

  it("saves the request but sends no alert email from the dev site", async () => {
    vi.stubEnv("NEXT_PUBLIC_FIREBASE_PROJECT_ID", "physioonclick-dev");
    const res = await POST(req({ ...valid, via: "voice" }));
    expect(await res.json()).toMatchObject({ ok: true, saved: true });
    expect(addMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).not.toHaveBeenCalled();
    vi.unstubAllEnvs();
  });

  it("marks a request made with the voice assistant, in Enquiries and in the alert email", async () => {
    const res = await POST(req({ ...valid, via: "voice" }));
    expect(await res.json()).toMatchObject({ ok: true, saved: true });
    expect(addMock.mock.calls[0][0]).toMatchObject({ source: "voice-assistant", viaVoice: true });
    const email = JSON.parse(fetchMock.mock.calls[0][1].body as string);
    expect(email.html).toContain("Made with the voice assistant");
  });

  it("does not mark an ordinary form request as voice", async () => {
    await POST(req(valid));
    expect(addMock.mock.calls[0][0]).toMatchObject({ source: "visit-request-form" });
    expect(addMock.mock.calls[0][0]).not.toHaveProperty("viaVoice");
    const email = JSON.parse(fetchMock.mock.calls[0][1].body as string);
    expect(email.html).not.toContain("voice assistant");
  });

  it("saves the request to Enquiries and emails hello@ with a tap-to-call number", async () => {
    const res = await POST(req(valid));
    expect(await res.json()).toMatchObject({ ok: true, saved: true, emailSent: true, covered: true });

    expect(addMock.mock.calls[0][0]).toMatchObject({
      name: "John Smith",
      phone: "07518 953611",
      postcode: "G72 8FE",
      covered: true,
      visitTimes: ["weekday-evening", "sunday"],
      message: "Struggling to walk far",
      kind: "visit-request",
      channel: "fb-cambuslang",
      status: "new",
    });

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://api.resend.com/emails");
    const email = JSON.parse(init.body);
    expect(email.subject).toBe("Home visit request: John Smith, G72 8FE, Fri 27 Nov morning");
    expect(email.html).toContain('href="tel:+447518953611"');
    expect(email.html).toContain("Inside the home-visit area");
    expect(email.html).toContain("Facebook · Cambuslang");
  });

  it("flags a postcode outside the area in the email", async () => {
    await POST(req({ ...valid, postcode: "EH1 1AA" }));
    expect(addMock.mock.calls[0][0].covered).toBe(false);
    expect(JSON.parse(fetchMock.mock.calls[0][1].body).html).toContain("OUTSIDE the home-visit area");
  });

  it("takes a video request with no postcode or address", async () => {
    const res = await POST(req({ ...valid, visitType: "video", postcode: "", town: "", concern: "neuro" }));
    expect(res.status).toBe(200);
    expect(addMock.mock.calls[0][0]).toMatchObject({ visitType: "video", postcode: "", concern: "neuro", preferredTime: "morning" });
  });

  it("saves a skipped condition as blank and says 'Not provided' in the owner email", async () => {
    await POST(req({ ...valid, concern: "" }));
    expect(addMock.mock.calls[0][0]).toMatchObject({ concern: "" });
    expect(JSON.parse(fetchMock.mock.calls[0][1].body).html).toContain("<strong>Help with:</strong> Not provided");
  });

  it("names the condition in the owner email when one was chosen", async () => {
    await POST(req({ ...valid, concern: "falls" }));
    expect(addMock.mock.calls[0][0]).toMatchObject({ concern: "falls" });
    expect(JSON.parse(fetchMock.mock.calls[0][1].body).html).toContain("<strong>Help with:</strong> Falls / mobility");
  });

  it("does not mention a condition at all on a quick query", async () => {
    await POST(req({ quick: true, name: "Ann Lee", phone: "07700900123", email: "a@example.com", consent: true }));
    expect(JSON.parse(fetchMock.mock.calls[0][1].body).html).not.toContain("Help with");
  });

  it("takes a quick query with just name, phone and email", async () => {
    const res = await POST(req({ quick: true, name: "Ann Lee", phone: "07700900123", email: "a@example.com", consent: true }));
    expect(res.status).toBe(200);
    expect(addMock.mock.calls[0][0]).toMatchObject({ service: "Quick query", email: "a@example.com" });
  });

  it("takes a quick query with only a name and number, with no reply-to", async () => {
    const res = await POST(req({ quick: true, name: "Ann Lee", phone: "07700900123", email: "", consent: true }));
    expect(await res.json()).toMatchObject({ ok: true, saved: true, emailSent: true });
    expect(addMock.mock.calls[0][0]).toMatchObject({ service: "Quick query", email: "" });
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).not.toHaveProperty("reply_to");
  });

  it("does not need an email, gender, date of birth, day or time of day", async () => {
    for (const gap of [{ email: "" }, { gender: "" }, { dateOfBirth: "" }, { preferredDate: "" }, { preferredTime: "" }]) {
      resetRateLimitMemory();
      expect((await POST(req({ ...valid, ...gap }))).status).toBe(200);
    }
  });

  it("takes a request with no day or time, saves them blank, and tells the owner to agree it on the call", async () => {
    const res = await POST(req({ ...valid, preferredDate: "", preferredTime: "" }));
    expect(res.status).toBe(200);
    expect(addMock.mock.calls[0][0]).toMatchObject({ preferredDate: "", preferredTime: "" });
    const email = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(email.html).toContain("<strong>Preferred:</strong> Not given, agree it on the call");
    expect(email.html).not.toContain("not booked yet");
    expect(email.subject).toBe("Home visit request: John Smith, G72 8FE");
  });

  it("still names the day in the owner email when one was asked for", async () => {
    await POST(req(valid));
    expect(JSON.parse(fetchMock.mock.calls[0][1].body).html).toContain(
      "<strong>Preferred:</strong> Fri 27 Nov morning (not booked yet)",
    );
  });

  it("still refuses a day that is not a real date", async () => {
    const res = await POST(req({ ...valid, preferredDate: "soon" }));
    expect(res.status).toBe(400);
    expect(addMock).not.toHaveBeenCalled();
  });

  it("saves a request with no email, and emails hello@ without a reply-to", async () => {
    const res = await POST(req({ ...valid, email: "" }));
    expect(await res.json()).toMatchObject({ ok: true, saved: true, emailSent: true });
    expect(addMock.mock.calls[0][0]).toMatchObject({ kind: "visit-request", email: "", phone: "07518 953611" });
    const sent = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(sent).not.toHaveProperty("reply_to");
    expect(sent.html).not.toContain("<strong>Email:</strong>");
  });

  it("still refuses an email that is typed but not valid", async () => {
    expect((await POST(req({ ...valid, email: "nope" }))).status).toBe(400);
    expect(addMock).not.toHaveBeenCalled();
  });

  it("refuses a request without consent", async () => {
    expect((await POST(req({ ...valid, consent: false }))).status).toBe(400);
    expect(addMock).not.toHaveBeenCalled();
  });

  it("refuses a request without a phone number", async () => {
    const res = await POST(req({ ...valid, phone: "" }));
    expect(res.status).toBe(400);
    expect(addMock).not.toHaveBeenCalled();
  });

  it("never drops a request whose hidden field was filled (autofill); marks it instead", async () => {
    await POST(req({ ...valid, hp_ref: "http://spam.example" }));
    expect(addMock.mock.calls[0][0].possibleSpam).toBe(true);
    expect(JSON.parse(fetchMock.mock.calls[0][1].body).subject).toMatch(/^\[Possible spam\] Home visit request/);
  });

  it("still succeeds if only the email goes out", async () => {
    dbAvailable = false;
    const json = await (await POST(req(valid))).json();
    expect(json).toMatchObject({ ok: true, saved: false, emailSent: true });
  });

  it("tells the visitor to phone if neither saving nor emailing worked", async () => {
    dbAvailable = false;
    fetchMock.mockResolvedValue({ ok: false, text: async () => "down" });
    const res = await POST(req(valid));
    expect(res.status).toBe(503);
    expect((await res.json()).error).toMatch(/07557 684395/);
  });
});

describe("POST /api/visit-request spam filter", () => {
  const pitchNote =
    "Hi, I build websites and automations for clinics. I looked at your website and found an error. Free preview, " +
    "no obligation, see https://example-systems.com/physioonclick . Reply STOP to opt out.";

  beforeEach(() => {
    resetRateLimitMemory();
    dbAvailable = true;
    addMock.mockReset().mockResolvedValue({ id: "enq1" });
    heldAddMock.mockReset().mockResolvedValue({ id: "held1" });
    blockedGetMock.mockReset().mockResolvedValue({ exists: false });
    fetchMock.mockReset().mockResolvedValue({ ok: true, text: async () => "" });
    vi.stubGlobal("fetch", fetchMock);
    process.env.RESEND_API_KEY = "re_test";
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    delete process.env.RESEND_API_KEY;
  });

  it("holds a sales pitch typed into the note: saved apart, no alert email, normal confirmation", async () => {
    const res = await POST(req({ ...valid, note: pitchNote }));

    expect(await res.json()).toMatchObject({ ok: true, saved: true, emailSent: true, covered: true });
    expect(addMock).not.toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalled();
    expect(heldAddMock).toHaveBeenCalledOnce();
    expect(heldAddMock.mock.calls[0][0]).toMatchObject({
      name: "John Smith",
      kind: "visit-request",
      status: "held",
      spamHeld: true,
      heldBy: "auto",
    });
  });

  it("does not touch a normal request", async () => {
    await POST(req(valid));

    expect(heldAddMock).not.toHaveBeenCalled();
    expect(addMock).toHaveBeenCalledOnce();
    expect(addMock.mock.calls[0][0]).toMatchObject({ status: "new", possibleSpam: false });
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it("holds a request from a phone number the owner marked as spam", async () => {
    blockedGetMock.mockImplementation(async (id: string) => ({ exists: id === "phone:07518953611" }));

    await POST(req(valid));

    expect(heldAddMock).toHaveBeenCalledOnce();
    expect(heldAddMock.mock.calls[0][0]).toMatchObject({ heldBy: "blocked-sender" });
    expect(addMock).not.toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("delivers the request normally if saving it as held fails", async () => {
    heldAddMock.mockRejectedValue(new Error("write failed"));

    const json = await (await POST(req({ ...valid, note: pitchNote }))).json();

    expect(json).toMatchObject({ ok: true, saved: true, emailSent: true });
    expect(addMock).toHaveBeenCalledOnce();
    expect(JSON.parse(fetchMock.mock.calls[0][1].body).subject).toMatch(/^\[Possible spam\] /);
  });
});
