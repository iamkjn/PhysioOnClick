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
