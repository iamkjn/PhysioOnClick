import { describe, expect, it } from "vitest";

import { cleanFoundVia, foundViaLabel } from "@/lib/found-via";

describe("found-via", () => {
  it("accepts only known choices", () => {
    expect(cleanFoundVia("whatsapp")).toBe("whatsapp");
    expect(cleanFoundVia("<script>")).toBe("");
    expect(cleanFoundVia(undefined)).toBe("");
    expect(foundViaLabel("gp_referral")).toBe("GP or healthcare referral");
  });
});

import { plainEventName } from "@/lib/growth-event-labels";

describe("plainEventName", () => {
  it("never shows raw event names", () => {
    expect(plainEventName("account_prompt_closed")).toBe("Sign-up box closed");
    expect(plainEventName("some_new_event")).toBe("Some new event");
  });
});

import { cleanCampaign, classifyTrafficSource } from "@/lib/traffic-source";
import { ukJourneyByCampaign } from "@/lib/growth-booking-intent";

describe("campaigns", () => {
  it("reads and cleans utm_campaign, leaving untagged visits alone", () => {
    expect(classifyTrafficSource({ search: "?utm_source=fb-ad-knee&utm_campaign=Knee%20Dec%2026", ownHost: "x.co.uk" })).toEqual({
      channel: "fb-ad-knee",
      referrerHost: "",
      campaign: "knee-dec-26",
    });
    expect(classifyTrafficSource({ search: "?gclid=abc&utm_campaign=2233", ownHost: "x.co.uk" }).campaign).toBe("2233");
    expect(classifyTrafficSource({ search: "?gclid=abc", ownHost: "x.co.uk" })).toEqual({ channel: "google-ads", referrerHost: "" });
    expect(cleanCampaign("<script>alert(1)</script>")).toBe("script-alert-1-script");
    expect(cleanCampaign("")).toBe("");
  });

  it("counts UK people per campaign, ignoring untagged sessions", () => {
    const ev = (event: string, path: string, sessionId: string, campaign?: string) =>
      ({ event, path, sessionId, countryCode: "GB", channel: "facebook", ...(campaign ? { campaign } : {}) });
    const rows = ukJourneyByCampaign(
      [
        ev("page_view", "/", "a", "knee"),
        ev("page_view", "/book", "a", "knee"),
        ev("whatsapp_click", "/book", "a", "knee"),
        ev("page_view", "/", "b", "knee"),
        ev("page_view", "/", "c"),
      ],
      (e) => e.channel ?? "",
    );
    expect(rows).toEqual([{ campaign: "knee", source: "facebook", visited: 2, opened: 1, started: 0, enquired: 1 }]);
  });
});
