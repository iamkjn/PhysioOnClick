import { describe, expect, it } from "vitest";

import { isCallbackClick, ukJourney } from "@/lib/growth-booking-intent";

const uk = { countryCode: "GB" };
describe("growth booking intent", () => {
  it("separates call-back buttons from booking clicks", () => {
    expect(isCallbackClick({ params: { source: "contact_bar_callback" } })).toBe(true);
    expect(isCallbackClick({ params: { source: "pricing_chooser_ask_callback" } })).toBe(true);
    expect(isCallbackClick({ params: { source: "header" } })).toBe(false);
    expect(isCallbackClick({})).toBe(false);
  });

  it("counts UK people at each step, once each", () => {
    const events = [
      { event: "page_view", path: "/", sessionId: "a", ...uk },
      { event: "page_view", path: "/book", sessionId: "a", ...uk },
      { event: "visit_request_started", path: "/book", sessionId: "a", ...uk },
      { event: "page_view", path: "/", sessionId: "b", ...uk },
      { event: "whatsapp_click", path: "/", sessionId: "b", ...uk },
      { event: "page_view", path: "/book", sessionId: "z", countryCode: "US" },
    ];
    expect(ukJourney(events).map((r) => r.count)).toEqual([2, 1, 1, 1]);
  });
});
