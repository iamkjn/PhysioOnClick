import { describe, expect, it } from "vitest";

import { metadata as aboutMetadata } from "@/app/about/page";
import { generateMetadata as locationAreaMetadata } from "@/app/locations/[area]/page";
import { metadata as locationsHubMetadata } from "@/app/locations/page";
import { APPOINTMENT_LANGUAGES, LANGUAGES_LINE } from "@/lib/free-chat";
import { guides } from "@/lib/guides";
import { locationAreas } from "@/lib/locations";
import { onlinePhysioPages } from "@/lib/online-physio-pages";
import {
  GOOGLE_PLACE_ID,
  GOOGLE_PROFILE_URL,
  GOOGLE_REVIEW_URL,
  GOOGLE_REVIEWS_URL,
  SOCIAL_LINKS,
} from "@/lib/practice-contact";
import { shareDefaults, withShare } from "@/lib/share-meta";
import { services } from "@/lib/site-data";
import { personNode, practiceNode, siteEntityGraph } from "@/lib/structured-data";

// The 31 Dec 2026 SEO quick fixes: Google and social links, share previews,
// business data and search-result titles.

describe("Google profile and social links", () => {
  it("keys every Google link on the profile's Place ID", () => {
    expect(GOOGLE_REVIEW_URL).toBe(`https://search.google.com/local/writereview?placeid=${GOOGLE_PLACE_ID}`);
    expect(GOOGLE_REVIEWS_URL).toBe(`https://search.google.com/local/reviews?placeid=${GOOGLE_PLACE_ID}`);
    expect(GOOGLE_PROFILE_URL).toContain(`query_place_id=${GOOGLE_PLACE_ID}`);
  });

  it("lists the four public social profiles as plain https links", () => {
    expect(SOCIAL_LINKS.map((l) => l.name)).toEqual(["Facebook", "Instagram", "TikTok", "YouTube"]);
    for (const link of SOCIAL_LINKS) {
      expect(link.href, link.name).toMatch(/^https:\/\/(www\.)?[a-z.]+\/\S+$/);
      expect(link.href, link.name).not.toContain("?");
    }
  });
});

describe("business data (schema.org)", () => {
  const practice = practiceNode() as Record<string, any>;

  it("names the social profiles and the Google profile in sameAs, once each", () => {
    for (const link of SOCIAL_LINKS) expect(practice.sameAs, link.name).toContain(link.href);
    expect(practice.sameAs).toContain(GOOGLE_PROFILE_URL);
    expect(new Set(practice.sameAs).size).toBe(practice.sameAs.length);
    // The directory listings that were there before are still there.
    expect(practice.sameAs.some((u: string) => u.includes("trustpilot.com"))).toBe(true);
    expect(practice.sameAs.some((u: string) => u.includes("yell.com"))).toBe(true);
  });

  it("points hasMap at the Google profile", () => {
    expect(practice.hasMap).toBe(GOOGLE_PROFILE_URL);
  });

  it("offers video and home visits in all four appointment languages", () => {
    expect(practice.availableChannel).toHaveLength(2);
    for (const channel of practice.availableChannel) {
      expect(channel.availableLanguage, channel.serviceType).toEqual([...APPOINTMENT_LANGUAGES]);
    }
  });

  it("keeps the languages list in step with the sentence shown on the site", () => {
    for (const language of APPOINTMENT_LANGUAGES) expect(LANGUAGES_LINE).toContain(language);
    // ...and the sentence names no language the list leaves out.
    const named = LANGUAGES_LINE.replace("Appointments in ", "").split(/,\s*|\s+and\s+/);
    expect(named.sort()).toEqual([...APPOINTMENT_LANGUAGES].sort());
  });

  it("lists the languages on the practitioner too", () => {
    expect((personNode() as Record<string, any>).knowsLanguage).toEqual([...APPOINTMENT_LANGUAGES]);
  });

  it("still carries no price and no self-served rating", () => {
    const json = JSON.stringify(siteEntityGraph());
    expect(json).not.toContain("£");
    expect(json).not.toContain("aggregateRating");
    expect(json).not.toContain('"geo"');
  });
});

describe("withShare", () => {
  const meta = withShare(
    { alternates: { canonical: "/x" }, title: "Page title | PhysioOnClick", description: "What the page is about." },
    "/x",
  ) as Record<string, any>;

  it("keeps the page's own metadata and copies its words into og: and twitter:", () => {
    expect(meta.alternates).toEqual({ canonical: "/x" });
    expect(meta.openGraph).toMatchObject({
      type: "website",
      title: "Page title | PhysioOnClick",
      description: "What the page is about.",
      url: "/x",
      siteName: "PhysioOnClick",
      locale: "en_GB",
    });
    expect(meta.twitter).toMatchObject({
      card: "summary_large_image",
      title: "Page title | PhysioOnClick",
      description: "What the page is about.",
    });
  });

  it("carries the shared 1200x630 image on both cards", () => {
    expect(meta.openGraph.images).toEqual(shareDefaults.images);
    expect(meta.twitter.images).toEqual(["/og-home-visits.png"]);
  });
});

describe("titles fit a search result (60 characters)", () => {
  const MAX = 60;

  it("the neurological physiotherapy service keeps its lead phrase and fits", () => {
    const title = services.find((s) => s.slug === "neurological-rehabilitation")!.seoTitle;
    expect(title).toBe("Neurological Physiotherapy Glasgow: At Home | PhysioOnClick");
    expect(title.length).toBeLessThanOrEqual(MAX);
  });

  it("every online-physiotherapy-for page and every guide fits", () => {
    for (const page of onlinePhysioPages) expect(page.seoTitle.length, page.slug).toBeLessThanOrEqual(MAX);
    for (const guide of guides) expect(guide.seoTitle.length, guide.slug).toBeLessThanOrEqual(MAX);
  });

  it("every /locations/<area> title fits, and names the area's own towns", async () => {
    for (const area of locationAreas) {
      const meta = await locationAreaMetadata({ params: Promise.resolve({ area: area.slug }) });
      const title = String(meta.title);
      expect(title.length, area.slug).toBeLessThanOrEqual(MAX);
      expect(title, area.slug).toContain(area.shortName ?? area.name);
    }
  });

  it("puts Glasgow in the /locations and /about titles", () => {
    expect(String(locationsHubMetadata.title)).toBe("Home Physio Around Glasgow: Areas We Cover | PhysioOnClick");
    expect(String(aboutMetadata.title)).toBe("Shivaliba Zala, Glasgow Physiotherapist | PhysioOnClick");
    for (const title of [locationsHubMetadata.title, aboutMetadata.title]) {
      expect(String(title).length).toBeLessThanOrEqual(MAX);
    }
  });
});
