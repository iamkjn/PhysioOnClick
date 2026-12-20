import { beforeEach, describe, expect, it, vi } from "vitest";

const verify = vi.hoisted(() => vi.fn());
vi.mock("@/lib/firebase-admin", () => ({
  getAdminAuth: () => ({ verifyIdToken: verify }),
  downloadObject: vi.fn().mockResolvedValue(null),
}));

import { POST } from "@/app/api/exercise-plan/my-plan-pdf/route";
import { exercises } from "@/lib/exercises";

const call = (body: unknown, token = "t") =>
  POST(
    new Request("http://x/api", {
      method: "POST",
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      body: JSON.stringify(body),
    }),
  );

beforeEach(() => verify.mockReset().mockResolvedValue({ uid: "u1", firebase: { sign_in_provider: "password" } }));

describe("POST /api/exercise-plan/my-plan-pdf", () => {
  it("refuses a visitor with no account", async () => {
    expect((await call({ slugs: [] }, "")).status).toBe(401);
    verify.mockResolvedValue({ uid: "g", firebase: { sign_in_provider: "anonymous" } });
    expect((await call({ slugs: [exercises[0].slug] })).status).toBe(401);
  });

  it("returns a PDF for a signed-in visitor", async () => {
    const res = await call({ slugs: [exercises[0].slug] });
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("application/pdf");
    expect((await res.arrayBuffer()).byteLength).toBeGreaterThan(1000);
  });

  it("404s when nothing matches", async () => {
    expect((await call({ slugs: ["nope"] })).status).toBe(404);
  });
});
