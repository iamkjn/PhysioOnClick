import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { HomeVisitPriceTable } from "@/components/home-visit-price-table";
import { HOME_VISIT_BAND_PLACES, HOME_VISIT_BANDS } from "@/lib/home-visit-pricing";

describe("HomeVisitPriceTable", () => {
  it("has one row per price band with the real prices", () => {
    expect(HOME_VISIT_BAND_PLACES).toHaveLength(HOME_VISIT_BANDS.length);
    render(<HomeVisitPriceTable />);
    expect(screen.getAllByRole("row")).toHaveLength(HOME_VISIT_BANDS.length + 1);
    for (const price of ["£80", "£70", "£95", "£85", "£110", "£100", "£120"]) {
      expect(screen.getAllByText(price).length).toBeGreaterThan(0);
    }
  });
});
