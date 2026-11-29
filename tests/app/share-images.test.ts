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
