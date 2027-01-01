import { render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("next/image", () => ({ default: (props: { alt: string }) => <img alt={props.alt} /> }));
vi.mock("@/lib/growth-tracking", () => ({ trackGrowthEvent: vi.fn(), currentVisitSource: () => ({ channel: "direct" }) }));
vi.mock("@/lib/analytics", () => ({ track: vi.fn() }));

import RequestVisitPage, { metadata } from "@/app/request-visit/page";

const before = (a: Node, b: Node) => Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);

describe("/request-visit", () => {
  afterEach(() => {
    window.sessionStorage.clear();
    window.history.replaceState(null, "", "/");
  });

  it("shows who, price and WhatsApp, then the call-back form, then the full form", () => {
    const { container } = render(<RequestVisitPage />);
    const photo = screen.getByAltText(/HCPC-registered physiotherapist/);
    const price = container.querySelector(".request-intro [data-nosnippet]")!;
    const whatsapp = screen.getByRole("link", { name: /message us on whatsapp/i });
    const quick = screen.getByRole("form", { name: "Quick query" });
    const full = screen.getByRole("button", { name: "Continue" });

    expect(price.textContent).toBe("starting from £80");
    expect(before(photo, whatsapp)).toBe(true);
    expect(before(price, whatsapp)).toBe(true);
    expect(before(whatsapp, quick)).toBe(true);
    expect(before(quick, full)).toBe(true);
    expect(screen.getAllByAltText(/HCPC-registered physiotherapist/)).toHaveLength(1);
    expect(screen.getAllByRole("link", { name: /message us on whatsapp/i })).toHaveLength(1);
  });

  it("marks email as optional on the call-back form", () => {
    render(<RequestVisitPage />);
    expect(screen.getByRole("form", { name: "Quick query" }).textContent).toMatch(/Email address \(optional\)/);
  });

  it("carries the topic from ?about= into the call-back form", async () => {
    window.history.replaceState(null, "", "/request-visit?about=Knee%20pain");
    const { container } = render(<RequestVisitPage />);
    await waitFor(() =>
      expect((container.querySelector("#quick-note") as HTMLTextAreaElement).value).toBe("About: Knee pain\n"),
    );
  });

  it("says plainly, before the forms, that the first chat is free and which languages are offered", () => {
    const { container } = render(<RequestVisitPage />);
    const line = container.querySelector(".request-intro .visit-request-free-chat")!;
    expect(line.textContent).toBe(
      "Free 15-minute phone or video chat before you book. Appointments in English, Hindi, Gujarati and Urdu.",
    );
    expect(before(line, screen.getByRole("form", { name: "Quick query" }))).toBe(true);
    expect(line.textContent).not.toMatch(/£/);
  });

  it("offers the free chat as a box on the call-back form, not a new booking flow", () => {
    render(<RequestVisitPage />);
    const quick = screen.getByRole("form", { name: "Quick query" });
    const box = screen.getByRole("checkbox", { name: /Start with the free 15-minute chat/ });
    expect(quick.contains(box)).toBe(true);
    expect(quick.textContent).toContain(
      "A free 15-minute phone or video chat with Shivaliba, an HCPC-registered physiotherapist, before you book.",
    );
    expect(screen.getByRole("button", { name: "Ring me back" })).toBeInTheDocument();
  });
});

describe("/request-visit search settings", () => {
  it("points Google at /book as the main copy and stays out of search results", () => {
    expect(metadata.alternates?.canonical).toBe("/book");
    expect(metadata.robots).toEqual({ index: false, follow: true });
  });
});
