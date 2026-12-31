import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/growth-tracking", () => ({
  trackGrowthEvent: vi.fn(),
  currentVisitSource: () => ({ channel: "", referrerHost: "" }),
}));
vi.mock("@/lib/analytics", () => ({ track: vi.fn() }));

import { VisitRequestForm } from "@/components/visit-request-form";

const next = () => fireEvent.click(screen.getByRole("button", { name: /continue/i }));
const type = (label: RegExp | string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });

async function sendFor(postcode: string, { keepHome = false } = {}) {
  type(/^postcode/i, postcode);
  // A postcode we don't visit is offered video first; this patient asks to keep the home-visit request.
  if (keepHome) fireEvent.click(screen.getByRole("button", { name: /still like to ask about a home visit/i }));
  next();
  type(/full name/i, "John Smith");
  type("Phone", "07518 953611");
  next();
  screen.getAllByRole("checkbox").forEach((box) => fireEvent.click(box));
  fireEvent.click(screen.getByRole("button", { name: /ask us to ring me/i }));
  await screen.findByRole("heading", { name: /thanks, john/i });
}

describe("request confirmation shows the price again", () => {
  beforeEach(() => {
    window.sessionStorage.clear();
    vi.stubGlobal("fetch", vi.fn(() => Promise.resolve({ ok: true, json: async () => ({ ok: true }) })));
  });
  afterEach(() => vi.unstubAllGlobals());

  it("repeats the postcode's home-visit prices", async () => {
    const { container } = render(<VisitRequestForm />);
    await sendFor("fk16 5aa");
    expect(container.textContent).toContain("First visit £110, follow-ups £100.");
  });

  it("offers to talk, with no price and no 'outside' wording, when a patient keeps the home-visit request elsewhere", async () => {
    const { container } = render(<VisitRequestForm />);
    await sendFor("eh6 4sy", { keepHome: true });
    expect(container.textContent).toMatch(/talk about the options for EH6/i);
    expect(container.textContent).not.toMatch(/outside|£/i);
  });
});
