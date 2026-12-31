import { describe, expect, it } from "vitest";

import {
  FREE_CHAT_ABOUT,
  FREE_CHAT_LEAD,
  FREE_CHAT_NOTE,
  FREE_CHAT_SHORT,
  LANGUAGES_LINE,
  isFreeChatAbout,
} from "@/lib/free-chat";
import { VISIT_NOTE_MAX } from "@/lib/visit-request";

describe("free first chat and languages wording", () => {
  // Owner-approved 30 Dec 2026; the live Google Business Profile says exactly this.
  it("matches the Google Business Profile wording word for word", () => {
    expect(FREE_CHAT_LEAD).toBe(
      "A free 15-minute phone or video chat with Shivaliba, an HCPC-registered physiotherapist, before you book",
    );
    expect(LANGUAGES_LINE).toBe("Appointments in English, Hindi, Gujarati and Urdu");
  });

  it("never carries a price", () => {
    for (const text of [FREE_CHAT_LEAD, FREE_CHAT_SHORT, LANGUAGES_LINE, FREE_CHAT_ABOUT, FREE_CHAT_NOTE]) {
      expect(text).not.toMatch(/£|\bpounds?\b|\d+\s?p\b/i);
    }
  });

  it("recognises the ?about= value that ticks the free-chat box", () => {
    expect(isFreeChatAbout(FREE_CHAT_ABOUT)).toBe(true);
    expect(isFreeChatAbout("  free 15-minute first chat (from the home page)")).toBe(true);
    expect(isFreeChatAbout("Knee pain")).toBe(false);
    expect(isFreeChatAbout(null)).toBe(false);
  });

  it("leaves room in the 500-character note for the visitor's own words", () => {
    expect(VISIT_NOTE_MAX - FREE_CHAT_NOTE.length).toBeGreaterThan(400);
  });
});
