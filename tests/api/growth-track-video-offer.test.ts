import { beforeEach, describe, expect, it, vi } from "vitest";

const addMock = vi.fn().mockResolvedValue({ id: "evt" });
vi.mock("@/lib/firebase-admin", () => ({
  getAdminDb: () => ({ collection: () => ({ add: addMock }) }),
  FieldValue: { serverTimestamp: vi.fn().mockReturnValue("__TS__") },
}));

import { POST } from "@/app/api/growth/track/route";
import { resetRateLimitMemory } from "@/lib/rate-limit";

function req(body: object) {
  return new Request("http://localhost/api/growth/track", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("POST /api/growth/track video offer", () => {
  beforeEach(() => {
    resetRateLimitMemory();
    addMock.mockClear();
  });

  it("stores the video offer for a postcode we don't visit, with the district and nothing else about the postcode", async () => {
    for (const event of ["visit_request_video_offered", "visit_request_video_chosen"]) {
      const res = await POST(
        req({
          event,
          sessionId: "session-12345",
          path: "/request-visit",
          // A full postcode must never be kept, even if a page sent one by mistake.
          params: { source: "request_visit_page", postcode_district: "KY5", postcode: "KY5 0AA" },
        }),
      );
      expect((await res.json()).saved).toBe(true);
    }
    expect(addMock.mock.calls.map(([doc]) => [doc.event, doc.params])).toEqual([
      ["visit_request_video_offered", { source: "request_visit_page", postcode_district: "KY5" }],
      ["visit_request_video_chosen", { source: "request_visit_page", postcode_district: "KY5" }],
    ]);
  });
});
