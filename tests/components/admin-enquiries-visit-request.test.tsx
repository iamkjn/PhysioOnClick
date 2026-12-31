import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/firebase", () => ({ db: {} }));
vi.mock("@/components/toast-provider", () => ({ useToast: () => ({ show: vi.fn() }) }));

const docs = [
  {
    id: "r1",
    data: {
      name: "John Smith",
      email: "",
      phone: "07518 953611",
      postcode: "G72 8FE",
      covered: true,
      visitTimes: ["weekday-evening"],
      service: "Home visit: call back request",
      message: "Struggling to walk far",
      kind: "visit-request",
      channel: "fb-cambuslang",
      status: "new",
    },
  },
  {
    id: "u1",
    data: { name: "Mary Jones", email: "", phone: "07700 900123", service: "Unfinished request", message: "Started a home visit request (Falls / mobility) and did not finish it.", kind: "visit-request-partial", status: "unfinished" },
  },
  { id: "u2", data: { name: "Done Already", phone: "07700 900999", message: "x", kind: "visit-request-partial", status: "completed" } },
  { id: "r2", data: { name: "No Condition", phone: "07700 900456", service: "Home visit: booking request", message: "", kind: "visit-request", concern: "", postcode: "G72 8FE", covered: true, status: "new" } },
  { id: "r3", data: { name: "Has Condition", phone: "07700 900457", service: "Home visit: booking request", message: "", kind: "visit-request", concern: "falls", postcode: "G72 8FE", covered: true, status: "new" } },
  { id: "q1", data: { name: "Quick Query", phone: "07700 900458", email: "q@example.com", service: "Quick query", message: "", kind: "visit-request", concern: "", status: "new" } },
  { id: "c1", data: { name: "Ann", email: "ann@example.com", phone: "", service: "General", message: "A question about prices please", status: "new" } },
];

vi.mock("firebase/firestore", () => ({
  collection: (_db: unknown, name: string) => name,
  doc: vi.fn(),
  limit: vi.fn(),
  orderBy: vi.fn(),
  query: (c: unknown) => c,
  updateDoc: vi.fn(),
  onSnapshot: (q: unknown, next: (snapshot: unknown) => void) => {
    // The spam box subscribes to its own collection; these tests have nothing held.
    const rows = q === "heldEnquiries" ? [] : docs;
    next({ docs: rows.map((d) => ({ id: d.id, data: () => d.data })) });
    return () => {};
  },
}));

import { AdminEnquiriesTable, addPatientHref } from "@/components/admin-enquiries-table";

describe("AdminEnquiriesTable call-back requests", () => {
  it("shows a tap-to-call number, the postcode, the times and an Add as patient shortcut", () => {
    render(<AdminEnquiriesTable />);
    const row = screen.getByText("John Smith").closest("tr")!;
    expect(within(row).getByRole("link", { name: "07518 953611" })).toHaveAttribute("href", "tel:+447518953611");
    expect(within(row).getByText(/G72 8FE \(in area\) · Suits: Weekday evening/)).toBeInTheDocument();
    expect(within(row).getByText(/From Facebook · Cambuslang/)).toBeInTheDocument();
    expect(within(row).getByRole("link", { name: "Add as patient" })).toHaveAttribute(
      "href",
      addPatientHref({ name: "John Smith", phone: "07518 953611" }),
    );
  });

  it("leaves contact-form messages as they were, with no Add as patient button", () => {
    render(<AdminEnquiriesTable />);
    const row = screen.getByText("Ann").closest("tr")!;
    expect(within(row).getByText("ann@example.com")).toBeInTheDocument();
    expect(within(row).queryByRole("link", { name: "Add as patient" })).toBeNull();
  });

  it("builds the pre-filled Add patient link", () => {
    expect(addPatientHref({ name: "John Smith", phone: "07518 953611" })).toBe(
      "/admin/patients?add=1&name=John+Smith&phone=07518+953611",
    );
  });

  it("flags an unfinished request with Ring and a ready WhatsApp message, and hides ones since finished", () => {
    render(<AdminEnquiriesTable />);
    const row = screen.getByText("Mary Jones").closest("tr")!;
    expect(within(row).getByRole("link", { name: "Ring" })).toHaveAttribute("href", "tel:+447700900123");
    const wa = within(row).getByRole("link", { name: /help finish/i }).getAttribute("href")!;
    expect(wa).toContain("https://wa.me/447700900123?text=");
    expect(decodeURIComponent(wa)).toContain("Hi Mary");
    expect(screen.getByText(/1 unfinished: ring them/i)).toBeInTheDocument();
    expect(screen.queryByText("Done Already")).toBeNull();
  });

  it("says when a request skipped the condition, and names it when one was given", () => {
    render(<AdminEnquiriesTable />);
    const skipped = screen.getByText("No Condition").closest("tr")!;
    expect(within(skipped).getByText(/G72 8FE \(in area\) · Condition not provided/)).toBeInTheDocument();
    const named = screen.getByText("Has Condition").closest("tr")!;
    expect(within(named).getByText(/G72 8FE \(in area\) · Falls \/ mobility/)).toBeInTheDocument();
    expect(within(named).queryByText(/Condition not provided/)).toBeNull();
  });

  it("adds nothing about a condition to a quick query, or to an older request that never asked", () => {
    render(<AdminEnquiriesTable />);
    expect(within(screen.getByText("Quick Query").closest("tr")!).queryByText(/Condition not provided/)).toBeNull();
    expect(within(screen.getByText("John Smith").closest("tr")!).queryByText(/Condition not provided/)).toBeNull();
  });
});
