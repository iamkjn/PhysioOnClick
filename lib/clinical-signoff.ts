/**
 * Placeholder until Shivaliba Zala signs off docs/seo/phase-b-clinical-review.md -
 * set to the real sign-off date (YYYY-MM-DD) before any production deploy; drives
 * bylines, JSON-LD lastReviewed and sitemap lastModified.
 */
export const PHASE_BC_REVIEWED_ON = "2026-10-04";

/**
 * The four Glasgow home-visit condition pages (FND, Parkinson's, stroke,
 * post-operative). Shivaliba Zala read their wording and answered "OK as written"
 * to all seven questions on the read-sheet, including the foot line "Reviewed by
 * Shivaliba Zala (HCPC PH155757) on [date]". This is the day she did that, and the
 * date that line shows. It is a true statement about those pages only: if the
 * wording changes, change it with her say and set the new date. Do not point other
 * pages at it, and do not use PHASE_BC_REVIEWED_ON for these pages (October is
 * before they existed).
 */
export const CONDITION_PAGES_REVIEWED_ON = "2026-12-31";
