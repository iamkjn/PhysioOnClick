import { describe, it, expect } from "vitest";
import { render } from "@testing-library/react";
import GlasgowPage, { metadata } from "@/app/glasgow-physiotherapist/page";
import { formatPounds, homeVisitPricePence, sessionPricePence } from "@/lib/home-visit-pricing";

// A home visit has one whole price (lib/home-visit-pricing), never a fee on top.
const video = formatPounds(sessionPricePence("initial-assessment"));
const home = `starting from ${formatPounds(homeVisitPricePence("initial-assessment"))}`;
const homeFollowUp = `starting from ${formatPounds(homeVisitPricePence("follow-up"))}`;

describe("glasgow-physiotherapist metadata", () => {
  it("targets Glasgow home visits within length limits", () => {
    const title = String(metadata.title);
    const desc = String(metadata.description);
    expect(title.length).toBeLessThanOrEqual(65);
    expect(title.endsWith("| PhysioOnClick")).toBe(true);
    expect(title.toLowerCase()).toContain("glasgow");
    expect(title.toLowerCase()).toContain("home visits");
    expect(desc.length).toBeGreaterThanOrEqual(120);
    expect(desc.length).toBeLessThanOrEqual(160);
  });

  it("quotes the video and home-visit assessment prices separately", () => {
    const desc = String(metadata.description);
    expect(desc).not.toContain("£");
    expect(desc).not.toContain("£");
    expect(desc).not.toContain("£");
  });
});

describe("glasgow-physiotherapist home-visit pricing copy", () => {
  it("states the whole home-visit prices and the video price in the page and the visible FAQ", () => {
    const { container } = render(<GlasgowPage />);
    const text = container.textContent ?? "";
    expect(text).not.toMatch(/same prices|cost the same as video|confirm by email/i);
    expect(text).toContain(`The initial assessment is ${home} as a home visit or ${video} by video.`);
    expect(text).toContain(`A home visit is ${home} for the initial assessment and ${homeFollowUp} for a follow-up. Your price is confirmed before you book`);
    expect(text).not.toMatch(/all[- ]in(?![-\w])|nothing added|bundle/i);
    expect(text).toContain("The same booking flow for both, with your price shown before you book");
    expect(text).toContain("Home visit in Glasgow");
    expect(text).toContain("How much does a home visit cost?");
  });

  it("never mentions a travel fee or prices a home visit as video plus extra", () => {
    const { container } = render(<GlasgowPage />);
    const text = container.textContent ?? "";
    expect(text).not.toMatch(/travel fee/i);
    expect(text).not.toMatch(/video (appointment )?price plus/i);
    expect(String(metadata.description)).not.toMatch(/travel/i);
  });

  it("emits no FAQPage JSON-LD (global constraint: no FAQPage schema)", () => {
    const { container } = render(<GlasgowPage />);
    const scripts = [...container.querySelectorAll('script[type="application/ld+json"]')];
    expect(scripts.some((s) => JSON.parse(s.textContent ?? "{}")["@type"] === "FAQPage")).toBe(false);
  });
});

describe("glasgow-physiotherapist free first chat and languages", () => {
  it("lists the free chat (linked to the call-back form) and the languages beside the other facts", () => {
    const { container } = render(<GlasgowPage />);
    const panel = container.querySelector(".checklist-panel")!;
    const link = [...panel.querySelectorAll("a")].find((a) => /free 15-minute/.test(a.textContent ?? ""))!;
    expect(link.textContent?.trim()).toBe("A free 15-minute phone or video chat with Shivaliba before you book");
    expect(link.getAttribute("href")).toBe("/request-visit?about=Free%2015-minute%20first%20chat");
    expect(panel.textContent).toContain("Appointments in English, Hindi, Gujarati and Urdu");
  });

  it("answers both questions in the visible FAQ, with no price in the new answers", () => {
    const { container } = render(<GlasgowPage />);
    const faqs = [...container.querySelectorAll(".service-faqs details")];
    const chat = faqs.find((d) => d.querySelector("summary")?.textContent === "Can I talk to the physiotherapist before I book?")!;
    const languages = faqs.find((d) => d.querySelector("summary")?.textContent === "Which languages are appointments in?")!;
    expect(chat.textContent).toContain("free 15-minute phone or video chat with Shivaliba, an HCPC-registered physiotherapist, before you book");
    expect(languages.textContent).toContain("Appointments in English, Hindi, Gujarati and Urdu");
    expect(chat.textContent).not.toMatch(/£/);
    expect(languages.textContent).not.toMatch(/£/);
  });
});
