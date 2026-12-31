// Single source of truth for the site's JSON-LD entity graph. Everything here
// is deliberately small builder functions rather than one giant object: each
// page composes only the nodes it needs, and every node that represents the
// same real-world thing (the practice, the practitioner) shares a stable @id
// so Google's structured-data parser merges the JSON-LD <script> blocks that
// appear together in one page's rendered HTML into a single graph instead of
// treating them as unrelated, duplicate entities.
//
// The practice offers video physiotherapy across the UK and home visits in the
// Glasgow area (no clinic or premises). `areaServed` is the whole UK (video) plus
// every place we visit at home (HOME_VISIT_PLACES in lib/home-visit), while the
// address below represents the Glasgow business location.
//
// Deliberately missing from the public graph:
//   - geo (latitude/longitude — omitted on purpose; publishing precise
//     coordinates for a non-visitable address invites map pins patients
//     would turn up to)
//   - aggregateRating (Google ignores ratings a business marks up about itself)

import { absoluteUrl } from "@/lib/utils";
import { openingHoursSpecification } from "@/lib/appointment-hours";
import { stripLinks } from "@/lib/content-types";
import { founder, pricing, services, withPrices } from "@/lib/site-data";
import { serviceLabelFor } from "@/lib/cal-services";
import { sessionPricePence } from "@/lib/home-visit-pricing";
import { HOME_VISIT_PLACES, type VisitType } from "@/lib/home-visit";
// Import the conditions array directly, not `getCondition` from the
// `@/lib/exercise-library` barrel: this module is pulled into app/layout.tsx
// (siteEntityGraph), so a value import from the barrel would drag the whole
// catalogue (exercises.ts + self-tests.ts, ~330 KB) into every route's graph.
// `lib/conditions.ts` is dependency-free pure data.
import { conditions } from "@/lib/conditions";
import type { Exercise } from "@/lib/exercises";
import { exerciseImageUrl } from "@/lib/exercise-images";
import { hasUploadedImage } from "@/lib/exercise-image-prompts";
import { exerciseSearchName } from "@/lib/exercise-search-titles";
import type { OnlinePhysioPage } from "@/lib/online-physio-pages";
import type { Guide } from "@/lib/guides";
import type { Condition } from "@/lib/conditions";
import type { SelfTest } from "@/lib/self-tests";
import { GOOGLE_PROFILE_URL, PRACTICE_EMAIL, PRACTICE_PHONE, PRACTICE_PHONE_HREF, SOCIAL_LINKS } from "@/lib/practice-contact";
import { APPOINTMENT_LANGUAGES } from "@/lib/free-chat";

const SITE = absoluteUrl("/");

// The phone number lives in lib/practice-contact (dependency-free, so client
// components can use it); re-exported here for existing callers.
export { PRACTICE_PHONE, PRACTICE_PHONE_HREF };

/** Stable @id for the practice entity — every page that mentions the
 *  business links back to this one node instead of re-declaring it. */
export const PRACTICE_ID = `${SITE}#practice`;

/** Stable @id for the practitioner entity (Shivaliba Zala). */
export const PERSON_ID = `${SITE}#shivaliba`;

const AREA_SERVED_UK = { "@type": "Country", name: "United Kingdom" } as const;

/** The places we visit at home, one schema.org City each. */
const HOME_VISIT_AREAS = HOME_VISIT_PLACES.map((name) => ({ "@type": "City", name }));

/** Video appointments reach the whole UK; home visits reach these places as well. */
const AREA_SERVED_HOME_VISITS = [AREA_SERVED_UK, ...HOME_VISIT_AREAS];

/** The services whose pages visibly offer home visits. The others (paediatric,
 *  gait assessment, online rehab programmes) are described as video-only on
 *  their pages, so they stay UK-wide. */
const HOME_VISIT_SERVICE_SLUGS = new Set([
  "musculoskeletal-physiotherapy",
  "post-surgical-rehabilitation",
  "neurological-rehabilitation"
]);

/** Reference-only pointer at the practice node, for pages/entities that need
 *  to link to it (e.g. `publisher`, `provider`) without repeating its data. */
export function practiceRef() {
  return { "@id": PRACTICE_ID };
}

/** Reference-only pointer at the practitioner node. */
export function personRef() {
  return { "@id": PERSON_ID };
}

/** The full practice entity. Emit this once sitewide (app/layout.tsx); every
 *  other page should use practiceRef() instead of redeclaring it. */
export function practiceNode() {
  return {
    "@type": ["MedicalBusiness", "Physiotherapy"],
    "@id": PRACTICE_ID,
    name: "PhysioOnClick",
    url: SITE,
    description:
      "Evidence-based physiotherapy and rehabilitation in Glasgow and online across the UK.",
    medicalSpecialty: "Physiotherapy",
    areaServed: AREA_SERVED_HOME_VISITS,
    address: {
      "@type": "PostalAddress",
      streetAddress: "7 Springfield Gardens",
      addressLocality: "Glasgow",
      postalCode: "G31 4HS",
      addressCountry: "GB"
    },
    // The Google Business Profile (service-area listing, address hidden there).
    hasMap: GOOGLE_PROFILE_URL,
    email: PRACTICE_EMAIL,
    telephone: "+44 7557 684395",
    // Video consultations are available UK-wide; home visits are a separate,
    // Glasgow-only service. There is no clinic or walk-in premises, and no
    // geo is published (service-area business).
    availableChannel: [
      {
        "@type": "ServiceChannel",
        serviceType: "Online video consultation",
        serviceUrl: absoluteUrl("/book"),
        availableLanguage: [...APPOINTMENT_LANGUAGES]
      },
      {
        "@type": "ServiceChannel",
        serviceType: "Home visit physiotherapy",
        serviceUrl: absoluteUrl("/book?visit=home"),
        availableLanguage: [...APPOINTMENT_LANGUAGES]
      }
    ],
    makesOffer: {
      "@type": "Offer",
      itemOffered: {
        "@type": "Service",
        name: "Home visit physiotherapy",
        serviceType: "Home visit physiotherapy",
        areaServed: HOME_VISIT_AREAS,
        url: absoluteUrl("/glasgow-physiotherapist")
      }
    },
    // Same source as /contact and the booking calendar (lib/appointment-hours):
    // contradicting hours are worse than none.
    openingHoursSpecification: openingHoursSpecification(),
    logo: absoluteUrl("/social/physioonclick-avatar.png"),
    image: absoluteUrl("/og-home-visits.png"),
    // The social profiles come from the same list as the footer links, so the
    // two cannot drift apart.
    sameAs: [
      ...SOCIAL_LINKS.map((link) => link.href),
      GOOGLE_PROFILE_URL,
      "https://uk.trustpilot.com/review/physioonclick.co.uk",
      "https://www.csp.org.uk/public-patient/find-physiotherapist/physio2u/physioonclick",
      "https://www.freeindex.co.uk/profile(physioonclick)_866638.htm",
      "https://www.yell.com/biz/physioonclick-glasgow-11072665/"
    ],
    founder: personRef()
  };
}

/** The full practitioner entity. Emit this once sitewide alongside the
 *  practice node; other pages should use personRef() instead. */
export function personNode() {
  return {
    "@type": "Person",
    "@id": PERSON_ID,
    name: founder.name,
    jobTitle: "Physiotherapist",
    url: absoluteUrl("/about"),
    worksFor: practiceRef(),
    alumniOf: { "@type": "CollegeOrUniversity", name: "University of Dundee" },
    hasCredential: [
      {
        "@type": "EducationalOccupationalCredential",
        credentialCategory: "degree",
        name: "MSc Orthopaedic & Rehabilitation Technology",
        recognizedBy: { "@type": "CollegeOrUniversity", name: "University of Dundee" }
      },
      {
        "@type": "EducationalOccupationalCredential",
        credentialCategory: "license",
        name: "HCPC Registered Physiotherapist",
        // The registration number is the strongest trust signal a sole
        // practitioner has: it is independently checkable against the public
        // HCPC register, which is exactly what a YMYL health entity needs.
        identifier: "PH155757",
        recognizedBy: {
          "@type": "Organization",
          name: "Health and Care Professions Council",
          alternateName: "HCPC"
        }
      }
    ],
    memberOf: { "@type": "Organization", name: "Chartered Society of Physiotherapy", alternateName: "CSP" },
    // Independent profiles that corroborate the practitioner entity. The CSP
    // member profile backs up the memberOf claim above and links back here.
    sameAs: [
      "https://www.linkedin.com/in/dr-shivaliba-zala/",
      "https://www.csp.org.uk/user/zalashivali1998gmailcom"
    ],
    knowsAbout: [...services.map((service) => service.title), "Manual therapy"],
    // Appointments are offered in these languages (owner decision 2026-12-30).
    knowsLanguage: [...APPOINTMENT_LANGUAGES]
  };
}

/** The site itself, so search engines read the brand name correctly. */
export function websiteNode() {
  return {
    "@type": "WebSite",
    "@id": `${SITE}#website`,
    url: SITE,
    name: "PhysioOnClick",
    alternateName: ["Physio On Click"],
    inLanguage: "en-GB",
    publisher: practiceRef()
  };
}

/** "Physiotherapy home visits in Glasgow", the service the two Glasgow landing
 *  pages are about. No price: prices stay out of structured data. */
export function glasgowHomeVisitService(path: string) {
  return {
    "@type": "Service",
    name: "Physiotherapy home visits in Glasgow",
    serviceType: "Home visit physiotherapy",
    url: absoluteUrl(path),
    provider: practiceRef(),
    areaServed: [
      { "@type": "City", name: "Glasgow" },
      { "@type": "Place", name: "West End, Glasgow" },
      { "@type": "Place", name: "Southside, Glasgow" }
    ]
  };
}

/** Sitewide graph: the practice, practitioner and website, emitted once from
 *  app/layout.tsx so every page shares the same nodes by @id. */
export function siteEntityGraph() {
  return {
    "@context": "https://schema.org",
    "@graph": [practiceNode(), personNode(), websiteNode()]
  };
}

export type BreadcrumbItem = { name: string; path: string };

/** BreadcrumbList from an ordered [{name, path}] array, path relative to site
 *  root (e.g. "/", "/blog", "/blog/my-post"). */
export function breadcrumbs(items: BreadcrumbItem[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: absoluteUrl(item.path)
    }))
  };
}

/** Service entity builder, consumed by the service detail pages. Kept generic
 *  over slug/title/summary so callers don't need the full Service shape from
 *  lib/site-data.ts. */
export function serviceSchema(service: { slug: string; title: string; summary: string }) {
  return {
    "@context": "https://schema.org",
    "@type": "MedicalTherapy",
    name: service.title,
    description: service.summary,
    url: absoluteUrl(`/services/${service.slug}`),
    provider: practiceRef(),
    areaServed: HOME_VISIT_SERVICE_SLUGS.has(service.slug) ? AREA_SERVED_HOME_VISITS : AREA_SERVED_UK
  };
}

// --- Public exercise library (Phase 1) --------------------------------------
//
// Google retired the HowTo and FAQPage rich results, so these builders never
// emit `@type: "HowTo"` or `@type: "FAQPage"`. The exercise step list and the
// condition FAQ are rendered as plain semantic HTML on the pages themselves;
// here they ride along inside a `MedicalWebPage` (the step list implicitly, the
// FAQ as bare `Question`/`Answer` nodes under `mainEntity`), which stays valid
// and machine-readable without triggering a dead rich result.
//
// The original catalogue has no per-exercise clinical review date, so those
// pages share one module constant; records reviewed later carry their own
// `Exercise.reviewedOn`. Condition hubs already carry their own `reviewedOn`.
const REVIEW_DATE = "2026-09-08";

/** Trim `text` to a single, tidy ~155-character sentence fragment for use as a
 *  meta-style `description`. Cuts on a word boundary and adds an ellipsis only
 *  when it actually truncated. Uses "..." not the U+2026 glyph — house style
 *  keeps this content ASCII/Latin-1 (see tests/lib/conditions.test.ts). */
function shortDescription(text: string, max = 152): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  const slice = clean.slice(0, max);
  const cut = slice.slice(0, slice.lastIndexOf(" ")).trimEnd().replace(/[.,;:]$/, "");
  return `${cut || slice.trimEnd()}...`;
}

/** Ownership claim carried by every exercise-library page. */
const LIBRARY_COPYRIGHT = {
  copyrightHolder: { "@id": PRACTICE_ID },
  copyrightNotice: "© PhysioOnClick. Personal use only; professional reuse requires written permission."
} as const;

/** `MedicalWebPage` for a single exercise page. Reuses the sitewide
 *  practitioner node by @id (`personRef()`) for both `author` and `reviewedBy`
 *  rather than re-declaring the Person here. */
export function exerciseWebPage(ex: Exercise, path: string): object {
  const condition = ex.condition?.trim();
  // Declaring the real illustration is what makes it eligible as the result
  // thumbnail and in Google Images. Only once it's actually uploaded — the
  // image route serves a placeholder SVG otherwise.
  const image = hasUploadedImage(ex.id)
    ? {
        "@type": "ImageObject",
        contentUrl: absoluteUrl(exerciseImageUrl(ex.id, "full")),
        url: absoluteUrl(exerciseImageUrl(ex.id, "full")),
        width: 960,
        height: 960,
        caption: `${ex.title} exercise demonstration`,
        creditText: "PhysioOnClick",
        // Typed inline: Google's image-metadata check does not resolve a
        // bare @id ref and flags "Invalid object type for field creator".
        creator: { "@type": "Organization", "@id": PRACTICE_ID, name: "PhysioOnClick" },
        // Google Images "Licensable" fields: the Terms carry the reuse
        // licence (personal use only); permission is requested via Contact.
        license: absoluteUrl("/terms"),
        acquireLicensePage: absoluteUrl("/contact"),
        ...LIBRARY_COPYRIGHT,
      }
    : null;
  return {
    "@context": "https://schema.org",
    "@type": "MedicalWebPage",
    name: exerciseSearchName(ex.slug, ex.title),
    ...(image ? { image, primaryImageOfPage: image } : {}),
    description: shortDescription(ex.setup ?? ex.description ?? ""),
    url: absoluteUrl(path),
    ...(condition
      ? { about: { "@type": "MedicalCondition", name: condition } }
      : {}),
    author: personRef(),
    // A draft has not been reviewed yet, so it claims no reviewer or date.
    ...(ex.draft ? {} : { reviewedBy: personRef() }),
    ...LIBRARY_COPYRIGHT,
    ...(ex.draft ? {} : { lastReviewed: ex.reviewedOn ?? REVIEW_DATE }),
    inLanguage: "en-GB",
    isPartOf: { "@id": absoluteUrl("/exercises") }
  };
}

/** `MedicalWebPage` for a condition hub. The FAQ is carried as `mainEntity`
 *  `Question`/`Answer` nodes — NOT wrapped in a `FAQPage` type, which is valid
 *  inside a web page and does not trigger the retired FAQ rich result. */
export function conditionWebPage(c: Condition, path: string): object {
  const alternateName = c.aka && c.aka.length > 0 ? c.aka : undefined;
  return {
    "@context": "https://schema.org",
    "@type": "MedicalWebPage",
    name: c.seoTitle,
    description: c.seoDescription,
    url: absoluteUrl(path),
    about: {
      "@type": "MedicalCondition",
      name: c.name,
      ...(alternateName ? { alternateName } : {})
    },
    author: personRef(),
    reviewedBy: personRef(),
    ...LIBRARY_COPYRIGHT,
    lastReviewed: c.reviewedOn,
    inLanguage: "en-GB",
    mainEntity: c.faqs.map((f) => ({
      "@type": "Question",
      name: f.q,
      acceptedAnswer: { "@type": "Answer", text: f.a }
    }))
  };
}

/** `MedicalWebPage` for a single self-check test page.
 *
 *  Deliberately NOT `MedicalTest` or `MedicalGuideline` (spec 11a "Schema"):
 *  those types assert a validated clinical instrument, and these pages are
 *  informational triage that explicitly cannot rule a condition in or out. The
 *  numbered step list rides along implicitly inside the web page, exactly as on
 *  the exercise pages - never `HowTo` or `FAQPage`. */
export function selfTestWebPage(t: SelfTest, path: string): object {
  const firstSlug = t.conditionSlugs[0];
  const aboutName = firstSlug
    ? (conditions.find((c) => c.slug === firstSlug)?.name ?? firstSlug)
    : undefined;
  return {
    "@context": "https://schema.org",
    "@type": "MedicalWebPage",
    name: `${t.name} - self-check test`,
    description: shortDescription(t.whatItChecks),
    url: absoluteUrl(path),
    ...(aboutName
      ? { about: { "@type": "MedicalCondition", name: aboutName } }
      : {}),
    author: personRef(),
    reviewedBy: personRef(),
    ...LIBRARY_COPYRIGHT,
    lastReviewed: t.reviewedOn,
    inLanguage: "en-GB",
    isPartOf: { "@id": absoluteUrl("/exercises/tests") }
  };
}

/** A `VideoObject` for an exercise's demo video, or `null` when there is no
 *  structured video to describe. Every current exercise returns `null`: a bare
 *  embed URL does not satisfy Google's VideoObject requirements (name,
 *  thumbnailUrl, uploadDate, contentUrl/embedUrl), so this stays a stub until
 *  Phase 4 adds a real `videoObject` field to `Exercise`. */
export function exerciseVideoObject(ex: Exercise): object | null {
  const video = (ex as { videoObject?: Record<string, unknown> }).videoObject;
  if (!video) return null;
  return {
    "@context": "https://schema.org",
    "@type": "VideoObject",
    ...video
  };
}

/** MedicalWebPage for an editorial guide. FAQs ride along as Question/Answer
 *  nodes (no FAQPage markup: Google retired that rich result). */
export function guideWebPage(g: Guide, path: string): object {
  return {
    "@context": "https://schema.org",
    "@type": "MedicalWebPage",
    name: g.seoTitle,
    headline: g.title,
    description: g.seoDescription,
    url: absoluteUrl(path),
    author: personRef(),
    reviewedBy: personRef(),
    datePublished: g.publishedOn,
    ...(g.updatedOn ? { dateModified: g.updatedOn } : {}),
    lastReviewed: g.reviewedOn,
    inLanguage: "en-GB",
    citation: g.sources.map((s) => s.url),
    // Answers quoting a price are left out (see components/no-snippet).
    mainEntity: g.faqs.filter((f) => !withPrices(f.a).includes("£")).map((f) => ({
      "@type": "Question",
      name: stripLinks(withPrices(f.q)),
      acceptedAnswer: { "@type": "Answer", text: stripLinks(withPrices(f.a)) }
    }))
  };
}

/** MedicalWebPage for an "online physiotherapy for [condition]" landing page.
 *  Same shape as guideWebPage, plus the condition it is about. */
export function onlinePhysioWebPage(p: OnlinePhysioPage, path: string): object {
  return {
    "@context": "https://schema.org",
    "@type": "MedicalWebPage",
    name: p.seoTitle,
    headline: p.h1,
    description: p.seoDescription,
    url: absoluteUrl(path),
    about: { "@type": p.about?.type ?? "MedicalCondition", name: p.about?.name ?? p.name },
    author: personRef(),
    reviewedBy: personRef(),
    lastReviewed: p.reviewedOn,
    inLanguage: "en-GB",
    citation: p.sources.map((s) => s.url),
    mainEntity: p.faqs.filter((f) => !withPrices(f.a).includes("£")).map((f) => ({
      "@type": "Question",
      name: stripLinks(withPrices(f.q)),
      acceptedAnswer: { "@type": "Answer", text: stripLinks(withPrices(f.a)) }
    }))
  };
}
