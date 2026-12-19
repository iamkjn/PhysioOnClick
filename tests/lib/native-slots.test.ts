import { describe, expect, it } from "vitest";

import { buildSlots, isSlotBookable, zonedTimeToUtc } from "@/lib/native-slots";

const NOW = new Date("2026-12-01T00:00:00Z");

describe("zonedTimeToUtc", () => {
  it("is GMT in winter and BST in summer", () => {
    expect(zonedTimeToUtc("2026-12-21", "09:00").toISOString()).toBe("2026-12-21T09:00:00.000Z");
    expect(zonedTimeToUtc("2026-07-01", "09:00").toISOString()).toBe("2026-07-01T08:00:00.000Z");
  });

  it("handles the clocks changing (29 March 2026, 01:00 UTC)", () => {
    expect(zonedTimeToUtc("2026-03-28", "21:00").toISOString()).toBe("2026-03-28T21:00:00.000Z");
    expect(zonedTimeToUtc("2026-03-29", "21:00").toISOString()).toBe("2026-03-29T20:00:00.000Z");
  });
});

describe("buildSlots", () => {
  const base = { start: "2026-12-21", end: "2026-12-21", minutes: 60, busy: [], now: NOW };

  it("offers 9am to 9pm, so the last 60-minute start is 8pm", () => {
    const slots = buildSlots(base)["2026-12-21"];
    expect(slots[0]).toBe("2026-12-21T09:00:00.000Z");
    expect(slots[slots.length - 1]).toBe("2026-12-21T20:00:00.000Z");
    expect(slots).toHaveLength(23); // 09:00 to 20:00 every 30 minutes
  });

  it("starts nothing after 8pm, even a 30-minute follow-up", () => {
    const slots = buildSlots({ ...base, minutes: 30 })["2026-12-21"];
    expect(slots[slots.length - 1]).toBe("2026-12-21T20:00:00.000Z");
    expect(isSlotBookable("2026-12-21T20:30:00.000Z", { minutes: 30, busy: [], now: NOW })).toBe(false);
  });

  it("works on weekends too (hours are every day)", () => {
    const out = buildSlots({ ...base, start: "2026-12-26", end: "2026-12-27" });
    expect(Object.keys(out)).toEqual(["2026-12-26", "2026-12-27"]);
  });

  it("removes times that overlap a busy interval", () => {
    const slots = buildSlots({ ...base, busy: [{ start: "2026-12-21T12:00:00Z", end: "2026-12-21T13:00:00Z" }] })["2026-12-21"];
    expect(slots).not.toContain("2026-12-21T11:30:00.000Z"); // would run into 12:00
    expect(slots).not.toContain("2026-12-21T12:00:00.000Z");
    expect(slots).not.toContain("2026-12-21T12:30:00.000Z");
    expect(slots).toContain("2026-12-21T11:00:00.000Z"); // ends exactly at 12:00
    expect(slots).toContain("2026-12-21T13:00:00.000Z"); // starts exactly when busy ends
  });

  it("keeps a buffer either side of busy time", () => {
    const slots = buildSlots({
      ...base,
      bufferMinutes: 30,
      busy: [{ start: "2026-12-21T12:00:00Z", end: "2026-12-21T13:00:00Z" }],
    })["2026-12-21"];
    expect(slots).not.toContain("2026-12-21T11:00:00.000Z");
    expect(slots).toContain("2026-12-21T10:30:00.000Z");
    expect(slots).not.toContain("2026-12-21T13:00:00.000Z");
    expect(slots).toContain("2026-12-21T13:30:00.000Z");
  });

  it("applies the minimum notice (24 hours for home visits)", () => {
    const now = new Date("2026-12-21T10:00:00Z");
    const out = buildSlots({ ...base, now, noticeHours: 24, end: "2026-12-22" });
    expect(out["2026-12-21"]).toBeUndefined();
    expect(out["2026-12-22"][0]).toBe("2026-12-22T10:00:00.000Z");
  });

  it("never offers the past", () => {
    const now = new Date("2026-12-21T15:10:00Z");
    expect(buildSlots({ ...base, now })["2026-12-21"][0]).toBe("2026-12-21T15:30:00.000Z");
  });

  it("drops a day that is fully booked", () => {
    const out = buildSlots({ ...base, busy: [{ start: "2026-12-21T00:00:00Z", end: "2026-12-22T00:00:00Z" }] });
    expect(out).toEqual({});
  });

  it("uses summer hours in UTC (BST)", () => {
    const slots = buildSlots({ ...base, start: "2027-07-01", end: "2027-07-01", now: new Date("2027-06-01T00:00:00Z") })["2027-07-01"];
    expect(slots[0]).toBe("2027-07-01T08:00:00.000Z");
  });

  it("returns nothing for a bad length or step", () => {
    expect(buildSlots({ ...base, minutes: 0 })).toEqual({});
    expect(buildSlots({ ...base, stepMinutes: 0 })).toEqual({});
  });

  it("ignores malformed busy entries", () => {
    const out = buildSlots({ ...base, busy: [{ start: "nope", end: "nope" }, { start: "2026-12-21T10:00:00Z", end: "2026-12-21T09:00:00Z" }] });
    expect(out["2026-12-21"]).toHaveLength(23);
  });
});

describe("isSlotBookable (last check before saving)", () => {
  const opts = { minutes: 60, busy: [], now: NOW };

  it("accepts a free slot inside hours", () => {
    expect(isSlotBookable("2026-12-21T10:00:00.000Z", opts)).toBe(true);
  });

  it("rejects a slot taken in the meantime", () => {
    expect(isSlotBookable("2026-12-21T10:00:00.000Z", { ...opts, busy: [{ start: "2026-12-21T10:30:00Z", end: "2026-12-21T11:30:00Z" }] })).toBe(false);
  });

  it("rejects outside hours, too soon, and garbage", () => {
    expect(isSlotBookable("2026-12-21T20:30:00.000Z", opts)).toBe(false); // would end after 9pm
    expect(isSlotBookable("2026-12-21T08:00:00.000Z", opts)).toBe(false); // before 9am
    expect(isSlotBookable("2026-12-01T10:00:00.000Z", { ...opts, noticeHours: 24 })).toBe(false);
    expect(isSlotBookable("not a date", opts)).toBe(false);
  });
});
