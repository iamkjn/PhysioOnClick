import { afterEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";

import ServiceDetailPage from "@/app/services/[slug]/page";
import { blogArticles } from "@/lib/blog";
import { guides } from "@/lib/guides";
import { onlinePhysioPages } from "@/lib/online-physio-pages";
import { SITEMAP_EXCLUDED } from "@/lib/sitemap-exclusions";
import { homeVisitTowns } from "@/lib/home-visit-towns";
import { locationAreas } from "@/lib/locations";
import { services } from "@/lib/site-data";
import {
  allBodyAreaKeys,
  allConditionSlugs,
  allExerciseSlugs,
  allSelfTestSlugs,
  getCondition,
  getSelfTest,
} from "@/lib/exercise-library";

const BASE = "https://physioonclick.co.uk";

// Keep in sync with the `routes` array in app/sitemap.ts. A new static route
// should be a deliberate change that also updates this count.
const STATIC_ROUTE_COUNT = 25; // 21 + the four condition pages added 2026-12-31 (FND, Parkinson's, stroke, post-operative)

async function loadSitemap() {
  vi.resetModules();
  const mod = await import("@/app/sitemap");
  return mod.default;
}

async function entries() {
  vi.stubEnv("NEXT_PUBLIC_SITE_URL", BASE);
  const sitemap = await loadSitemap();
  return sitemap();
}

describe("app/sitemap.ts", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it("lists the exercise-library hub and the how-we-make-this page", async () => {
    const urls = (await entries()).map((entry) => entry.url);
    expect(urls).toContain(`${BASE}/exercises`);
    expect(urls).toContain(`${BASE}/exercises/how-we-make-this`);
  });

  it("lists one condition-hub URL per condition, stamped with its review date", async () => {
    const all = await entries();
    for (const slug of allConditionSlugs()) {
      const entry = all.find((item) => item.url === `${BASE}/exercises/for/${slug}`);
      expect(entry, `missing condition hub for ${slug}`).toBeDefined();
      expect(entry?.lastModified).toEqual(new Date(getCondition(slug)!.reviewedOn));
    }
  });

  it("lists one URL per exercise, with no fabricated lastModified", async () => {
    const all = await entries();
    for (const slug of allExerciseSlugs()) {
      const entry = all.find((item) => item.url === `${BASE}/exercises/${slug}`);
      expect(entry, `missing exercise ${slug}`).toBeDefined();
      expect(entry?.lastModified).toBeUndefined();
    }
  });

  it("lists one kebab-key URL per curated body area, with no lastModified", async () => {
    const all = await entries();
    for (const key of allBodyAreaKeys()) {
      const entry = all.find(
        (item) => item.url === `${BASE}/exercises/area/${key}`,
      );
      expect(entry, `missing body area ${key}`).toBeDefined();
      expect(entry?.lastModified).toBeUndefined();
    }
  });

  it("lists the self-check index and one URL per self-check test, stamped with its review date", async () => {
    const all = await entries();

    const indexEntry = all.find((item) => item.url === `${BASE}/exercises/tests`);
    expect(indexEntry, "missing /exercises/tests index").toBeDefined();
    // The index has no single content-change date, same rule as /exercises.
    expect(indexEntry?.lastModified).toBeUndefined();

    for (const slug of allSelfTestSlugs()) {
      const entry = all.find(
        (item) => item.url === `${BASE}/exercises/tests/${slug}`,
      );
      expect(entry, `missing self-check test ${slug}`).toBeDefined();
      expect(entry?.lastModified).toEqual(
        new Date(getSelfTest(slug)!.reviewedOn),
      );
    }
  });

  it("lists the guides index and one URL per guide", async () => {
    const urls = (await entries()).map((entry) => entry.url);
    expect(urls).toContain(`${BASE}/guides`);
    for (const g of guides) {
      if (SITEMAP_EXCLUDED.has(`/guides/${g.slug}`)) continue;
      expect(urls).toContain(`${BASE}/guides/${g.slug}`);
    }
  });

  it("lists one online-physiotherapy-for URL per record, stamped with its review date", async () => {
    const all = await entries();
    for (const p of onlinePhysioPages) {
      if (SITEMAP_EXCLUDED.has(`/online-physiotherapy-for/${p.slug}`)) continue;
      const entry = all.find((e) => e.url === `${BASE}/online-physiotherapy-for/${p.slug}`);
      expect(entry, `missing ${p.slug}`).toBeDefined();
      expect(entry?.lastModified).toEqual(new Date(p.reviewedOn));
    }
  });

  it("adds exactly the exercise-library entries and nothing else", async () => {
    const all = await entries();

    const exerciseLibCount =
      2 +
      1 +
      allSelfTestSlugs().length +
      allConditionSlugs().length +
      allExerciseSlugs().length +
      allBodyAreaKeys().length;

    const exerciseLibEntries = all.filter((item) =>
      item.url.slice(BASE.length).startsWith("/exercises"),
    );
    expect(exerciseLibEntries.length).toBe(exerciseLibCount);

    expect(all.length).toBe(
      STATIC_ROUTE_COUNT +
        services.length +
        blogArticles.length +
        exerciseLibCount +
        1 +
        guides.filter((g) => !SITEMAP_EXCLUDED.has(`/guides/${g.slug}`)).length +
        onlinePhysioPages.filter((p) => !SITEMAP_EXCLUDED.has(`/online-physiotherapy-for/${p.slug}`)).length +
        homeVisitTowns.length +
        locationAreas.length,
    );
  });
});

describe("app/services/[slug] exercise-library cross-links", () => {
  it("every service.relatedConditionSlugs entry resolves to a real condition hub", () => {
    for (const service of services) {
      for (const slug of service.relatedConditionSlugs ?? []) {
        expect(getCondition(slug), `${service.slug} -> ${slug}`).not.toBeNull();
      }
    }
  });

  it("renders an /exercises/for/<slug> link per related condition", async () => {
    const service = services.find((item) => item.relatedConditionSlugs?.length);
    expect(service, "expected at least one service with relatedConditionSlugs").toBeDefined();
    const firstSlug = service!.relatedConditionSlugs![0];

    const ui = await ServiceDetailPage({
      params: Promise.resolve({ slug: service!.slug }),
    });
    render(ui);

    const link = screen.getByRole("link", {
      name: new RegExp(`${getCondition(firstSlug)!.name} exercises`, "i"),
    });
    expect(link).toHaveAttribute("href", `/exercises/for/${firstSlug}`);
  });
});
