import { describe, expect, it } from "vitest";

import { isUkVisit, pageBreakdown, pageGroup, splitVisitors } from "@/lib/growth-breakdown";

const view = (path: string) => ({ event: "page_view", path });

describe("growth breakdown", () => {
  it("knows a UK visit by code or name", () => {
    expect(isUkVisit({ countryCode: "GB" })).toBe(true);
    expect(isUkVisit({ countryName: "United Kingdom" })).toBe(true);
    expect(isUkVisit({ countryCode: "IE", countryName: "Ireland" })).toBe(false);
  });

  it("splits people into UK, other countries and not known, each counted once", () => {
    const split = splitVisitors([
      { event: "page_view", path: "/", sessionId: "a", countryCode: "GB" },
      { event: "page_view", path: "/pricing", sessionId: "a", countryCode: "GB" },
      { event: "library_view", path: "/exercises/x", sessionId: "b", countryName: "India", countryCode: "IN" },
      { event: "page_view", path: "/", sessionId: "c" },
      { event: "page_view", path: "/", sessionId: "d", countryName: "India" },
    ]);
    expect(split.uk).toEqual({ people: 1, pageViews: 2 });
    expect(split.other).toEqual({ people: 2, pageViews: 1 });
    expect(split.unknown).toEqual({ people: 1, pageViews: 1 });
    expect(split.otherCountries).toEqual([{ country: "India", count: 2 }]);
  });

  it("puts each page in one plain group", () => {
    expect(pageGroup("/exercises/bird-dog")).toBe("exercise");
    expect(pageGroup("/exercises")).toBe("exercise-list");
    expect(pageGroup("/exercises/area/knee")).toBe("exercise-list");
    expect(pageGroup("/exercises/for/sciatica")).toBe("exercise-list");
    expect(pageGroup("/exercises/tests/chin-tuck")).toBe("self-test");
    expect(pageGroup("/")).toBe("home");
    expect(pageGroup("/request-visit")).toBe("booking");
    expect(pageGroup("/pricing")).toBe("booking");
    expect(pageGroup("/locations/paisley")).toBe("services");
    expect(pageGroup("/elderly-physiotherapy-glasgow")).toBe("services");
    expect(pageGroup("/guides/claim")).toBe("guides");
    expect(pageGroup("/how-online-physiotherapy-works")).toBe("guides");
    expect(pageGroup("/privacy-policy")).toBe("other");
  });

  it("adds up: every page view is in exactly one group", () => {
    const result = pageBreakdown([
      view("/"),
      view("/exercises"),
      view("/exercises/bird-dog"),
      view("/exercises/bird-dog"),
      { event: "library_view", path: "/exercises/bird-dog" },
      view("/pricing"),
    ]);
    expect(result.total).toBe(5);
    expect(result.exercise).toBe(3);
    expect(result.elsewhere).toBe(2);
    expect(result.rows.reduce((sum, row) => sum + row.count, 0)).toBe(5);
    expect(result.rows[0]).toMatchObject({ key: "exercise", label: "Single exercise pages", count: 2 });
  });
});
