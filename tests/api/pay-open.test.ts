// @vitest-environment node
import crypto from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { memoryFirestore } from "../helpers/memory-firestore";

let mem = memoryFirestore();
const { createUser, getUserByEmail } = vi.hoisted(() => ({ createUser: vi.fn(), getUserByEmail: vi.fn() }));
vi.mock("@/lib/firebase-admin", () => ({
  getAdminDb: () => mem.db,
  getAdminAuth: () => ({ createUser, getUserByEmail }),
  FieldValue: { serverTimestamp: () => "TS" },
  uploadObject: vi.fn().mockResolvedValue({ ok: true }),
}));
vi.mock("@/lib/invoice-pdf", () => ({ generateInvoicePdf: vi.fn().mockResolvedValue(new Uint8Array([37])) }));

import { POST as PAY } from "@/app/api/pay/[token]/route";
import { POST as WEBHOOK } from "@/app/api/payments/webhook/route";
import { getPaymentRequest } from "@/lib/package-payment";

const TOKEN = "a".repeat(32);
const SECRET = "whsec_test";
const fetchMock = vi.fn();
const payer = { name: "jane doe", email: "Jane@Example.com", phone: "07700 900123", address: "1 High Street, G1 1AA" };
const ctx = { params: Promise.resolve({ token: TOKEN }) };
const post = (body?: unknown) => PAY(new Request("http://x", { method: "POST", body: JSON.stringify(body ?? {}) }), ctx);

beforeEach(() => {
  mem = memoryFirestore({
    "sessionPackages/pkg0000001": {
      ownerUid: "", patientId: "", patientName: "", email: "", openDetails: true, title: "Initial assessment",
      visitType: "home", totalSessions: 1, pricePence: 6000, listPricePence: 8000, manual: true,
      paymentStatus: "link-ready", paymentRequestId: TOKEN,
    },
    [`paymentRequests/${TOKEN}`]: { packageId: "pkg0000001", status: "open" },
  });
  vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_x");
  vi.stubEnv("STRIPE_WEBHOOK_SECRET", SECRET);
  vi.stubEnv("RESEND_API_KEY", "re_test");
  getUserByEmail.mockResolvedValue(null);
  createUser.mockResolvedValue({ uid: "newUid123" });
  fetchMock.mockImplementation(async () => new Response(JSON.stringify({ id: "cs_o", url: "https://checkout.stripe.com/c/cs_o" })));
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => {
  vi.clearAllMocks();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("open pay link", () => {
  it("asks for details and shows the discount", async () => {
    expect(await getPaymentRequest(TOKEN)).toMatchObject({ needsDetails: true, amountPence: 6000, listPricePence: 8000, status: "open" });
  });

  it("refuses to start checkout without details", async () => {
    expect((await post()).status).toBe(400);
    expect((await post({ ...payer, email: "nope" })).status).toBe(400);
    expect((await post({ ...payer, address: "" })).status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("charges £60 under the payer's own details", async () => {
    expect((await post(payer)).status).toBe(200);
    const form = new URLSearchParams(fetchMock.mock.calls[0][1].body as string);
    expect(form.get("line_items[0][price_data][unit_amount]")).toBe("6000");
    expect(form.get("metadata[email]")).toBe("jane@example.com");
    expect(form.get("metadata[phone]")).toBe("07700 900123");
  });

  it("creates the portal account once paid and emails the discount", async () => {
    const body = JSON.stringify({
      id: "evt_o",
      type: "checkout.session.completed",
      data: { object: { id: "cs_o", amount_total: 6000, currency: "gbp", metadata: { kind: "package-payment", paymentRequestId: TOKEN, packageId: "pkg0000001", name: "Jane Doe", email: "jane@example.com", phone: "07700 900123", address: "1 High Street, G1 1AA" } } },
    });
    const ts = Math.floor(Date.now() / 1000);
    const v1 = crypto.createHmac("sha256", SECRET).update(`${ts}.${body}`).digest("hex");
    const res = await WEBHOOK(new Request("http://x", { method: "POST", headers: { "stripe-signature": `t=${ts},v1=${v1}` }, body }));
    expect(res.status).toBe(200);
    expect(mem.get("patients/newUid123")).toMatchObject({ email: "jane@example.com", displayName: "Jane Doe", createdByAdmin: true });
    expect(mem.get("sessionPackages/pkg0000001")).toMatchObject({ ownerUid: "newUid123", patientName: "Jane Doe", paymentStatus: "paid" });
    expect(mem.get("payments/evt_o")).toMatchObject({ amountPence: 6000, listPricePence: 8000 });
    const mail = JSON.parse(fetchMock.mock.calls.find(([u]) => String(u).includes("resend"))![1].body as string);
    expect(mail.text).toContain("Discount: -£20.00");
  });
});
