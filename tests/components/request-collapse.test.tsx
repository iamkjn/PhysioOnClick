import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { RequestCollapse } from "@/components/request-collapse";

describe("RequestCollapse", () => {
  it("starts closed, keeps the form mounted, and opens and closes on a tap", () => {
    render(
      <RequestCollapse label="Start a full request">
        <input aria-label="Postcode" defaultValue="" />
      </RequestCollapse>,
    );
    const toggle = screen.getByRole("button", { name: /start a full request/i });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    // Mounted even when closed, so typed answers are never lost.
    const field = screen.getByLabelText("Postcode") as HTMLInputElement;
    fireEvent.change(field, { target: { value: "G31 4HS" } });

    fireEvent.click(toggle);
    const open = screen.getByRole("button", { name: /hide the full request/i });
    expect(open).toHaveAttribute("aria-expanded", "true");
    expect((screen.getByLabelText("Postcode") as HTMLInputElement).value).toBe("G31 4HS");

    fireEvent.click(open);
    expect(screen.getByRole("button", { name: /start a full request/i })).toHaveAttribute("aria-expanded", "false");
  });
});
