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

  it("points a postcode we don't visit at a video appointment, counts it by district, and keeps no postcode", () => {
    const assign = vi.fn();
    Object.defineProperty(window, "location", { value: { assign }, writable: true });
    window.sessionStorage.clear();
    render(<HomeHelpPrompt exerciseTitle="Clamshell" exerciseSlug="clamshell" />);
    fireEvent.change(screen.getByPlaceholderText("Your postcode"), { target: { value: "KY5 0AA" } });
    expect(screen.getByRole("status").textContent).toContain("We don't visit KY5 at home, but a video appointment works anywhere in the UK.");
    expect(screen.queryByRole("button", { name: "Ask for a visit" })).toBeNull();
    fireEvent.submit(screen.getByRole("button", { name: "Request a video appointment" }).closest("form")!);
    expect(assign).toHaveBeenCalledTimes(1);
    const target = new URL(assign.mock.calls[0][0], "http://localhost");
    expect(target.pathname).toBe("/request-visit");
    expect(target.searchParams.get("visit")).toBe("video");
    expect(target.searchParams.get("about")).toBe("Clamshell (exercise)");
    expect(window.sessionStorage.getItem("poc-request-postcode")).toBeNull();
    expect(trackGrowthEvent).toHaveBeenCalledWith("visit_request_video_chosen", {
      source: "exercise_home_help",
      exercise_slug: "clamshell",
      postcode_district: "KY5",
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
