import { render, screen, within } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";

vi.mock("@/lib/firebase", () => ({ db: {} }));

const at = "2026-10-03T12:30:00.000Z";
const event = (name: string, params?: Record<string, unknown>) => ({ event: name, params, createdAtIso: at });
const events = [
  ...[1, 2, 3].map(() => event("visit_request_started", { step: "location" })),
  ...[1, 2].map(() => event("visit_request_step", { step: "contact" })),
  ...[1, 2].map(() => event("visit_request_contact_saved")),
  event("visit_request_step", { step: "consent" }),
  event("visit_request_sent"),
  // One visit on the older five-screen form, which had a "day and time" screen.
  event("visit_request_step", { step: "when" }),
].map((data, index) => ({ id: String(index + 1), ...data }));

vi.mock("firebase/firestore", () => ({
  collection: vi.fn(),
  limit: vi.fn(),
  orderBy: vi.fn(),
  query: vi.fn(),
  where: vi.fn(),
  onSnapshot: (_q: unknown, next: (snapshot: unknown) => void) => {
    next({ docs: events.map(({ id, ...data }) => ({ id, data: () => data })) });
    return () => {};
  },
}));

import { AdminGrowthDashboard } from "@/components/admin-growth-dashboard";

describe("AdminGrowthDashboard call-back form steps", () => {
  const card = () => screen.getByRole("heading", { name: "Call-back form steps" }).closest("section")!;
  const row = (label: string) => within(card()).getByText(label).closest(".admin-growth-funnel-row")!;

  it("counts the three screens of the new form, starting with the first screen done", () => {
    render(<AdminGrowthDashboard />);
    expect(row("First screen done")).toHaveTextContent("3");
    expect(row("Reached your contact")).toHaveTextContent("2");
    expect(row("Left a number (kept as unfinished)")).toHaveTextContent("2");
    expect(row("Reached consent")).toHaveTextContent("1");
    expect(row("Request sent")).toHaveTextContent("1");
  });

  it("shows an older screen only while visits that used it are in the range, and never calls location 'reached'", () => {
    render(<AdminGrowthDashboard />);
    expect(row("Reached day and time (older form)")).toHaveTextContent("1");
    expect(within(card()).queryByText(/Reached location/)).toBeNull();
    expect(within(card()).queryByText(/Reached how soon/)).toBeNull();
  });
});
