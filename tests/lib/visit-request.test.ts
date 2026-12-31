import { describe, expect, it } from "vitest";

import {
  DEFAULT_GENDER,
  GENDERS,
  parseVisitRequest,
  timeLabels,
  visitRequestErrorFields,
  visitRequestErrors,
} from "@/lib/visit-request";

describe("visitRequestErrorFields", () => {
  const ok = { name: "Jo Bloggs", phone: "07518 953611", email: "jo@example.com", quick: true };
  const fields = (input: typeof ok & { note?: string }) => visitRequestErrorFields(input, visitRequestErrors(input));

  it("lists each blocked field as missing or not accepted, in form order, without the values", () => {
    expect(fields({ ...ok, name: "", phone: "12345", email: "" })).toBe("name:missing,phone:invalid");
  });

  it("is empty when nothing is wrong", () => {
    expect(fields(ok)).toBe("");
  });

  it("counts a note that is too long as not accepted", () => {
    expect(fields({ ...ok, note: "x".repeat(501) })).toBe("note:invalid");
  });
});

const full = {
  name: "John Smith",
  phone: "07518 953611",
  email: "john@example.com",
  postcode: "g728fe",
  town: "Cambuslang",
  gender: "male",
  dateOfBirth: "1950-04-02",
  preferredDate: "2026-11-27",
  preferredTime: "evening",
  consent: true,
};

describe("visit request rules", () => {
  it("accepts a full request with no emergency contact and normalises the postcode", () => {
    const parsed = parseVisitRequest(full);
    expect("value" in parsed && parsed.value).toMatchObject({
      postcode: "G72 8FE", covered: true, emergencyName: "", emergencyPhone: "", quick: false, visitType: "home",
    });
  });

  it("accepts a home request with no town typed", () => {
    const parsed = parseVisitRequest({ ...full, town: "" });
    expect("value" in parsed).toBe(true);
  });

  it("accepts a request with no condition and keeps it blank rather than choosing one", () => {
    const parsed = parseVisitRequest({ ...full, concern: "" });
    expect("value" in parsed && parsed.value).toMatchObject({ concern: "" });
  });

  it("marks postcodes outside the home-visit area but still accepts them", () => {
    const parsed = parseVisitRequest({ ...full, postcode: "EH1 1AA" });
    expect("value" in parsed && parsed.value.covered).toBe(false);
  });

  it("keeps only known visit times, once each", () => {
    const parsed = parseVisitRequest({ ...full, times: ["saturday", "saturday", "midnight", 3] });
    expect("value" in parsed && parsed.value.times).toEqual(["saturday"]);
    expect(timeLabels(["sunday", "weekday-evening", "weekday-day"])).toEqual([
      "Weekday daytime (9am–5pm)",
      "Weekday evening (5pm–9pm)",
      "Sunday",
    ]);
  });

  it("explains what's missing, field by field", () => {
    expect(Object.keys(visitRequestErrors({ name: "", phone: "", email: "" })).sort()).toEqual(
      ["name", "phone", "postcode"],
    );
    expect(Object.keys(visitRequestErrors({ name: "", phone: "", email: "", quick: true })).sort()).toEqual(
      ["name", "phone"],
    );
  });
});

describe("email", () => {
  const quick = { name: "Ann Lee", phone: "07700 900123", quick: true };
  it("is optional on the quick query, but must be valid if given", () => {
    expect(visitRequestErrors({ ...quick, email: "" })).toEqual({});
    expect(visitRequestErrors({ ...quick, email: "nope" }).email).toBeTruthy();
  });

  it("is optional on the full request too, and still checked when given", () => {
    const { email: _email, ...withoutEmail } = full;
    expect(visitRequestErrors({ ...withoutEmail, email: "" })).toEqual({});
    expect(visitRequestErrors({ ...withoutEmail, email: "  " })).toEqual({});
    expect(visitRequestErrors({ ...withoutEmail, email: "nope" }).email).toBe("Enter a valid email address.");
    expect(visitRequestErrors({ ...withoutEmail, email: `${"a".repeat(120)}@example.com` }).email).toBeTruthy();
  });

  it("lets a full request through with no email, and keeps it blank", () => {
    const parsed = parseVisitRequest({ ...full, email: "" });
    expect("value" in parsed && parsed.value).toMatchObject({ email: "", name: "John Smith", phone: "07518 953611" });
    expect("error" in parseVisitRequest({ ...full, email: "nope" })).toBe(true);
  });
});

describe("the preferred day", () => {
  it("is optional: a request with no day goes through, and the day stays blank", () => {
    const { preferredDate: _day, ...withoutDay } = full;
    expect(visitRequestErrors(withoutDay)).toEqual({});
    expect(visitRequestErrors({ ...full, preferredDate: "  " })).toEqual({});
    const parsed = parseVisitRequest({ ...full, preferredDate: "", preferredTime: "" });
    expect("value" in parsed && parsed.value).toMatchObject({ preferredDate: "", preferredTime: "" });
  });

  it("is still checked when one is given", () => {
    expect(visitRequestErrors({ ...full, preferredDate: "next week" }).preferredDate).toBe("Choose a date.");
    expect(visitRequestErrors({ ...full, preferredDate: "2026-02-30" }).preferredDate).toBe("Choose a date.");
    expect("error" in parseVisitRequest({ ...full, preferredDate: "soon" })).toBe(true);
    expect(visitRequestErrors({ ...full, preferredDate: "2026-11-27" }).preferredDate).toBeUndefined();
  });

  it("is not needed for a video request, which has no postcode either, or for a quick query", () => {
    expect(visitRequestErrors({ ...full, postcode: "", preferredDate: "", visitType: "video" })).toEqual({});
    expect(visitRequestErrors({ name: "Ann Lee", phone: "07700 900123", email: "", quick: true })).toEqual({});
  });
});

describe("answers the form no longer asks for", () => {
  it("takes a request with no 'how soon', and still reads one sent by an older page", () => {
    const none = parseVisitRequest({ ...full });
    expect("value" in none && none.value).toMatchObject({ urgency: "" });
    const older = parseVisitRequest({ ...full, urgency: "week" });
    expect("value" in older && older.value).toMatchObject({ urgency: "week" });
  });

  it("starts gender on a real option, and the server accepts a request made of it", () => {
    expect(GENDERS.map((o) => o.id)).toContain(DEFAULT_GENDER);
    const parsed = parseVisitRequest({ ...full, gender: DEFAULT_GENDER });
    expect("value" in parsed && parsed.value).toMatchObject({ gender: "not-said" });
  });
});
