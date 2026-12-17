import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import { HOME_VISIT_DISTRICTS } from "@/lib/home-visit-area";
import { homeVisitTowns } from "@/lib/home-visit-towns";
import { areaDistricts, locationAreaImage, locationAreas, searchLocations, UNUSED_G_DISTRICTS } from "@/lib/locations";

describe("lib/locations", () => {
  const named = new Set(locationAreas.flatMap(areaDistricts));

  it("only names districts we actually visit", () => {
    for (const d of named) expect(HOME_VISIT_DISTRICTS.has(d), d).toBe(true);
  });

  it("names every real district we visit", () => {
    const missing = [...HOME_VISIT_DISTRICTS].filter((d) => !named.has(d) && !UNUSED_G_DISTRICTS.has(d));
    expect(missing).toEqual([]);
  });

  it("links every town page from exactly one area", () => {
    const slugs = locationAreas.flatMap((a) => a.places.flatMap((p) => (p.townSlug ? [p.townSlug] : [])));
    expect(slugs.sort()).toEqual(homeVisitTowns.map((t) => t.slug).sort());
  });

  it("has an illustration for the banner and every area", () => {
    for (const slug of ["home-visits", ...locationAreas.map((a) => a.slug)]) {
      expect(existsSync(join(process.cwd(), "public", locationAreaImage(slug))), slug).toBe(true);
    }
  });

  it("finds places by name, district and full postcode", () => {
    expect(searchLocations("pais")[0].place.name).toBe("Paisley");
    expect(searchLocations("ka7")[0].area.slug).toBe("ayrshire");
    expect(searchLocations("G31 4HS")[0].place.name).toContain("Dennistoun");
  });

  it("returns nothing for places outside the list", () => {
    expect(searchLocations("AB10 1AA")).toEqual([]);
    expect(searchLocations("Aberdeen")).toEqual([]);
    expect(searchLocations("g")).toEqual([]);
  });
});
