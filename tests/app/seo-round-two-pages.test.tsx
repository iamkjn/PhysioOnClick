import { render } from "@testing-library/react";
import type { ReactElement } from "react";
import { describe, expect, it } from "vitest";

import GlasgowPage from "@/app/glasgow-physiotherapist/page";
import HomeVisitsGlasgowPage from "@/app/physiotherapy-home-visits-glasgow/page";
import ServicePage from "@/app/services/[slug]/page";
import { HomeVisitTownLinks } from "@/components/home-visit-town-links";
import { homeVisitTownPath, homeVisitTowns } from "@/lib/home-visit-towns";
import { founder, services } from "@/lib/site-data";
import { practiceRef } from "@/lib/structured-data";
import { absoluteUrl } from "@/lib/utils";

// The 31 Dec 2026 on-page SEO fixes, round two, as the pages render them.

const webPage = (container: HTMLElement) =>
  [...container.querySelectorAll('script[type="application/ld+json"]')]
    .map((script) => JSON.parse(script.textContent ?? "{}"))
    .find((block) => block["@type"] === "WebPage");

describe("the two Glasgow pages say they are about a Glasgow home visit service", () => {
  const pages: [string, () => ReactElement][] = [
    ["/glasgow-physiotherapist", () => <GlasgowPage />],
    ["/physiotherapy-home-visits-glasgow", () => <HomeVisitsGlasgowPage />],
  ];

  it.each(pages)("%s", (path, page) => {
    const { container } = render(page());
    const node = webPage(container);
    expect(node.about).toEqual(practiceRef());
    expect(node.mainEntity).toMatchObject({
      "@type": "Service",
      serviceType: "Home visit physiotherapy",
      url: absoluteUrl(path),
    });
    expect(node.mainEntity.areaServed).toContainEqual({ "@type": "City", name: "Glasgow" });
    expect(JSON.stringify(node)).not.toContain("£");
  });
});

describe("/glasgow-physiotherapist introduces the physiotherapist", () => {
  it("shows the real portrait, described, with a link to About", () => {
    const { container } = render(<GlasgowPage />);
    const image = container.querySelector('img[src*="shivaliba-zala-portrait"]');
    expect(image).not.toBeNull();
    expect(image!.getAttribute("alt")).toBe(`${founder.name}, HCPC registered physiotherapist in Glasgow`);
    const introduction = image!.closest(".glasgow-physio");
    expect(introduction).not.toBeNull();
    expect(introduction!.querySelector('a[href="/about"]')).not.toBeNull();
  });
});

describe("service cover pictures", () => {
  it("each service page describes its cover picture instead of leaving the description empty", async () => {
    for (const service of services) {
      const { container, unmount } = render(await ServicePage({ params: Promise.resolve({ slug: service.slug }) }));
      const image = container.querySelector("img.service-split-image");
      expect(image, service.slug).not.toBeNull();
      const alt = image!.getAttribute("alt") ?? "";
      expect(alt, service.slug).toBe(service.imageAlt);
      expect(alt.length, service.slug).toBeGreaterThan(40);
      expect(alt, service.slug).not.toMatch(/^(image|picture|photo) of/i);
      unmount();
    }
  });
});

describe("HomeVisitTownLinks", () => {
  it("links every town page by default, under the wording the other pages already use", () => {
    const { container } = render(<HomeVisitTownLinks />);
    expect(container.textContent).toMatch(/^Home visits near you:/);
    const hrefs = [...container.querySelectorAll("a")].map((a) => a.getAttribute("href"));
    expect(hrefs).toEqual(homeVisitTowns.map((town) => homeVisitTownPath(town.slug)));
  });

  it("links only the chosen towns, in the order given, then one closing link", () => {
    const { container } = render(
      <HomeVisitTownLinks
        slugs={["ayr", "paisley", "not-a-town"]}
        label="Home visits in:"
        last={{ href: "/locations", label: "all areas we cover" }}
      />,
    );
    expect(container.textContent).toBe("Home visits in: Ayr · Paisley · all areas we cover");
    const hrefs = [...container.querySelectorAll("a")].map((a) => a.getAttribute("href"));
    expect(hrefs).toEqual([homeVisitTownPath("ayr"), homeVisitTownPath("paisley"), "/locations"]);
  });
});
