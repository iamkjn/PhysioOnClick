import { describe, expect, it } from "vitest";
import * as services from "@/app/services/[slug]/page";
import * as guides from "@/app/guides/[slug]/page";
import * as locations from "@/app/locations/[area]/page";
import * as towns from "@/app/physiotherapy-home-visits/[town]/page";
import * as onlineFor from "@/app/online-physiotherapy-for/[slug]/page";
import * as library from "@/app/exercises/page";
import * as bodyArea from "@/app/exercises/area/[bodyArea]/page";
import * as selfTests from "@/app/exercises/tests/page";
import * as howWeMake from "@/app/exercises/how-we-make-this/page";
import * as glasgow from "@/app/glasgow-physiotherapist/page";
import * as homeVisitsHub from "@/app/physiotherapy-home-visits-glasgow/page";
import * as locationsHub from "@/app/locations/page";
import * as about from "@/app/about/page";
import * as pricing from "@/app/pricing/page";
import * as servicesIndex from "@/app/services/page";
import * as book from "@/app/book/page";
import * as contact from "@/app/contact/page";
import * as guidesIndex from "@/app/guides/page";
import * as manualTherapy from "@/app/manual-therapy-glasgow/page";
import * as falls from "@/app/falls-prevention-physiotherapy-glasgow/page";
import * as elderly from "@/app/elderly-physiotherapy-glasgow/page";
import * as sports from "@/app/sports-injury-physiotherapy-glasgow/page";
import * as chronicPain from "@/app/chronic-pain-physiotherapy-glasgow/page";
import * as fnd from "@/app/fnd-physiotherapy-glasgow/page";
import * as parkinsons from "@/app/parkinsons-physiotherapy-glasgow/page";
import * as stroke from "@/app/stroke-physiotherapy-glasgow/page";
import * as postOperative from "@/app/post-operative-physiotherapy-glasgow/page";
import * as scotland from "@/app/online-physiotherapy-scotland/page";
import * as terms from "@/app/terms/page";
import * as privacy from "@/app/privacy-policy/page";
import * as cancellation from "@/app/cancellation-policy/page";
import * as disclaimer from "@/app/medical-disclaimer/page";
import * as standards from "@/app/professional-standards/page";

// A page-level openGraph replaces the root layout's whole object, so any page
// that sets one has to carry the share image itself.
const pages: [string, any][] = [
  ["services", services],
  ["guides", guides],
  ["locations", locations],
  ["home-visit towns", towns],
  ["online-physiotherapy-for", onlineFor],
  ["exercise library", library],
  ["exercise body area", bodyArea],
  ["self-tests index", selfTests],
  ["how we make this", howWeMake],
];

async function metadataFor(page: any) {
  if (page.metadata) return page.metadata;
  const params = page.generateStaticParams ? (await page.generateStaticParams())[0] : {};
  return page.generateMetadata({ params: Promise.resolve(params), searchParams: Promise.resolve({}) });
}

describe("share images", () => {
  it.each(pages)("%s has an Open Graph image and site name", async (_name, page) => {
    const { openGraph } = await metadataFor(page);
    expect(openGraph.images?.length).toBeGreaterThan(0);
    expect(openGraph.siteName).toBe("PhysioOnClick");
    expect(openGraph.locale).toBe("en_GB");
  });
});

// These pages used to inherit the root layout's generic "PhysioOnClick" preview
// (31 Dec 2026 SEO audit), so every link shared from them looked the same.
const ownPreviewPages: [string, any][] = [
  ["/glasgow-physiotherapist", glasgow],
  ["/physiotherapy-home-visits-glasgow", homeVisitsHub],
  ["/locations", locationsHub],
  ["/about", about],
  ["/pricing", pricing],
  ["/services", servicesIndex],
  ["/book", book],
  ["/contact", contact],
  ["/guides", guidesIndex],
  ["/manual-therapy-glasgow", manualTherapy],
  ["/falls-prevention-physiotherapy-glasgow", falls],
  ["/elderly-physiotherapy-glasgow", elderly],
  ["/sports-injury-physiotherapy-glasgow", sports],
  ["/chronic-pain-physiotherapy-glasgow", chronicPain],
  ["/fnd-physiotherapy-glasgow", fnd],
  ["/parkinsons-physiotherapy-glasgow", parkinsons],
  ["/stroke-physiotherapy-glasgow", stroke],
  ["/post-operative-physiotherapy-glasgow", postOperative],
  ["/online-physiotherapy-scotland", scotland],
  ["/terms", terms],
  ["/privacy-policy", privacy],
  ["/cancellation-policy", cancellation],
  ["/medical-disclaimer", disclaimer],
  ["/professional-standards", standards],
];

describe("own share previews", () => {
  it.each(ownPreviewPages)("%s previews with its own title and description", (path, page) => {
    const m = page.metadata;
    expect(m.alternates.canonical).toBe(path);
    expect(m.openGraph.title).toBe(m.title);
    expect(m.openGraph.title).not.toBe("PhysioOnClick");
    expect(m.openGraph.description).toBe(m.description);
    expect(m.openGraph.url).toBe(path);
    expect(m.openGraph.siteName).toBe("PhysioOnClick");
    expect(m.openGraph.images?.length).toBeGreaterThan(0);
    expect(m.twitter).toMatchObject({ card: "summary_large_image", title: m.title, description: m.description });
    expect(m.twitter.images?.length).toBeGreaterThan(0);
    // The price policy: no price in a title or description, so none in a preview.
    expect(`${m.openGraph.title} ${m.openGraph.description}`).not.toContain("£");
  });
});
