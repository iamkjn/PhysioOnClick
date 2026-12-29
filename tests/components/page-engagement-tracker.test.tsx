import { render } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const trackGrowthEvent = vi.fn();
vi.mock("@/lib/growth-tracking", () => ({ trackGrowthEvent: (...a: unknown[]) => trackGrowthEvent(...a) }));

import { PageEngagementTracker } from "@/components/page-engagement-tracker";

describe("PageEngagementTracker", () => {
  beforeEach(() => {
    trackGrowthEvent.mockReset();
    vi.useFakeTimers();
  });

  it("sends one page_engagement event on leaving, marking a booking click", () => {
    document.body.innerHTML = `<a id="go" href="/book?service=initial-assessment">Book</a>`;
    const { unmount } = render(<PageEngagementTracker page="pricing" />);
    vi.advanceTimersByTime(4000);
    (document.getElementById("go") as HTMLElement).click();
    unmount();
    expect(trackGrowthEvent).toHaveBeenCalledTimes(1);
    expect(trackGrowthEvent).toHaveBeenCalledWith(
      "page_engagement",
      expect.objectContaining({ page: "pricing", seconds: 4, clicked: true }),
      expect.objectContaining({ path: expect.any(String) }),
    );
  });

  it("reports a visitor who left without a next step, and skips instant bounces", () => {
    const first = render(<PageEngagementTracker page="services" />);
    vi.advanceTimersByTime(7000);
    first.unmount();
    expect(trackGrowthEvent).toHaveBeenCalledWith(
      "page_engagement",
      expect.objectContaining({ page: "services", clicked: false, price_seen: false }),
      expect.objectContaining({ path: expect.any(String) }),
    );
    trackGrowthEvent.mockReset();
    render(<PageEngagementTracker page="services" />).unmount();
    expect(trackGrowthEvent).not.toHaveBeenCalled();
  });
});
