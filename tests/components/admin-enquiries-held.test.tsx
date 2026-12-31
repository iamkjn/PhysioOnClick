import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({
  toast: vi.fn(),
  deleteDoc: vi.fn(),
  getDoc: vi.fn(),
  ops: [] as Array<{ op: "set" | "delete"; ref: string; data?: Record<string, unknown> }>,
  commit: vi.fn(),
}));

vi.mock("@/lib/firebase", () => ({ db: {} }));
vi.mock("@/components/toast-provider", () => ({ useToast: () => ({ show: h.toast }) }));

const mainDocs = [
  { id: "e1", data: { name: "Ann Reid", email: "ann@example.com", phone: "07700 900123", service: "Initial Assessment", message: "My knee hurts when I walk", status: "new" } },
  { id: "u1", data: { name: "Mary Jones", phone: "07700 900124", service: "Unfinished request", message: "Started a request", kind: "visit-request-partial", status: "unfinished" } },
];
const heldDocs = [
  {
    id: "h1",
    data: {
      name: "Alex Example",
      email: "mail@examplestudio.eu",
      phone: "0761234567",
      service: "Initial Assessment",
      message: "I build websites and automations. Free preview. Reply STOP to opt out.",
      status: "held",
      spamHeld: true,
      heldBy: "auto",
      spamScore: 14,
      spamReasons: ["link in the message", "'unsubscribe' / 'reply STOP' wording"],
      createdAt: "__ORIGINAL_TS__",
    },
  },
];

vi.mock("firebase/firestore", () => ({
  collection: (_db: unknown, name: string) => name,
  doc: (_db: unknown, col: string, id: string) => `${col}/${id}`,
  limit: vi.fn(),
  orderBy: vi.fn(),
  query: (c: unknown) => c,
  serverTimestamp: () => "__SERVER_TS__",
  updateDoc: vi.fn(),
  deleteDoc: (...a: unknown[]) => h.deleteDoc(...a),
  getDoc: (...a: unknown[]) => h.getDoc(...a),
  writeBatch: () => ({
    set: (ref: string, data: Record<string, unknown>) => h.ops.push({ op: "set", ref, data }),
    delete: (ref: string) => h.ops.push({ op: "delete", ref }),
    commit: () => h.commit(),
  }),
  onSnapshot: (q: unknown, next: (snapshot: unknown) => void) => {
    const rows = q === "heldEnquiries" ? heldDocs : mainDocs;
    next({ docs: rows.map((d) => ({ id: d.id, data: () => d.data })) });
    return () => {};
  },
}));

import { AdminEnquiriesTable } from "@/components/admin-enquiries-table";

describe("AdminEnquiriesTable spam box", () => {
  beforeEach(() => {
    h.ops.length = 0;
    h.toast.mockReset();
    h.deleteDoc.mockReset().mockResolvedValue(undefined);
    h.commit.mockReset().mockResolvedValue(undefined);
    h.getDoc.mockReset().mockResolvedValue({ exists: () => true, data: () => mainDocs[0].data });
  });

  it("keeps held messages out of the main list and shows them in their own box with the reasons", () => {
    render(<AdminEnquiriesTable />);

    expect(screen.getAllByText("Alex Example")).toHaveLength(1);
    const box = screen.getByText(/Held as likely spam \(1\)/).closest("details")!;
    expect(within(box).getByText("Alex Example")).toBeInTheDocument();
    expect(within(box).getByText(/Why held: link in the message; 'unsubscribe'/)).toBeInTheDocument();
    expect(screen.getByText("1 held as spam")).toBeInTheDocument();
    // main list count only counts real enquiries
    expect(screen.getByText("2 enquiries")).toBeInTheDocument();
  });

  it("Not spam puts it back in the list, unblocks the sender and drops the spam fields", async () => {
    render(<AdminEnquiriesTable />);

    fireEvent.click(screen.getByRole("button", { name: /not spam: alex example/i }));

    await waitFor(() => expect(h.commit).toHaveBeenCalledOnce());
    const restored = h.ops.find((o) => o.op === "set" && o.ref === "enquiries/h1")!;
    expect(restored.data).toMatchObject({ name: "Alex Example", status: "new", possibleSpam: false, createdAt: "__ORIGINAL_TS__" });
    expect(restored.data).not.toHaveProperty("spamHeld");
    expect(restored.data).not.toHaveProperty("spamScore");
    expect(restored.data).not.toHaveProperty("spamReasons");
    expect(h.ops).toContainEqual({ op: "delete", ref: "heldEnquiries/h1" });
    expect(h.ops).toContainEqual({ op: "delete", ref: "blockedSenders/email:mail@examplestudio.eu" });
    expect(h.ops).toContainEqual({ op: "delete", ref: "blockedSenders/phone:0761234567" });
  });

  it("Mark as spam moves a message to the spam box and blocks its email and phone", async () => {
    render(<AdminEnquiriesTable />);

    const row = screen.getByText("Ann Reid").closest("tr")!;
    fireEvent.click(within(row).getByRole("button", { name: /mark ann reid as spam/i }));

    await waitFor(() => expect(h.commit).toHaveBeenCalledOnce());
    const moved = h.ops.find((o) => o.op === "set" && o.ref === "heldEnquiries/e1")!;
    expect(moved.data).toMatchObject({ name: "Ann Reid", status: "held", spamHeld: true, heldBy: "owner" });
    expect(h.ops).toContainEqual({ op: "delete", ref: "enquiries/e1" });
    expect(h.ops.find((o) => o.ref === "blockedSenders/email:ann@example.com")?.data).toMatchObject({
      kind: "email",
      value: "ann@example.com",
    });
    expect(h.ops.find((o) => o.ref === "blockedSenders/phone:07700900123")?.data).toMatchObject({ kind: "phone" });
    expect(h.toast).toHaveBeenCalledWith(expect.stringMatching(/spam box/i), "success");
  });

  it("offers no spam button on an unfinished-request nudge", () => {
    render(<AdminEnquiriesTable />);
    const row = screen.getByText("Mary Jones").closest("tr")!;
    expect(within(row).queryByRole("button", { name: /as spam/i })).toBeNull();
  });

  it("deleting a held message needs a second click", async () => {
    render(<AdminEnquiriesTable />);

    fireEvent.click(screen.getByRole("button", { name: /delete alex example/i }));
    expect(h.deleteDoc).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: /delete alex example/i }));
    await waitFor(() => expect(h.deleteDoc).toHaveBeenCalledOnce());
    expect(h.deleteDoc).toHaveBeenCalledWith("heldEnquiries/h1");
  });

  it("tells the owner when moving fails, and keeps the message where it was", async () => {
    h.commit.mockRejectedValue(new Error("denied"));
    render(<AdminEnquiriesTable />);

    fireEvent.click(screen.getByRole("button", { name: /not spam: alex example/i }));

    await waitFor(() => expect(h.toast).toHaveBeenCalledWith(expect.stringMatching(/couldn't move it back/i), "error"));
  });
});
