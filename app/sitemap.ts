import type { MetadataRoute } from "next";

import { services } from "@/lib/site-data";
import { blogArticles } from "@/lib/blog";
import { guides } from "@/lib/guides";
import { onlinePhysioPages } from "@/lib/online-physio-pages";
import { homeVisitTownPath, homeVisitTowns } from "@/lib/home-visit-towns";
import { locationAreaPath, locationAreas } from "@/lib/locations";
import {
  allBodyAreaKeys,
  allConditionSlugs,
  allExerciseSlugs,
  allSelfTestSlugs,
  getCondition,
  getSelfTest,
} from "@/lib/exercise-library";

const routes = [
  "",
  "/about",
  "/services",
  "/blog",
  "/pricing",
  "/book",
  "/glasgow-physiotherapist",
  "/physiotherapy-home-visits-glasgow",
  "/locations",
  "/manual-therapy-glasgow",
  "/falls-prevention-physiotherapy-glasgow",
  "/elderly-physiotherapy-glasgow",
  "/sports-injury-physiotherapy-glasgow",
  "/chronic-pain-physiotherapy-glasgow",
  "/online-physiotherapy-scotland",
  "/professional-standards",
  "/privacy-policy",
  "/medical-disclaimer",
  "/cancellation-policy",
  "/terms",
  "/contact"
];

// Generated at build time. A per-request sitemap re-runs the blog lookup on
// every crawler hit, which is how this route started returning 500s and hangs
// alongside /blog.
export const dynamic = "force-static";

// Online-era pages Google never crawled despite repeated index requests
// (Dec 2026). They stay live and linked from other pages; they are only left
// out of the sitemap so it lists pages we actively want indexed.
const SITEMAP_EXCLUDED = new Set([
  "/how-online-physiotherapy-works",
  "/guides/what-online-physiotherapy-cannot-do",
  "/online-physiotherapy-for/low-back-pain",
  "/online-physiotherapy-for/rotator-cuff-repair-rehab",
  "/online-physiotherapy-for/multiple-sclerosis",
]);

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = process.env.NEXT_PUBLIC_SITE_URL || "https://physioonclick.co.uk";

  // The dev worker is noindexed (app/layout.tsx); advertising its URLs in a
  // sitemap only invites crawling of a site that should never be in results.
  if (base.includes("dev.physioonclick.co.uk")) return [];

  // No `lastModified` on the static routes: there is no real content-change
  // date to report, and stamping `new Date()` on every build told crawlers that
  // all twelve pages changed every time the site was deployed. An absent
  // lastmod is honest; a fabricated one trains Google to ignore the signal.
  const staticEntries = routes.map((route) => ({ url: `${base}${route}` }));

  // Derived from the services array (not a hardcoded list) so a new/renamed
  // service can't silently drift out of the sitemap.
  const serviceEntries = services.map((service) => ({ url: `${base}/services/${service.slug}` }));

  // Blog was noindex/omitted here until the 2026-08-25 rewrite (108 templated
  // articles collapsed into 36 genuinely distinct ones, see lib/blog.ts) — now
  // submitted like any other content. Unlike the static routes, blog posts have
  // a real content date, so a truthful `lastModified` (last review, else publish
  // date) is a signal worth sending rather than a fabricated one.
  const blogEntries = blogArticles.map((article) => ({
    url: `${base}/blog/${article.slug}`,
    lastModified: new Date(article.lastReviewedAt || article.publishedAt),
  }));

  // Public exercise library (Phase 1). Every URL is derived from
  // lib/exercise-library.ts — the same read helpers the pages themselves use —
  // so a new condition, exercise or body area can't silently drift out of the
  // sitemap, and the encoding here matches the route params exactly.
  const exerciseLibraryEntries = [
    { url: `${base}/exercises` },
    { url: `${base}/exercises/how-we-make-this` },
  ];

  // Condition hubs carry a truthful `lastModified`: `reviewedOn` is a real
  // clinical-review date stamped on the record, not a build timestamp.
  const conditionEntries = allConditionSlugs().map((slug) => ({
    url: `${base}/exercises/for/${slug}`,
    lastModified: new Date(getCondition(slug)!.reviewedOn),
  }));

  // No `lastModified` on the individual exercise or body-area pages: there is
  // no per-item review date to report yet (Phase 2 tracks those), and stamping
  // the build date would be exactly the fabricated signal the static routes
  // above deliberately avoid.
  const exerciseEntries = allExerciseSlugs().map((slug) => ({
    url: `${base}/exercises/${slug}`,
  }));

  const bodyAreaEntries = allBodyAreaKeys().map((key) => ({
    url: `${base}/exercises/area/${key}`,
  }));

  // Self-check tests (Phase 1 - Part B). The index carries no `lastModified`
  // (same rule as /exercises: no single content-change date), but each test
  // record has a real `reviewedOn` clinical-review date, so a truthful
  // `lastModified` is a signal worth sending - same as the condition hubs.
  const selfTestEntries = [
    { url: `${base}/exercises/tests` },
    ...allSelfTestSlugs().map((slug) => ({
      url: `${base}/exercises/tests/${slug}`,
      lastModified: new Date(getSelfTest(slug)!.reviewedOn),
    })),
  ];

  // Editorial guides carry a truthful lastModified: the later of their review
  // date and their last content update.
  const guideEntries = [
    { url: `${base}/guides` },
    ...guides.map((g) => ({
      url: `${base}/guides/${g.slug}`,
      lastModified: new Date(g.updatedOn && g.updatedOn > g.reviewedOn ? g.updatedOn : g.reviewedOn),
    })),
  ];

  // Condition landing pages carry a truthful lastModified (their review date).
  const onlinePhysioEntries = onlinePhysioPages.map((p) => ({
    url: `${base}/online-physiotherapy-for/${p.slug}`,
    lastModified: new Date(p.reviewedOn),
  }));

  // Town home-visit pages, derived from lib/home-visit-towns.ts so a new town
  // can't drift out of the sitemap. No lastModified: no real content date yet.
  const homeVisitTownEntries = homeVisitTowns.map((t) => ({ url: `${base}${homeVisitTownPath(t.slug)}` }));

  const entries = [
    ...staticEntries,
    ...homeVisitTownEntries,
    ...locationAreas.map((a) => ({ url: `${base}${locationAreaPath(a.slug)}` })),
    ...serviceEntries,
    ...blogEntries,
    ...guideEntries,
    ...onlinePhysioEntries,
    ...exerciseLibraryEntries,
    ...conditionEntries,
    ...exerciseEntries,
    ...bodyAreaEntries,
    ...selfTestEntries,
  ];

  return entries.filter((e) => !SITEMAP_EXCLUDED.has(e.url.slice(base.length)));
}
