import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const trackGrowthEvent = vi.fn();
vi.mock("@/lib/growth-tracking", () => ({ trackGrowthEvent: (...args: unknown[]) => trackGrowthEvent(...args) }));

import { HomePostcodeCheck } from "@/components/home-postcode-check";

const assign = vi.fn();
const type = (value: string) => fireEvent.change(screen.getByLabelText("Your postcode"), { target: { value } });
const submit = () => fireEvent.submit(screen.getByLabelText("Your postcode").closest("form")!);

describe("HomePostcodeCheck", () => {
  beforeEach(() => {
    trackGrowthEvent.mockClear();
    assign.mockClear();
    window.sessionStorage.clear();
    Object.defineProperty(window, "location", { value: { assign }, writable: true });
  });

  it("shows whatever it is given underneath, so the home page can list the towns there", () => {
    render(
      <HomePostcodeCheck>
        <p>Towns we visit</p>
      </HomePostcodeCheck>,
    );
    const extra = screen.getByText("Towns we visit");
    expect(extra.closest(".home-postcode-check")).not.toBeNull();
    // It comes after the call-back line, not in the middle of the check.
    const callBack = screen.getByText(/Rather talk\?/);
    expect(callBack.compareDocumentPosition(extra) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("says yes and gives the price for a postcode we visit, and goes to the home-visit request", () => {
    render(<HomePostcodeCheck />);
    type("G31 4HS");
    expect(screen.getByRole("status").textContent).toContain("Yes, we visit G31.");
    expect(screen.getByRole("button", { name: "Reserve your visit" })).toBeInTheDocument();
    submit();
    expect(assign).toHaveBeenCalledWith("/book?visit=home");
    expect(window.sessionStorage.getItem("poc-request-postcode")).toBe("G31 4HS");
    expect(trackGrowthEvent).toHaveBeenCalledWith("home_postcode_checked", { source: "home_page", covered: true });
    expect(trackGrowthEvent).not.toHaveBeenCalledWith("visit_request_video_chosen", expect.anything());
  });

  it("points a postcode we don't visit at a video appointment, from the first half of the postcode", () => {
    render(<HomePostcodeCheck />);
    type("KY5 ");
    expect(screen.getByRole("status").textContent).toMatch(/We don't visit KY5 at home, but a video appointment works anywhere in the UK\. First appointment £[\d.]+\./);
    expect(screen.getByRole("button", { name: "Request a video appointment" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Reserve your visit" })).toBeNull();
  });

  it("sends that patient to the video request, counts it by district, and keeps no postcode", () => {
    render(<HomePostcodeCheck />);
    type("KY5 0AA");
    submit();
    expect(assign).toHaveBeenCalledWith("/book?visit=video");
    expect(window.sessionStorage.getItem("poc-request-postcode")).toBeNull();
    expect(trackGrowthEvent).toHaveBeenCalledWith("home_postcode_checked", { source: "home_page", covered: false });
    expect(trackGrowthEvent).toHaveBeenCalledWith("visit_request_video_chosen", { source: "home_page", postcode_district: "KY5" });
  });

  it("asks for a postcode first, and leaves the button alone until there is a district", () => {
    render(<HomePostcodeCheck />);
    expect(screen.getByRole("status").textContent).toContain("Type your postcode");
    expect(screen.getByRole("button", { name: "Reserve your visit" })).toBeInTheDocument();
  });
});
