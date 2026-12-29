import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const trackGrowthEvent = vi.fn();
vi.mock("@/lib/growth-tracking", () => ({
  trackGrowthEvent: (...a: unknown[]) => trackGrowthEvent(...a),
  currentVisitSource: () => ({ channel: "fb-east-kilbride", referrerHost: "" }),
}));
vi.mock("@/lib/analytics", () => ({ track: vi.fn() }));

import { VisitRequestForm } from "@/components/visit-request-form";

let reply: () => Promise<unknown>;
const fetchMock = vi.fn((_url: string, _init?: RequestInit) => reply());

const next = () => fireEvent.click(screen.getByRole("button", { name: /continue/i }));
const type = (label: RegExp | string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const pick = (name: RegExp) => fireEvent.click(screen.getByRole("radio", { name }));

const contact = () => {
  type(/full name/i, "John Smith");
  type("Phone", "07518 953611");
  next();
};
const finalBody = () =>
  JSON.parse(fetchMock.mock.calls.find((c) => c[0] === "/api/visit-request")![1]!.body as string);

function toDetails() {
  next();
  contact();
  type(/^postcode/i, "g72 8fe");
  type(/town/i, "Cambuslang");
  next();
  pick(/this week/i);
  next();
  type(/preferred date/i, "2099-01-05");
  pick(/evening/i);
  next();
}
function fillDetails() {
  pick(/^male/i);
  type(/date of birth/i, "1950-04-02");
  type("Email", "john@example.com");
  next();
}
const agree = () => screen.getAllByRole("checkbox").forEach((box) => fireEvent.click(box));
const send = () => fireEvent.click(screen.getByRole("button", { name: /ask us to ring me/i }));

describe("VisitRequestForm", () => {
  beforeEach(() => {
    trackGrowthEvent.mockReset();
    fetchMock.mockClear();
    window.sessionStorage.clear();
    reply = () => Promise.resolve({ ok: true, json: async () => ({ ok: true }) });
    vi.stubGlobal("fetch", fetchMock);
  });
  afterEach(() => vi.unstubAllGlobals());

  it("sends every answer after consent, with nothing to pay first", async () => {
    render(<VisitRequestForm />);
    pick(/falls/i);
    toDetails();
    fillDetails();
    agree();
    send();
    expect(await screen.findByRole("heading", { name: /thanks, john/i })).toBeInTheDocument();
    expect(screen.getByText(/pay before or after your session/i)).toBeInTheDocument();
    expect(finalBody()).toMatchObject({
      visitType: "home", concern: "falls", town: "Cambuslang", urgency: "week",
      preferredDate: "2099-01-05", preferredTime: "evening", gender: "male",
      dateOfBirth: "1950-04-02", email: "john@example.com", emergencyPhone: "", consent: true,
    });
  });

  it("keeps the name and number as soon as the contact step is passed, so they can be rung", () => {
    render(<VisitRequestForm />);
    pick(/falls/i);
    next();
    contact();
    const call = fetchMock.mock.calls.find((c) => c[0] === "/api/visit-request/partial")!;
    expect(JSON.parse(call[1]!.body as string)).toMatchObject({
      name: "John Smith", phone: "07518 953611", concern: "falls", step: "contact",
    });
    expect(trackGrowthEvent).toHaveBeenCalledWith("visit_request_contact_saved", expect.anything());
  });

  it("pre-selects the first condition and sends it if nothing else is chosen", async () => {
    render(<VisitRequestForm />);
    expect(screen.getByRole("radio", { name: /back \/ neck pain/i })).toBeChecked();
    toDetails();
    fillDetails();
    agree();
    send();
    await screen.findByRole("heading", { name: /thanks, john/i });
    expect(finalBody()).toMatchObject({ concern: "back-neck" });
  });

  it("does not keep anything before a valid name and number", () => {
    render(<VisitRequestForm />);
    next();
    next();
    expect(fetchMock.mock.calls.find((c) => c[0] === "/api/visit-request/partial")).toBeUndefined();
  });

  it("makes email compulsory and the emergency contact optional", () => {
    render(<VisitRequestForm />);
    toDetails();
    next();
    expect(screen.getByText("Add your email address.")).toBeInTheDocument();
    expect(screen.queryByText(/leave this empty/i)).toBeNull();
    expect(fetchMock.mock.calls.find((c) => c[0] === "/api/visit-request")).toBeUndefined();
  });

  it("fills the town from the postcode, keeping one the patient typed", () => {
    render(<VisitRequestForm />);
    next();
    contact();
    type(/^postcode/i, "pa1 1aa");
    expect(screen.getByLabelText(/town/i)).toHaveValue("Paisley");
    type(/town/i, "Ralston");
    type(/^postcode/i, "g31 4hs");
    expect(screen.getByLabelText(/town/i)).toHaveValue("Ralston");
    expect(screen.getByText(/helps us arrange your visit faster/i)).toBeInTheDocument();
  });

  it("starts the preferred date at tomorrow", () => {
    render(<VisitRequestForm />);
    next();
    contact();
    type(/^postcode/i, "g72 8fe");
    next();
    next();
    const input = screen.getByLabelText(/preferred date/i) as HTMLInputElement;
    expect(input.value).toBe(input.min);
    expect(input.value).not.toBe("");
  });

  it("comes back to the same step with answers kept, and forgets once sent", async () => {
    const first = render(<VisitRequestForm />);
    toDetails();
    fillDetails();
    fireEvent.click(screen.getAllByRole("checkbox")[0]);
    first.unmount();

    render(<VisitRequestForm />);
    expect(screen.getByText("Step 7 of 7")).toBeInTheDocument();
    expect(screen.getAllByRole("checkbox")[0]).toBeChecked();
    screen.getAllByRole("checkbox").slice(1).forEach((box) => fireEvent.click(box));
    send();
    expect(await screen.findByRole("heading", { name: /thanks, john/i })).toBeInTheDocument();
    expect(finalBody()).toMatchObject({ name: "John Smith", town: "Cambuslang" });
    expect(window.sessionStorage.getItem("poc-request-form")).toBeNull();
  });

  it("skips the address for video", () => {
    render(<VisitRequestForm />);
    pick(/video call/i);
    expect(screen.getByText("Step 1 of 6")).toBeInTheDocument();
    next();
    contact();
    expect(screen.queryByLabelText(/^postcode/i)).toBeNull();
  });

  it("will not send until every box is ticked", () => {
    render(<VisitRequestForm />);
    toDetails();
    fillDetails();
    send();
    expect(screen.getByText(/tick all three/i)).toBeInTheDocument();
    expect(fetchMock.mock.calls.find((c) => c[0] === "/api/visit-request")).toBeUndefined();
  });

  it("uses the postcode from the homepage check", () => {
    window.sessionStorage.setItem("poc-request-postcode", "G31 4HS");
    render(<VisitRequestForm />);
    next();
    contact();
    expect(screen.getByLabelText(/^postcode/i)).toHaveValue("G31 4HS");
  });

  it("records the status if sending fails", async () => {
    reply = () => Promise.resolve({ ok: false, status: 503, json: async () => ({ error: "Please call or text 07557 684395." }) });
    render(<VisitRequestForm />);
    toDetails();
    fillDetails();
    agree();
    send();
    expect(await screen.findByRole("alert")).toHaveTextContent("Please call or text");
    expect(trackGrowthEvent).toHaveBeenCalledWith("visit_request_failed", { source: "request_visit_page", status: 503 });
  });
});
