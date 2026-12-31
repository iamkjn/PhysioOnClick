import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const setMock = vi.fn();
const getMock = vi.fn();
let dbAvailable = true;
vi.mock("@/lib/firebase-admin", () => ({
  getAdminDb: () => (dbAvailable ? { collection: () => ({ doc: () => ({ get: getMock, set: setMock }) }) } : null),
  FieldValue: { serverTimestamp: vi.fn().mockReturnValue("__TS__") },
}));

import { POST } from "@/app/api/visit-request/partial/route";
import { resetRateLimitMemory } from "@/lib/rate-limit";

const fetchMock = vi.fn();
const req = (body: object) =>
  new Request("http://localhost/api/visit-request/partial", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
const valid = { partialId: "abcd1234-abcd-1234-abcd-1234567890ab", name: "John Smith", phone: "07518 953611", concern: "falls", visitType: "home", step: "contact" };

describe("POST /api/visit-request/partial", () => {
  beforeEach(() => {
    resetRateLimitMemory();
    dbAvailable = true;
    setMock.mockReset().mockResolvedValue(undefined);
    getMock.mockReset().mockResolvedValue({ exists: false, data: () => undefined });
    fetchMock.mockReset().mockResolvedValue({ ok: true, text: async () => "" });
    vi.stubGlobal("fetch", fetchMock);
    process.env.RESEND_API_KEY = "re_test";
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    delete process.env.RESEND_API_KEY;
  });

  it("keeps an unfinished request and tells the owner once", async () => {
    const res = await POST(req(valid));
    expect(await res.json()).toMatchObject({ ok: true, saved: true });
    expect(setMock.mock.calls[0][0]).toMatchObject({
      name: "John Smith", phone: "07518 953611", kind: "visit-request-partial", status: "unfinished", unfinished: true,
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(JSON.parse(fetchMock.mock.calls[0][1].body).subject).toContain("Unfinished request: John Smith");
  });

  it("names the condition in the owner email when one was chosen", async () => {
    await POST(req(valid));
    expect(JSON.parse(fetchMock.mock.calls[0][1].body).html).toContain("<strong>Help with:</strong> Falls / mobility");
  });

  it("says 'Not provided' in the owner email, and keeps the note plain, when no condition has been chosen", async () => {
    await POST(req({ ...valid, concern: "" }));
    expect(setMock.mock.calls[0][0]).toMatchObject({
      concern: "",
      message: "Started a home visit request and did not finish it.",
    });
    expect(JSON.parse(fetchMock.mock.calls[0][1].body).html).toContain("<strong>Help with:</strong> Not provided");
  });

  it("updates the same request later without emailing again or resetting its status", async () => {
    getMock.mockResolvedValue({ exists: true, data: () => ({ status: "unfinished" }) });
    await POST(req({ ...valid, postcode: "G72 8FE", step: "location" }));
    expect(setMock.mock.calls[0][0]).toMatchObject({ postcode: "G72 8FE", lastStep: "location" });
    expect(setMock.mock.calls[0][0]).not.toHaveProperty("status");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("does nothing once the full request has arrived", async () => {
    getMock.mockResolvedValue({ exists: true, data: () => ({ status: "completed" }) });
    const res = await POST(req(valid));
    expect(await res.json()).toMatchObject({ saved: false });
    expect(setMock).not.toHaveBeenCalled();
  });

  it("refuses a missing number or id", async () => {
    expect((await POST(req({ ...valid, phone: "" }))).status).toBe(400);
    expect((await POST(req({ ...valid, partialId: "x" }))).status).toBe(400);
    expect(setMock).not.toHaveBeenCalled();
  });

  it("drops honeypot fills silently", async () => {
    const res = await POST(req({ ...valid, hp_ref: "bot" }));
    expect(await res.json()).toMatchObject({ saved: false });
    expect(setMock).not.toHaveBeenCalled();
  });
});
