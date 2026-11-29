import { beforeEach, describe, expect, it, vi } from "vitest";

const addMock = vi.fn().mockResolvedValue({ id: "evt" });
vi.mock("@/lib/firebase-admin", () => ({
  getAdminDb: () => ({ collection: () => ({ add: addMock }) }),
  FieldValue: { serverTimestamp: vi.fn().mockReturnValue("__TS__") },
}));

const cfMock = vi.hoisted(() => ({ value: undefined as Record<string, unknown> | undefined }));
vi.mock("@opennextjs/cloudflare", () => ({
  getCloudflareContext: () => {
    if (!cfMock.value) throw new Error("not in a Worker");
    return { env: {}, cf: cfMock.value };
  },
}));

import { POST } from "@/app/api/growth/track/route";
import { resetRateLimitMemory } from "@/lib/rate-limit";

function req(body: object, userAgent = "Mozilla/5.0 (Macintosh) Safari/605.1.15") {
  return new Request("http://localhost/api/growth/track", {
    method: "POST",
    headers: { "Content-Type": "application/json", "user-agent": userAgent },
    body: JSON.stringify(body),
  });
}

const base = { event: "page_view", sessionId: "session-12345", path: "/" };

describe("POST /api/growth/track visitor source", () => {
  beforeEach(() => {
    resetRateLimitMemory();
    addMock.mockClear();
  });

  it("stores the channel and referring host the browser worked out", async () => {
    await POST(req({ ...base, channel: "facebook", referrerHost: "l.facebook.com" }));
    expect(addMock.mock.calls[0][0]).toMatchObject({ channel: "facebook", referrerHost: "l.facebook.com" });
  });

  it("falls back to the in-app browser for pages that don't send a source", async () => {
    await POST(req(base, "Mozilla/5.0 (iPhone) Mobile/15E148 [FBAN/FBIOS;FBAV/530.0]"));
    expect(addMock.mock.calls[0][0]).toMatchObject({ channel: "facebook", referrerHost: "" });
  });

  it("never stores junk sent as a source", async () => {
    await POST(req({ ...base, channel: "<img src=x>", referrerHost: "https://x.example/path?q=secret" }));
    expect(addMock.mock.calls[0][0]).toMatchObject({ channel: "direct", referrerHost: "" });
  });
});

describe("POST /api/growth/track visitor area", () => {
  beforeEach(() => {
    resetRateLimitMemory();
    addMock.mockClear();
    cfMock.value = undefined;
  });

  it("stores the approximate town, region and postcode district, never the full postcode", async () => {
    cfMock.value = { city: "Rutherglen", region: "Scotland", postalCode: "G73 2AB" };
    const request = req(base);
    request.headers.set("cf-ipcountry", "GB");
    await POST(request);
    expect(addMock.mock.calls[0][0]).toMatchObject({ city: "Rutherglen", region: "Scotland", postalDistrict: "G73", countryCode: "GB" });
    expect(JSON.stringify(addMock.mock.calls[0][0])).not.toContain("2AB");
  });

  it("stores empty area fields outside Cloudflare", async () => {
    await POST(req(base));
    expect(addMock.mock.calls[0][0]).toMatchObject({ city: "", region: "", postalDistrict: "" });
  });
});

describe("POST /api/growth/track Meta's own link checks", () => {
  beforeEach(() => {
    resetRateLimitMemory();
    addMock.mockClear();
    cfMock.value = undefined;
  });

  const facebookApp = "Mozilla/5.0 (iPhone) Mobile/15E148 [FBAN/FBIOS;FBAV/530.0]";

  it.each([32934, 63293])("does not count a visit from Meta's network (AS%i)", async (asn) => {
    cfMock.value = { asn, city: "Clonee" };
    const response = await POST(req(base, facebookApp));
    expect(await response.json()).toMatchObject({ ok: true, saved: false, reason: "meta-network" });
    expect(addMock).not.toHaveBeenCalled();
  });

  it("still counts a person using the Facebook app on their own connection", async () => {
    cfMock.value = { asn: 2856, city: "Paisley" };
    await POST(req(base, facebookApp));
    expect(addMock).toHaveBeenCalledTimes(1);
  });
});

describe("POST /api/growth/track private links", () => {
  beforeEach(() => {
    resetRateLimitMemory();
    addMock.mockClear();
    cfMock.value = undefined;
  });

  it("never stores a payment or receipt code, even from an older cached page", async () => {
    await POST(req({ ...base, path: "/pay/af911369026f49f88069ee6901e9e15e", referrer: "/book/receipt/cs_live_abc123" }));
    expect(addMock.mock.calls[0][0]).toMatchObject({ path: "/pay", referrer: "/book/receipt" });
  });
});
