import { existsSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

import { homeVisitTownImage, homeVisitTowns, TOWN_IMAGE_ALT } from "@/lib/home-visit-towns";

describe("town location artwork", () => {
  for (const t of homeVisitTowns) {
    it(`${t.slug} has artwork and a description`, () => {
      expect(existsSync(path.join(process.cwd(), "public", homeVisitTownImage(t.slug))), "svg file").toBe(true);
      expect(TOWN_IMAGE_ALT[t.slug]?.length ?? 0, "alt text").toBeGreaterThan(20);
    });
  }
});
