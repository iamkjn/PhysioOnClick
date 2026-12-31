import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import AboutPage from "@/app/about/page";
import { PRACTICE_EMAIL, PRACTICE_PHONE } from "@/lib/practice-contact";

vi.mock("@/components/reveal", () => ({
  Reveal: ({ children }: { children: React.ReactNode }) => <>{children}</>
}));

describe("About page", () => {
  it("offers a call-back first, then booking, at the top of the page", () => {
    const { container } = render(<AboutPage />);
    const hero = container.querySelector<HTMLElement>(".about-page-hero")!;
    const links = within(hero).getAllByRole("link");

    expect(links.map((a) => [a.textContent, a.getAttribute("href")])).toEqual([
      ["Ask us to call you", "/request-visit"],
      ["Reserve your time", "/book"]
    ]);
  });

  it("names the physiotherapist, the HCPC registration and Glasgow in the one main heading", () => {
    render(<AboutPage />);
    const headings = screen.getAllByRole("heading", { level: 1 });
    expect(headings).toHaveLength(1);
    expect(headings[0]).toHaveTextContent("Shivaliba Zala, HCPC registered physiotherapist in Glasgow");
  });

  it("keeps the values sentence in the opening paragraph, now that it is not the heading", () => {
    const { container } = render(<AboutPage />);
    const hero = container.querySelector<HTMLElement>(".about-page-hero")!;
    expect(hero.textContent).toContain(
      "Clinical physiotherapy with calm communication, structured rehabilitation and evidence-based care."
    );
  });

  it("does not repeat those buttons lower in the profile card", () => {
    render(<AboutPage />);
    expect(screen.getAllByRole("link", { name: "Ask us to call you" })).toHaveLength(1);
    expect(screen.queryByRole("link", { name: "Explore Services" })).toBeNull();
  });

  it("says which languages appointments are in, in the profile and in the at-a-glance summary", () => {
    const { container } = render(<AboutPage />);
    const text = container.textContent ?? "";
    const mentions = text.split("Appointments in English, Hindi, Gujarati and Urdu").length - 1;
    expect(mentions).toBe(2);
    expect(within(container.querySelector<HTMLElement>(".about-overview-card")!).getByText(/Appointments in English, Hindi, Gujarati and Urdu/)).toBeInTheDocument();
  });

  it("keeps a space between the phone number and the word \"or\" in the contact sentence", () => {
    const { container } = render(<AboutPage />);
    const text = container.textContent ?? "";
    expect(text).toContain(`You can contact us on ${PRACTICE_PHONE} or ${PRACTICE_EMAIL}.`);
  });
});
