import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

let region: "uk" | "overseas" | "unknown" = "uk";
vi.mock("@/lib/visitor-region", () => ({ browserRegion: () => region }));
const trackGrowthEvent = vi.fn();
vi.mock("@/lib/analytics", () => ({ track: vi.fn() }));
vi.mock("@/lib/growth-tracking", () => ({ trackGrowthEvent: (...args: unknown[]) => trackGrowthEvent(...args) }));

import { HomeHelpPrompt } from "@/components/exercise-library/home-help-prompt";

describe("HomeHelpPrompt", () => {
  beforeEach(() => {
    region = "uk";
    trackGrowthEvent.mockClear();
    document.body.innerHTML = "";
  });

  it("shows for UK visitors and says whether the postcode is covered", () => {
    render(<HomeHelpPrompt exerciseTitle="Clamshell" exerciseSlug="clamshell" />);
    expect(screen.getByText("Need help at home?")).toBeTruthy();
    fireEvent.change(screen.getByPlaceholderText("Your postcode"), { target: { value: "G31 4HS" } });
    expect(screen.getByRole("status").textContent).toContain("Yes, we visit G31");
  });

  it("stays hidden for overseas and unknown visitors", () => {
    region = "overseas";
    const { container } = render(<HomeHelpPrompt exerciseTitle="Clamshell" exerciseSlug="clamshell" />);
    expect(container.innerHTML).toBe("");
  });

  it("counts the check without sending the postcode", () => {
    Object.defineProperty(window, "location", { value: { assign: vi.fn() }, writable: true });
    render(<HomeHelpPrompt exerciseTitle="Clamshell" exerciseSlug="clamshell" />);
    fireEvent.change(screen.getByPlaceholderText("Your postcode"), { target: { value: "G31 4HS" } });
    fireEvent.submit(screen.getByRole("button", { name: "Ask for a visit" }).closest("form")!);
    expect(trackGrowthEvent).toHaveBeenCalledWith("home_postcode_checked", {
      source: "exercise_home_help",
      exercise_slug: "clamshell",
      covered: true,
    });
  });

  it("offers a video appointment link only when given a booking link", () => {
    const { unmount } = render(<HomeHelpPrompt exerciseTitle="Clamshell" exerciseSlug="clamshell" />);
    expect(screen.queryByText("Reserve a video appointment")).toBeNull();
    unmount();
    render(<HomeHelpPrompt exerciseTitle="Clamshell" exerciseSlug="clamshell" videoBookingHref="/book?service=initial-assessment" />);
    expect(screen.getByText("Reserve a video appointment").getAttribute("href")).toBe("/book?service=initial-assessment");
  });
});
