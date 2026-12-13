// Online-era pages Google never crawled despite repeated index requests
// (Dec 2026). They stay live and linked from other pages; they are only left
// out of the sitemap so it lists pages we actively want indexed.
export const SITEMAP_EXCLUDED = new Set([
  "/how-online-physiotherapy-works",
  "/guides/what-online-physiotherapy-cannot-do",
  "/online-physiotherapy-for/low-back-pain",
  "/online-physiotherapy-for/rotator-cuff-repair-rehab",
  "/online-physiotherapy-for/multiple-sclerosis",
]);
