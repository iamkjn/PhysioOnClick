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
