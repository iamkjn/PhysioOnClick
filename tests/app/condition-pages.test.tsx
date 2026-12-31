import { describe, it, expect } from "vitest";
import { render } from "@testing-library/react";
import { SpecialtyLanding } from "@/components/specialty-landing";
import ServicePage from "@/app/services/[slug]/page";
import OnlinePhysioPage from "@/app/online-physiotherapy-for/[slug]/page";
import sitemap from "@/app/sitemap";
import { onlinePhysioPages } from "@/lib/online-physio-pages";
import { services } from "@/lib/site-data";
import { specialtyPage, specialtyPages } from "@/lib/specialty-pages";
import { FREE_CHAT_ABOUT, FREE_CHAT_LEAD, LANGUAGES_LINE } from "@/lib/free-chat";
import { PAGE_DISCLAIMER } from "@/lib/exercise-disclaimer";
import { visitRequestHrefAbout } from "@/lib/visit-request";
import { CONDITION_PAGES_REVIEWED_ON, PHASE_BC_REVIEWED_ON } from "@/lib/clinical-signoff";

// The four condition pages added 31 Dec 2026 (FND, Parkinson's, stroke,
// post-operative). Shivaliba read the wording on 31 Dec 2026 and answered "OK as
// written" to all seven read-sheet questions, including the foot line "Reviewed by
// Shivaliba Zala (HCPC PH155757) on [date]". These tests pin the rules the owner
// and the clinical review set: sourced clinical text, no invented claims, that
// reviewed line on these four pages and no others, prices only inside the
// no-snippet wrapper, and a link in from the hub and the video pages so the pages
// are not orphans.
const CONDITION_PATHS = [
  "/fnd-physiotherapy-glasgow",
  "/parkinsons-physiotherapy-glasgow",
  "/stroke-physiotherapy-glasgow",
  "/post-operative-physiotherapy-glasgow",
];
const conditionPages = CONDITION_PATHS.map((path) => specialtyPage(path));
const SOURCE_HOSTS = new Set(["www.nhs.uk", "www.nhsinform.scot", "www.nice.org.uk", "doi.org"]);

describe("condition pages (FND, Parkinson's, stroke, post-operative)", () => {
  it("are exactly the specialty pages that carry the longer sections", () => {
    expect(specialtyPages.filter((page) => page.about).map((page) => page.path)).toEqual(CONDITION_PATHS);
  });

  it.each(conditionPages)("$path shows the explainer, the at-home section, the free chat and the languages", (page) => {
    const { container } = render(<SpecialtyLanding page={page} />);
    const headings = [...container.querySelectorAll("h2")].map((h) => h.textContent);
    expect(headings).toContain(page.about!.heading);
    expect(headings).toContain(page.atHome!.heading);
    const text = container.textContent ?? "";
    for (const paragraph of page.about!.paragraphs) expect(text).toContain(paragraph);
    for (const point of page.atHome!.points) expect(text).toContain(point);
    const chat = container.querySelector(`a[href="${visitRequestHrefAbout(FREE_CHAT_ABOUT)}"]`);
    expect(chat?.textContent).toBe(FREE_CHAT_LEAD);
    expect(text).toContain(LANGUAGES_LINE);
  });

  it.each(conditionPages)("$path lists official sources and the shared page disclaimer", (page) => {
    const { container } = render(<SpecialtyLanding page={page} />);
    const section = container.querySelector("[data-sources]");
    expect(section).not.toBeNull();
    const links = [...section!.querySelectorAll("a")];
    expect(links).toHaveLength(page.sources!.length);
    expect(links.length).toBeGreaterThanOrEqual(3);
    for (const link of links) {
      const url = new URL(link.getAttribute("href")!);
      expect(url.protocol).toBe("https:");
      expect(SOURCE_HOSTS.has(url.host), url.host).toBe(true);
      expect(link.getAttribute("rel")).toContain("noopener");
      // links inherit the text colour sitewide, so without this class a reader cannot tell they are clickable
      expect(link.classList.contains("inline-link"), url.href).toBe(true);
    }
    expect(section!.textContent).toContain(PAGE_DISCLAIMER);
  });

  it.each(conditionPages)("$path makes no invented claims", (page) => {
    const text = render(<SpecialtyLanding page={page} />).container.textContent ?? "";
    expect(text).not.toMatch(/years of experience|our specialist|specialises in|specializes in|expert in|experienced in/i);
    expect(text).not.toMatch(/guarantee|\bcure\b|recover fully|full recovery/i);
  });

  it.each(conditionPages)("$path ends with the reviewed line Shivaliba approved, and claims no more than that", (page) => {
    const { container } = render(<SpecialtyLanding page={page} />);
    const lines = container.querySelectorAll("[data-reviewed-line]");
    expect(lines).toHaveLength(1);
    // exactly the wording she approved in question 7, with the day she read the pages
    expect(lines[0].textContent).toBe("Reviewed by Shivaliba Zala (HCPC PH155757) on 31 December 2026.");
    // it sits in the foot section, after the sources and before the shared disclaimer
    const section = container.querySelector("[data-sources]")!;
    expect(section.contains(lines[0])).toBe(true);
    const disclaimer = section.querySelector("[data-page-disclaimer]")!;
    expect(lines[0].compareDocumentPosition(disclaimer) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    // she reviewed them; she did not write them, and nothing says "last reviewed" or "clinically reviewed"
    const text = container.textContent ?? "";
    expect(text).not.toMatch(/written (and|by)|last reviewed|clinically reviewed/i);
    expect(text.match(/reviewed by/gi)).toHaveLength(1);
  });

  it("the review date is the day she read the pages, never the October placeholder the video pages use", () => {
    expect(CONDITION_PAGES_REVIEWED_ON).toBe("2026-12-31");
    expect(CONDITION_PAGES_REVIEWED_ON).not.toBe(PHASE_BC_REVIEWED_ON);
    expect(CONDITION_PAGES_REVIEWED_ON > PHASE_BC_REVIEWED_ON).toBe(true);
    for (const page of conditionPages) expect(page.reviewedOn, page.path).toBe(CONDITION_PAGES_REVIEWED_ON);
  });

  it.each(conditionPages)("$path keeps every price inside the no-snippet wrapper and out of the structured data", (page) => {
    const { container } = render(<SpecialtyLanding page={page} />);
    for (const script of container.querySelectorAll('script[type="application/ld+json"]')) {
      expect(script.textContent).not.toContain("£");
    }
    const copy = container.cloneNode(true) as HTMLElement;
    copy.querySelectorAll("[data-nosnippet]").forEach((node) => node.remove());
    copy.querySelectorAll("script").forEach((node) => node.remove());
    expect(copy.textContent).not.toContain("£");
    expect(page.metaTitle + page.metaDescription).not.toContain("£");
  });

  it.each(conditionPages)("$path has an urgent-care line that names 999", (page) => {
    expect(page.urgent).toMatch(/999/);
  });

  it("the FND page says FND is diagnosed by a neurologist and that we do not diagnose it", () => {
    const text = render(<SpecialtyLanding page={specialtyPage("/fnd-physiotherapy-glasgow")} />).container.textContent ?? "";
    expect(text).toContain("diagnosed by a neurologist");
    expect(text).toMatch(/We do not diagnose FND/);
  });

  it("the FND page does not overstate the Physio4FMD trial and says it is not evidence about home visits", () => {
    const text = render(<SpecialtyLanding page={specialtyPage("/fnd-physiotherapy-glasgow")} />).container.textContent ?? "";
    expect(text).toContain("did not find a difference in its main measure of physical functioning at 12 months");
    expect(text).toContain("The trial abstract does not describe home visits, so it is not evidence about our service");
    expect(text).toContain("We make no promise of any outcome");
  });

  it("the post-operative page starts rehab only once the surgical team says so and leaves wounds to them", () => {
    const text = render(<SpecialtyLanding page={specialtyPage("/post-operative-physiotherapy-glasgow")} />).container.textContent ?? "";
    expect(text).toContain("once your surgical team has said you are ready for outpatient or community physiotherapy");
    expect(text).toContain("Wound checks, stitch or staple removal and any complication stay with your surgical team");
  });

  it("do not say we work with the NHS team (the clinical review ruled that out)", () => {
    for (const page of conditionPages) {
      const text = render(<SpecialtyLanding page={page} />).container.textContent ?? "";
      expect(text, page.path).not.toMatch(/work(s|ing)? (alongside|with) (your )?(NHS|neurology|stroke|surgical)|liaise|coordinate with your/i);
    }
  });

  it("every internal 'read more' link goes to a page that exists", async () => {
    const urls = (await sitemap()).map((entry) => entry.url);
    for (const page of conditionPages) {
      for (const link of page.related) {
        const exists =
          (link.href.startsWith("/services/") && services.some((s) => `/services/${s.slug}` === link.href)) ||
          (link.href.startsWith("/online-physiotherapy-for/") &&
            onlinePhysioPages.some((p) => `/online-physiotherapy-for/${p.slug}` === link.href)) ||
          urls.some((u) => u.endsWith(link.href));
        expect(exists, `${page.path} -> ${link.href}`).toBe(true);
      }
    }
  });

  it("the four older pages do not gain the new sections or a reviewed line", () => {
    for (const page of specialtyPages.filter((p) => !CONDITION_PATHS.includes(p.path))) {
      const { container } = render(<SpecialtyLanding page={page} />);
      expect(container.querySelector("[data-sources]"), page.path).toBeNull();
      expect(container.querySelector("[data-reviewed-line]"), page.path).toBeNull();
      expect(page.reviewedOn, page.path).toBeUndefined();
      expect(container.textContent, page.path).not.toMatch(/reviewed by/i);
      expect(container.textContent, page.path).not.toContain("Why have physiotherapy at home?");
    }
  });
});

describe("links between the hub pages and the condition pages", () => {
  it("every condition page is linked from a service page and from a video page", () => {
    for (const path of CONDITION_PATHS) {
      expect(services.some((s) => s.conditionPages?.some((l) => l.href === path)), `service -> ${path}`).toBe(true);
      expect(onlinePhysioPages.some((p) => p.glasgowPage?.href === path), `video page -> ${path}`).toBe(true);
    }
  });

  it("those links only ever point at real condition pages", () => {
    for (const s of services) for (const l of s.conditionPages ?? []) expect(CONDITION_PATHS).toContain(l.href);
    for (const p of onlinePhysioPages) if (p.glasgowPage) expect(CONDITION_PATHS).toContain(p.glasgowPage.href);
  });

  it("the neuro service page lists FND, Parkinson's and stroke; the post-surgical page lists post-operative", async () => {
    const neuro = render(await ServicePage({ params: Promise.resolve({ slug: "neurological-rehabilitation" }) }));
    const neuroLinks = [...neuro.container.querySelectorAll("#condition-pages ~ ul a, #condition-pages + ul a")].map((a) => a.getAttribute("href"));
    expect(neuroLinks).toEqual(CONDITION_PATHS.slice(0, 3));
    neuro.unmount();
    const post = render(await ServicePage({ params: Promise.resolve({ slug: "post-surgical-rehabilitation" }) }));
    const postLinks = [...post.container.querySelectorAll("#condition-pages ~ ul a, #condition-pages + ul a")].map((a) => a.getAttribute("href"));
    expect(postLinks).toEqual([CONDITION_PATHS[3]]);
    post.unmount();
    const other = render(await ServicePage({ params: Promise.resolve({ slug: "musculoskeletal-physiotherapy" }) }));
    expect(other.container.querySelector("#condition-pages")).toBeNull();
  });

  it("each video page links to its Glasgow page from the home-visit paragraph", async () => {
    for (const p of onlinePhysioPages.filter((x) => x.glasgowPage)) {
      const { container, unmount } = render(await OnlinePhysioPage({ params: Promise.resolve({ slug: p.slug }) }));
      expect(container.querySelector(`[data-home-visit] a[href="${p.glasgowPage!.href}"]`), p.slug).not.toBeNull();
      unmount();
    }
    const ms = render(await OnlinePhysioPage({ params: Promise.resolve({ slug: "multiple-sclerosis" }) }));
    for (const path of CONDITION_PATHS) expect(ms.container.querySelector(`a[href="${path}"]`), path).toBeNull();
  });
});
