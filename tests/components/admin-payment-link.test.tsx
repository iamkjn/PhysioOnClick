import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

vi.mock("@/lib/firebase", () => ({ auth: { currentUser: { getIdToken: async () => "t" } } }));
const show = vi.fn();
vi.mock("@/components/toast-provider", () => ({ useToast: () => ({ show }) }));

import { AdminPaymentLink } from "@/components/admin-payment-link";

const URL_ = "https://physioonclick.co.uk/pay/abc";
const pkg = (over: Record<string, unknown> = {}) => ({
  id: "pkg1", title: "Initial assessment", pricePence: 8000, paymentStatus: "unpaid", paymentUrl: "", ...over,
});
let packages: Record<string, unknown>[] = [];
const calls: { path: string; body: Record<string, unknown> }[] = [];

beforeEach(() => {
  calls.length = 0;
  packages = [];
  vi.stubGlobal("fetch", vi.fn(async (path: string, init?: RequestInit) => {
    const body = init?.body ? JSON.parse(init.body as string) : {};
    if (init?.method === "POST") calls.push({ path, body });
    if (path.endsWith("/payment")) {
      packages = packages.map((p) => ({ ...p, paymentUrl: URL_, paymentStatus: "link-ready" }));
      return Response.json({ url: URL_ });
    }
    if (init?.method === "POST") {
      packages = [pkg({ id: "new1", title: body.title, pricePence: body.pricePence })];
      return Response.json({ id: "new1" }, { status: 201 });
    }
    return Response.json({ packages });
  }));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const open = async () => {
  render(<AdminPaymentLink patientUid="u1" personId="d1" patientName="Saera Abedin" holderName="Atiya Abedin" holderPhone="07557 684395" />);
  fireEvent.click(screen.getByRole("button", { name: "Payment link" }));
};

describe("AdminPaymentLink", () => {
  it("creates a charge and a link, then offers WhatsApp, copy and email", async () => {
    await open();
    fireEvent.change(await screen.findByLabelText("Amount (£)"), { target: { value: "80" } });
    fireEvent.click(screen.getByRole("button", { name: "Create link" }));
    const wa = await screen.findByRole("link", { name: /WhatsApp/ });
    expect(wa.getAttribute("href")).toContain("https://wa.me/447557684395?text=");
    expect(decodeURIComponent(wa.getAttribute("href")!)).toContain(URL_);
    expect(screen.getByRole("button", { name: /Copy link/ })).toBeTruthy();
    expect(screen.getByRole("button", { name: /Email/ })).toBeTruthy();
    expect(calls[0]).toMatchObject({ path: "/api/admin/packages", body: { uid: "u1", personId: "d1", chargeOnly: true, pricePence: 8000, totalSessions: 1 } });
    expect(calls[1]).toMatchObject({ path: "/api/admin/packages/new1/payment", body: { action: "create-link" } });
  });

  it("offers what is already unpaid instead of charging twice", async () => {
    packages = [pkg()];
    await open();
    fireEvent.click(await screen.findByRole("button", { name: "Get link" }));
    await screen.findByRole("link", { name: /WhatsApp/ });
    expect(screen.queryByLabelText("Amount (£)")).toBeNull();
    expect(calls).toHaveLength(1);
    expect(calls[0].path).toBe("/api/admin/packages/pkg1/payment");
  });

  it("refuses an empty amount", async () => {
    await open();
    fireEvent.click(await screen.findByRole("button", { name: "Create link" }));
    await waitFor(() => expect(screen.getByRole("alert").textContent).toContain("amount"));
    expect(calls).toHaveLength(0);
  });
});
