import { describe, expect, it } from "vitest";

import { metadata as contactMetadata } from "@/app/contact/page";
import { HOME_VISIT_PLACES, HOME_VISIT_TOWNS } from "@/lib/home-visit";
import { HOME_PAGE_TOWN_SLUGS, homeVisitTowns } from "@/lib/home-visit-towns";
import { services } from "@/lib/site-data";
import {
  PERSON_ID,
  PRACTICE_ID,
  glasgowHomeVisitService,
  practiceNode,
  practiceRef,
  serviceSchema,
  siteEntityGraph,
  websiteNode,
} from "@/lib/structured-data";
import { absoluteUrl } from "@/lib/utils";

// The 31 Dec 2026 on-page SEO fixes, round two: where the business says it
// works (schema), the website node, the /contact title and the home page links.

describe("home-visit places", () => {
  it("names every town that has its own home-visit page, one place at a time", () => {
    const wanted = homeVisitTowns.flatMap((town) =>
      /\sGlasgow$/.test(town.name) ? ["Glasgow"] : town.name.split(" and "),
    );
    for (const place of wanted) expect(HOME_VISIT_PLACES, place).toContain(place);
  });

  it("also names every town the site copy and the chat assistant say we visit", () => {
    for (const town of HOME_VISIT_TOWNS) expect(HOME_VISIT_PLACES, town).toContain(town);
  });

  it("has no repeats", () => {
    expect(new Set(HOME_VISIT_PLACES).size).toBe(HOME_VISIT_PLACES.length);
  });

  it("links the home page only to towns that have a page", () => {
    for (const slug of HOME_PAGE_TOWN_SLUGS) {
      expect(homeVisitTowns.some((town) => town.slug === slug), slug).toBe(true);
    }
    expect(new Set(HOME_PAGE_TOWN_SLUGS).size).toBe(HOME_PAGE_TOWN_SLUGS.length);
  });
});

describe("practice areaServed", () => {
  const practice = practiceNode() as Record<string, any>;
  const cities: string[] = practice.areaServed
    .filter((area: any) => area["@type"] === "City")
    .map((area: any) => area.name);

  it("is the UK for video, then every place we visit at home", () => {
    expect(Array.isArray(practice.areaServed)).toBe(true);
    expect(practice.areaServed[0]).toEqual({ "@type": "Country", name: "United Kingdom" });
    expect(cities).toEqual([...HOME_VISIT_PLACES]);
  });

  it("includes places with their own page and the two without one yet", () => {
    for (const place of ["Glasgow", "Paisley", "Clydebank", "Cumbernauld", "Livingston", "Dunfermline"]) {
      expect(cities).toContain(place);
    }
  });

  it("gives the home visit offer the same places, without the UK", () => {
    const offered = practice.makesOffer.itemOffered.areaServed;
    expect(offered.map((area: any) => area.name)).toEqual([...HOME_VISIT_PLACES]);
    expect(JSON.stringify(offered)).not.toContain("United Kingdom");
  });

  it("still publishes no pin on the map", () => {
    expect(practice.geo).toBeUndefined();
  });
});

describe("website node", () => {
  const site = websiteNode() as Record<string, any>;

  it("names the site and links it to the practice", () => {
    expect(site["@type"]).toBe("WebSite");
    expect(site["@id"]).toBe(`${absoluteUrl("/")}#website`);
    expect(site.url).toBe(absoluteUrl("/"));
    expect(site.name).toBe("PhysioOnClick");
    expect(site.alternateName).toContain("Physio On Click");
    expect(site.inLanguage).toBe("en-GB");
    expect(site.publisher).toEqual(practiceRef());
  });

  it("sits in the sitewide graph beside the practice and the practitioner, each with its own id", () => {
    const graph = siteEntityGraph()["@graph"] as Record<string, any>[];
    expect(graph.map((node) => node["@id"])).toEqual([PRACTICE_ID, PERSON_ID, site["@id"]]);
    expect(new Set(graph.map((node) => node["@id"])).size).toBe(graph.length);
  });
});

describe("Glasgow home visit service", () => {
  const service = glasgowHomeVisitService("/glasgow-physiotherapist") as Record<string, any>;

  it("is a Service for Glasgow, run by the practice, with the page's own address", () => {
    expect(service["@type"]).toBe("Service");
    expect(service.serviceType).toBe("Home visit physiotherapy");
    expect(service.provider).toEqual(practiceRef());
    expect(service.url).toBe(absoluteUrl("/glasgow-physiotherapist"));
    expect(service.areaServed).toContainEqual({ "@type": "City", name: "Glasgow" });
  });

  it("carries no price, rating or map pin", () => {
    const json = JSON.stringify(service);
    for (const banned of ["£", "price", "offers", "aggregateRating", "geo"]) {
      expect(json, banned).not.toContain(banned);
    }
  });
});

describe("service pages' areaServed", () => {
  const homeVisitSlugs = [
    "musculoskeletal-physiotherapy",
    "post-surgical-rehabilitation",
    "neurological-rehabilitation",
  ];
  const videoOnlySlugs = ["paediatric-physiotherapy", "gait-and-mobility-assessment", "online-rehab-programmes"];

  it("puts every service in exactly one of the two lists, so a new service needs a decision", () => {
    expect([...homeVisitSlugs, ...videoOnlySlugs].sort()).toEqual(services.map((service) => service.slug).sort());
  });

  it("adds the home-visit places only for services whose page offers home visits", () => {
    for (const service of services) {
      const named = JSON.stringify((serviceSchema(service) as Record<string, any>).areaServed);
      expect(named, service.slug).toContain("United Kingdom");
      if (homeVisitSlugs.includes(service.slug)) expect(named, service.slug).toContain("Glasgow");
      else expect(named, service.slug).not.toContain("Glasgow");
    }
  });

  it("lists a service as a home-visit service only if its page says 'home visit'", () => {
    // The other direction is not tested: the online rehab page mentions home
    // visits only to say where it sends people who need hands-on care.
    for (const service of services.filter((s) => homeVisitSlugs.includes(s.slug))) {
      expect(JSON.stringify(service), service.slug).toMatch(/home visit/i);
    }
  });

  it("treats a service it does not know as UK-wide only", () => {
    const node = serviceSchema({ slug: "something-new", title: "Title", summary: "Summary" }) as Record<string, any>;
    expect(JSON.stringify(node.areaServed)).not.toContain("Glasgow");
  });
});

describe("/contact title", () => {
  it("names a Glasgow physiotherapist and fits a search result", () => {
    const title = String(contactMetadata.title);
    expect(title).toBe("Contact a Glasgow Physiotherapist | PhysioOnClick");
    expect(title.length).toBeLessThanOrEqual(60);
    expect(String((contactMetadata.openGraph as Record<string, unknown>).title)).toBe(title);
  });
});
