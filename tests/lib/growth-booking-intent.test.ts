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

import { ukJourneyBySource } from "@/lib/growth-booking-intent";

describe("ukJourneyBySource", () => {
  it("splits the UK journey by source, biggest first", () => {
    const channelOf = (e: { params?: Record<string, unknown> }) => String(e.params?.ch ?? "direct");
    const ev = (event: string, path: string, sessionId: string, ch: string, country = "GB") =>
      ({ event, path, sessionId, countryCode: country, params: { ch } });
    const rows = ukJourneyBySource(
      [
        ev("page_view", "/", "a", "facebook"),
        ev("page_view", "/book", "a", "facebook"),
        ev("visit_request_sent", "/book", "a", "facebook"),
        ev("page_view", "/", "b", "google"),
        ev("page_view", "/", "c", "google"),
        ev("page_view", "/", "d", "google", "US"),
      ],
      channelOf,
    );
    expect(rows.map((r) => [r.channel, r.visited, r.opened, r.enquired])).toEqual([
      ["google", 2, 0, 0],
      ["facebook", 1, 1, 1],
    ]);
  });
});
