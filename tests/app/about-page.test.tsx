import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import AboutPage from "@/app/about/page";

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

  it("does not repeat those buttons lower in the profile card", () => {
    render(<AboutPage />);
    expect(screen.getAllByRole("link", { name: "Ask us to call you" })).toHaveLength(1);
    expect(screen.queryByRole("link", { name: "Explore Services" })).toBeNull();
  });
});
