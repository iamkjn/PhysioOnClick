// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { memoryFirestore } from "../helpers/memory-firestore";

let mem = memoryFirestore();
const verifyIdToken = vi.fn();
vi.mock("@/lib/firebase-admin", () => ({
  getAdminDb: () => mem.db,
  getAdminAuth: () => ({ verifyIdToken }),
  FieldValue: { serverTimestamp: () => "TS" },
}));
vi.stubEnv("ADMIN_EMAIL", "admin@physioonclick.co.uk");
vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://physioonclick.co.uk");
vi.stubEnv("RESEND_API_KEY", "re_test");

import { POST } from "@/app/api/admin/packages/route";
import { PATCH } from "@/app/api/admin/packages/[id]/route";
import { POST as PAYMENT } from "@/app/api/admin/packages/[id]/payment/route";

const UID = "patientUid123";
const DEP = "dependentId123";
const fetchMock = vi.fn(async () => new Response("{}", { status: 200 }));
const req = (body: unknown, method = "POST") =>
  new Request("http://localhost/x", {
    method,
    headers: { Authorization: "Bearer good", "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
const ctx = (id: string) => ({ params: Promise.resolve({ id }) });

const CHARGE = {
  uid: UID, personId: DEP, title: "Initial assessment", visitType: "home", totalSessions: 1,
  startDate: "2026-11-29", endDate: "2026-11-29", pricePence: 8000, chargeOnly: true,
};

async function createCharge() {
  const res = await POST(req(CHARGE));
  expect(res.status).toBe(201);
  return ((await res.json()) as { id: string }).id;
}

beforeEach(() => {
  mem = memoryFirestore({
    [`patients/${UID}`]: { displayName: "Atiya Abedin", email: "holder@example.com" },
    [`dependents/${DEP}`]: { ownerId: UID, name: "Saera Abedin" },
  });
  verifyIdToken.mockResolvedValue({ uid: "admin", email: "admin@physioonclick.co.uk" });
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => {
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});

describe("charge-only payment", () => {
  it("adds no visits to count or record", async () => {
    const id = await createCharge();
    expect(mem.get(`sessionPackages/${id}`)).toMatchObject({
      chargeOnly: true, manual: true, totalSessions: 1, usedSessions: 0, remainingSessions: 0,
      status: "complete", paymentStatus: "unpaid", pricePence: 8000, patientName: "Saera Abedin",
    });
  });

  it("stays with no visits to record after an edit", async () => {
    const id = await createCharge();
    await PATCH(req({ totalSessions: 1, title: "Visit" }, "PATCH"), ctx(id));
    expect(mem.get(`sessionPackages/${id}`)).toMatchObject({ remainingSessions: 0, status: "complete" });
  });

  it("greets the account holder when the patient is their family member", async () => {
    const id = await createCharge();
    await PAYMENT(req({ action: "create-link" }), ctx(id));
    await PAYMENT(req({ action: "send-link" }), ctx(id));
    const body = JSON.parse((fetchMock.mock.calls[0] as unknown as [string, RequestInit])[1].body as string);
    expect(body.to).toEqual(["holder@example.com"]);
    expect(body.text).toContain("Hello Atiya,");
    expect(body.text).toContain("for Saera Abedin");
  });
});
