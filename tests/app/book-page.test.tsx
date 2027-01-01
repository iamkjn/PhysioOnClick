import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("next/image", () => ({ default: (props: { alt: string }) => <img alt={props.alt} /> }));
vi.mock("@/lib/growth-tracking", () => ({ trackGrowthEvent: vi.fn(), currentVisitSource: () => ({ channel: "direct" }) }));
vi.mock("@/lib/analytics", () => ({ track: vi.fn() }));

import BookPage, { metadata } from "@/app/book/page";

const before = (a: Node, b: Node) => Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);

describe("/book", () => {
  afterEach(() => {
    window.sessionStorage.clear();
    window.history.replaceState(null, "", "/");
  });

  it("keeps its Google title, description and canonical", () => {
    expect(metadata.title).toBe("Book an Appointment | PhysioOnClick");
    expect(metadata.alternates?.canonical).toBe("/book");
    expect(String(metadata.description)).toMatch(/Request a physiotherapy home visit in Glasgow/);
  });

  it("shows the same page as /request-visit: physio card, call-back form first, full request on a tap", () => {
    render(<BookPage />);
    const photo = screen.getByAltText(/HCPC-registered physiotherapist/);
    const quick = screen.getByRole("form", { name: "Quick query" });
    const fullToggle = screen.getByRole("button", { name: "Start a full request" });
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Request an appointment");
    expect(before(photo, quick)).toBe(true);
    expect(before(quick, fullToggle)).toBe(true);
  });
});
