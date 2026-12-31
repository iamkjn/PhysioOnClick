import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ usePathname: () => "/" }));
vi.mock("@/components/reveal", () => ({
  Reveal: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

import { GoogleReviews } from "@/components/google-reviews";
import { SiteFooter } from "@/components/site-footer";
import { GOOGLE_PROFILE_URL, GOOGLE_REVIEW_URL, GOOGLE_REVIEWS_URL, SOCIAL_LINKS } from "@/lib/practice-contact";

describe("GoogleReviews links", () => {
  it("offers the reviews list and the review box, opening in a new tab", () => {
    render(<GoogleReviews limit={2} />);
    const all = screen.getByRole("link", { name: "Read all reviews on Google" });
    const leave = screen.getByRole("link", { name: "Leave a Google review" });
    expect(all).toHaveAttribute("href", GOOGLE_REVIEWS_URL);
    expect(leave).toHaveAttribute("href", GOOGLE_REVIEW_URL);
    for (const link of [all, leave]) {
      expect(link).toHaveAttribute("target", "_blank");
      expect(link.getAttribute("rel")).toContain("noopener");
    }
  });

  it("keeps the links line free of any offer or reward (Google bans incentivised reviews)", () => {
    render(<GoogleReviews limit={2} />);
    const line = screen.getByRole("link", { name: "Leave a Google review" }).closest("p")!;
    expect(line.textContent).not.toMatch(/discount|free|reward|gift|win|prize|£/i);
  });
});

describe("SiteFooter online links", () => {
  it("links every social profile, the Google profile and the review box", () => {
    render(<SiteFooter />);
    const nav = screen.getByRole("navigation", { name: "PhysioOnClick online" });
    for (const link of SOCIAL_LINKS) {
      const a = within(nav).getByRole("link", { name: link.name });
      expect(a).toHaveAttribute("href", link.href);
      expect(a).toHaveAttribute("target", "_blank");
      expect(a.getAttribute("rel")).toContain("me");
      expect(a.getAttribute("rel")).toContain("noopener");
    }
    expect(within(nav).getByRole("link", { name: "Google profile" })).toHaveAttribute("href", GOOGLE_PROFILE_URL);
    expect(within(nav).getByRole("link", { name: "Leave a Google review" })).toHaveAttribute("href", GOOGLE_REVIEW_URL);
  });
});
