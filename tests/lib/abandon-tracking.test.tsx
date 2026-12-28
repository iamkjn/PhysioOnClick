import { renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const track = vi.fn();
vi.mock("@/lib/growth-tracking", () => ({ trackGrowthEvent: (...a: unknown[]) => track(...a) }));

import { filledFieldNames, postcodeDistrict, useAbandonTracking } from "@/lib/abandon-tracking";

describe("abandon tracking", () => {
  beforeEach(() => track.mockClear());

  it("keeps only the first half of a postcode and names, not values, of filled fields", () => {
    expect(postcodeDistrict("g1 1ab")).toBe("G1");
    expect(postcodeDistrict("G1")).toBe("");
    expect(filledFieldNames({ name: "Ann", email: "", note: "  " })).toBe("name");
  });

  it("logs once on pagehide while active, not again for the same state", () => {
    renderHook(() => useAbandonTracking("visit_request_abandoned", true, () => ({ step: "date" })));
    window.dispatchEvent(new Event("pagehide"));
    window.dispatchEvent(new Event("pagehide"));
    expect(track).toHaveBeenCalledTimes(1);
    expect(track).toHaveBeenCalledWith("visit_request_abandoned", { step: "date" });
  });

  it("logs nothing when inactive (not started, or already sent)", () => {
    const { rerender, unmount } = renderHook(({ on }) => useAbandonTracking("booking_abandoned", on, () => ({ step: "x" })), {
      initialProps: { on: true },
    });
    rerender({ on: false });
    window.dispatchEvent(new Event("pagehide"));
    unmount();
    expect(track).not.toHaveBeenCalled();
  });

  it("logs when the form unmounts mid-way (in-app navigation)", () => {
    const { unmount } = renderHook(() => useAbandonTracking("booking_abandoned", true, () => ({ step: "service" })));
    unmount();
    expect(track).toHaveBeenCalledWith("booking_abandoned", { step: "service" });
  });
});
