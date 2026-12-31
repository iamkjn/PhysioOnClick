import { fireEvent, render, screen } from "@testing-library/react";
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
const conditionTiles = () => Array.from(document.querySelectorAll<HTMLInputElement>('input[name="concern"]'));
const preferVideo = () => fireEvent.click(screen.getByRole("button", { name: /prefer a video appointment/i }));
const preferHome = () => fireEvent.click(screen.getByRole("button", { name: /prefer a home visit/i }));
const videoEvents = () => trackGrowthEvent.mock.calls.filter(([name]) => String(name).startsWith("visit_request_video"));
const stepEvents = () => trackGrowthEvent.mock.calls.filter((c) => c[0] === "visit_request_step").map((c) => c[1].step);

const contact = () => {
  type(/full name/i, "John Smith");
  type("Phone", "07518 953611");
  next();
};
const finalBody = () =>
  JSON.parse(fetchMock.mock.calls.find((c) => c[0] === "/api/visit-request")![1]!.body as string);
const partialBodies = () =>
  fetchMock.mock.calls.filter((c) => c[0] === "/api/visit-request/partial").map((c) => JSON.parse(c[1]!.body as string));

/** Postcode, then name and number. Ends on the last screen, with nothing else chosen. */
function toConsent(postcode = "g72 8fe") {
  type(/^postcode/i, postcode);
  next();
  contact();
}
const moreBox = () => document.querySelector("details.request-more") as HTMLDetailsElement;
/** What a click on "Add more details" does in a browser. */
const openMore = () => {
  moreBox().open = true;
};
const fillMore = () => {
  fireEvent.click(screen.getByLabelText(/^male/i));
  type(/date of birth/i, "1950-04-02");
  type(/^email/i, "john@example.com");
};
const agree = () => screen.getAllByRole("checkbox").forEach((box) => fireEvent.click(box));
const send = () => fireEvent.click(screen.getByRole("button", { name: /ask us to ring me/i }));
/** Opens the page the way an online-appointment link does, for the length of one test. */
function withVideoLink(run: () => void) {
  window.history.pushState({}, "", "/book?visit=video");
  try {
    run();
  } finally {
    window.history.pushState({}, "", "/");
  }
}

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
    toConsent();
    openMore();
    pick(/falls/i);
    type(/preferred date/i, "2099-01-05");
    pick(/evening/i);
    type(/town/i, "Cambuslang");
    type(/address line/i, "1 Main Street");
    fillMore();
    agree();
    send();
    expect(await screen.findByRole("heading", { name: /thanks, john/i })).toBeInTheDocument();
    expect(screen.getByText(/pay before or after your session/i)).toBeInTheDocument();
    expect(screen.getByText(/5 Jan, evening$/i)).toBeInTheDocument();
    expect(finalBody()).toMatchObject({
      visitType: "home", postcode: "g72 8fe", concern: "falls", town: "Cambuslang", address: "1 Main Street",
      preferredDate: "2099-01-05", preferredTime: "evening", gender: "male",
      dateOfBirth: "1950-04-02", email: "john@example.com", emergencyPhone: "", consent: true,
    });
    expect(finalBody()).not.toHaveProperty("urgency");
  });

  it("keeps the name and number as soon as the contact screen is passed, so they can be rung", () => {
    render(<VisitRequestForm />);
    toConsent();
    const call = fetchMock.mock.calls.find((c) => c[0] === "/api/visit-request/partial")!;
    expect(JSON.parse(call[1]!.body as string)).toMatchObject({
      name: "John Smith", phone: "07518 953611", postcode: "g72 8fe", visitType: "home", step: "contact",
    });
    expect(trackGrowthEvent).toHaveBeenCalledWith("visit_request_contact_saved", expect.anything());
  });

  it("has no tiles or options on the first two screens, and no condition ticked for them on the last", async () => {
    render(<VisitRequestForm />);
    expect(screen.queryAllByRole("radio")).toHaveLength(0);
    type(/^postcode/i, "g72 8fe");
    next();
    expect(screen.queryAllByRole("radio")).toHaveLength(0);
    contact();
    // Health information: it waits under "Add more details", with nothing ticked for them.
    openMore();
    expect(moreBox().contains(screen.getByRole("group", { name: /what can we help you with\? \(optional\)/i }))).toBe(true);
    expect(conditionTiles().length).toBeGreaterThan(1);
    expect(conditionTiles().some((tile) => tile.checked)).toBe(false);
    agree();
    send();
    await screen.findByRole("heading", { name: /thanks, john/i });
    expect(finalBody()).toMatchObject({ concern: "" });
  });

  it("saves the unfinished request with no condition when none was chosen", () => {
    render(<VisitRequestForm />);
    toConsent();
    expect(partialBodies().at(-1)).toMatchObject({ concern: "", name: "John Smith", step: "contact" });
  });

  it("does not keep anything before a valid name and number", () => {
    render(<VisitRequestForm />);
    type(/^postcode/i, "g72 8fe");
    next();
    expect(partialBodies()).toHaveLength(0);
    next();
    expect(partialBodies()).toHaveLength(0);
  });

  describe("add more details", () => {
    it("is closed at first, and a request goes without a day, an email or anything else in it", async () => {
      render(<VisitRequestForm />);
      toConsent();
      expect(moreBox().open).toBe(false);
      expect(screen.getByText(/add more details/i)).toBeInTheDocument();
      agree();
      send();
      expect(await screen.findByRole("heading", { name: /thanks, john/i })).toBeInTheDocument();
      expect(screen.getByText(/to agree a day and time/i)).toBeInTheDocument();
      expect(finalBody()).toMatchObject({
        concern: "", preferredDate: "", preferredTime: "", address: "",
        email: "", dateOfBirth: "", emergencyPhone: "", emergencyName: "", note: "",
      });
    });

    it("opens by itself and shows the problem when something typed there is not accepted", () => {
      render(<VisitRequestForm />);
      toConsent();
      type(/^email/i, "nope");
      agree();
      send();
      expect(screen.getByText("Enter a valid email address.")).toBeInTheDocument();
      expect(moreBox().open).toBe(true);
      expect(fetchMock.mock.calls.find((c) => c[0] === "/api/visit-request")).toBeUndefined();
    });

    it("asks for tomorrow or later when the day typed has already passed", () => {
      render(<VisitRequestForm />);
      toConsent();
      type(/preferred date/i, "2000-01-01");
      agree();
      send();
      expect(screen.getByText(/choose tomorrow or later/i)).toBeInTheDocument();
      expect(moreBox().open).toBe(true);
      expect(fetchMock.mock.calls.find((c) => c[0] === "/api/visit-request")).toBeUndefined();
    });

    it("checks a phone number typed for the emergency contact, and leaves it empty without complaint", () => {
      render(<VisitRequestForm />);
      toConsent();
      agree();
      type(/emergency contact phone/i, "12");
      send();
      expect(screen.getByText("Enter a phone number, or leave this empty.")).toBeInTheDocument();
      expect(moreBox().open).toBe(true);
      type(/emergency contact phone/i, "");
      send();
      expect(fetchMock.mock.calls.find((c) => c[0] === "/api/visit-request")).toBeDefined();
    });

    it("keeps the gender on 'prefer not to say' unless the patient picks one", async () => {
      render(<VisitRequestForm />);
      toConsent();
      expect(screen.getByLabelText(/prefer not to say/i)).toBeChecked();
      agree();
      send();
      await screen.findByRole("heading", { name: /thanks, john/i });
      expect(finalBody()).toMatchObject({ gender: "not-said" });
    });

    it("sends the patient's own gender, not the pre-selected one", async () => {
      render(<VisitRequestForm />);
      toConsent();
      openMore();
      fillMore();
      agree();
      send();
      await screen.findByRole("heading", { name: /thanks, john/i });
      expect(finalBody()).toMatchObject({ gender: "male" });
    });

    it("leaves the preferred day empty, with tomorrow the earliest that can be asked for", () => {
      render(<VisitRequestForm />);
      toConsent();
      const day = screen.getByLabelText(/preferred date/i) as HTMLInputElement;
      expect(day.value).toBe("");
      expect(day.min).not.toBe("");
      expect(screen.getByLabelText(/town/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/address line/i)).toBeInTheDocument();
      expect(screen.getAllByRole("radio", { name: /morning|afternoon|evening/i, hidden: true }).some((tile) => (tile as HTMLInputElement).checked)).toBe(false);
    });
  });

  it("fills the town from the postcode, keeping one the patient typed", () => {
    render(<VisitRequestForm />);
    toConsent("pa1 1aa");
    expect(screen.getByLabelText(/town/i)).toHaveValue("Paisley");
    type(/town/i, "Ralston");
    fireEvent.click(screen.getByRole("button", { name: /back/i }));
    fireEvent.click(screen.getByRole("button", { name: /back/i }));
    type(/^postcode/i, "g31 4hs");
    next();
    next();
    expect(screen.getByLabelText(/town/i)).toHaveValue("Ralston");
    expect(screen.getByText(/helps us arrange your visit faster/i)).toBeInTheDocument();
  });

  it("comes back to the same step with answers kept, and forgets once sent", async () => {
    const first = render(<VisitRequestForm />);
    toConsent();
    openMore();
    fillMore();
    fireEvent.click(screen.getAllByRole("checkbox")[0]);
    first.unmount();

    render(<VisitRequestForm />);
    expect(screen.getByText("Step 3 of 3")).toBeInTheDocument();
    // Something was typed under "Add more details", so it comes back open.
    expect(moreBox().open).toBe(true);
    expect(screen.getByLabelText(/^email/i)).toHaveValue("john@example.com");
    expect(screen.getAllByRole("checkbox")[0]).toBeChecked();
    screen.getAllByRole("checkbox").slice(1).forEach((box) => fireEvent.click(box));
    send();
    expect(await screen.findByRole("heading", { name: /thanks, john/i })).toBeInTheDocument();
    expect(finalBody()).toMatchObject({ name: "John Smith", postcode: "g72 8fe", email: "john@example.com" });
    expect(window.sessionStorage.getItem("poc-request-form")).toBeNull();
  });

  it("comes back with 'Add more details' closed when nothing was typed there", () => {
    const first = render(<VisitRequestForm />);
    toConsent();
    first.unmount();
    render(<VisitRequestForm />);
    expect(screen.getByText("Step 3 of 3")).toBeInTheDocument();
    expect(moreBox().open).toBe(false);
  });

  it("does not count the topic note a service page starts as something typed", () => {
    window.history.pushState({}, "", "/request-visit?about=Back%20pain");
    try {
      const first = render(<VisitRequestForm />);
      toConsent();
      first.unmount();
      render(<VisitRequestForm />);
      expect(screen.getByText("Step 3 of 3")).toBeInTheDocument();
      expect(moreBox().open).toBe(false);
      expect((screen.getByLabelText(/anything else/i) as HTMLTextAreaElement).value).toBe("About: Back pain\n");
    } finally {
      window.history.pushState({}, "", "/");
    }
  });

  it("keeps nothing for a page that was only opened", () => {
    render(<VisitRequestForm />);
    expect(window.sessionStorage.getItem("poc-request-form")).toBeNull();
    type(/^postcode/i, "g72 8fe");
    expect(window.sessionStorage.getItem("poc-request-form")).not.toBeNull();
  });

  it("keeps nothing for a page that was only opened from a video link, either", () => {
    withVideoLink(() => {
      render(<VisitRequestForm />);
      expect(screen.getByText("Step 1 of 2")).toBeInTheDocument();
      expect(window.sessionStorage.getItem("poc-request-form")).toBeNull();
      type(/full name/i, "John Smith");
      expect(window.sessionStorage.getItem("poc-request-form")).not.toBeNull();
    });
  });

  it("will not send until every box is ticked", () => {
    render(<VisitRequestForm />);
    toConsent();
    send();
    expect(screen.getByText(/tick all three/i)).toBeInTheDocument();
    expect(fetchMock.mock.calls.find((c) => c[0] === "/api/visit-request")).toBeUndefined();
  });

  it("uses the postcode from the homepage check, and says what a visit there costs", () => {
    window.sessionStorage.setItem("poc-request-postcode", "G31 4HS");
    render(<VisitRequestForm />);
    expect(screen.getByLabelText(/^postcode/i)).toHaveValue("G31 4HS");
    expect(screen.getByText(/we visit G31\. First visit £[\d.]+, follow-ups £[\d.]+/i)).toBeInTheDocument();
  });

  it("records the status if sending fails", async () => {
    reply = () => Promise.resolve({ ok: false, status: 503, json: async () => ({ error: "Please call or text 07557 684395." }) });
    render(<VisitRequestForm />);
    toConsent();
    agree();
    send();
    expect(await screen.findByRole("alert")).toHaveTextContent("Please call or text");
    expect(trackGrowthEvent).toHaveBeenCalledWith("visit_request_failed", { source: "request_visit_page", status: 503 });
  });

  it("does not ask the diary for anything: the day is agreed on the call", () => {
    render(<VisitRequestForm />);
    toConsent();
    expect(fetchMock.mock.calls.filter((c) => String(c[0]).startsWith("/api/gcal"))).toHaveLength(0);
  });

  describe("three short screens", () => {
    it("puts the postcode first, the name and number second, and the tick boxes and optional ones last", () => {
      render(<VisitRequestForm />);
      expect(screen.getByText("Step 1 of 3")).toBeInTheDocument();
      expect(screen.getByLabelText(/^postcode/i)).toBeInTheDocument();
      type(/^postcode/i, "g72 8fe");
      next();
      expect(screen.getByText("Step 2 of 3")).toBeInTheDocument();
      expect(screen.getByLabelText(/full name/i)).toBeInTheDocument();
      contact();
      expect(screen.getByText("Step 3 of 3")).toBeInTheDocument();
      for (const label of [/condition|what can we help/i]) expect(screen.getByRole("group", { name: label, hidden: true })).toBeInTheDocument();
      for (const label of [/preferred date/i, /town/i, /address line/i, /date of birth/i, /^email/i, /anything else/i]) {
        expect(moreBox().contains(screen.getByLabelText(label))).toBe(true);
      }
      expect(screen.getAllByRole("checkbox")).toHaveLength(3);
    });

    it("tells the Growth tab the new step names, and never the old ones", () => {
      render(<VisitRequestForm />);
      toConsent();
      expect(stepEvents()).toEqual(["contact", "consent"]);
    });

    it("counts the first screen as done once it has been passed", () => {
      render(<VisitRequestForm />);
      type(/^postcode/i, "g72 8fe");
      next();
      expect(trackGrowthEvent).toHaveBeenCalledWith("visit_request_started", { source: "request_visit_page", step: "location" });
    });

    it("keeps the unfinished request up to date from the contact screen on", () => {
      render(<VisitRequestForm />);
      toConsent();
      expect(partialBodies().map((body) => body.step)).toEqual(["contact"]);
    });

    it("starts again, without breaking, on a half-filled request saved by an older form", () => {
      for (const step of ["condition", "when", "soon", "date", "details"]) {
        window.sessionStorage.setItem(
          "poc-request-form",
          JSON.stringify({ step, visitType: "home", values: {}, agreed: [false, false, false] }),
        );
        const view = render(<VisitRequestForm />);
        expect(screen.getByText("Step 1 of 3")).toBeInTheDocument();
        view.unmount();
      }
    });
  });

  describe("video", () => {
    it("has two screens, because it needs no address, and starts on the contact screen from a video link", () => {
      withVideoLink(() => {
        render(<VisitRequestForm />);
        expect(screen.getByText("Step 1 of 2")).toBeInTheDocument();
        expect(screen.getByRole("heading", { name: /your contact/i })).toBeInTheDocument();
        expect(screen.queryByLabelText(/^postcode/i)).toBeNull();
        contact();
        expect(screen.getByText("Step 2 of 2")).toBeInTheDocument();
        expect(screen.queryByLabelText(/town/i)).toBeNull();
        expect(screen.queryByLabelText(/address line/i)).toBeNull();
      });
    });

    it("can be asked for from the first screen, with no postcode, without counting as an out-of-area choice", () => {
      render(<VisitRequestForm />);
      preferVideo();
      expect(screen.getByText("Step 1 of 2")).toBeInTheDocument();
      expect(screen.getByRole("heading", { name: /your contact/i })).toBeInTheDocument();
      expect(trackGrowthEvent).toHaveBeenCalledWith("visit_request_started", { source: "request_visit_page", step: "location" });
      expect(stepEvents()).toEqual(["contact"]);
      contact();
      expect(videoEvents()).toEqual([]);
    });

    it("lets a patient who asked for video change their mind and give a postcode", () => {
      render(<VisitRequestForm />);
      preferVideo();
      preferHome();
      expect(screen.getByText("Step 1 of 3")).toBeInTheDocument();
      expect(screen.getByLabelText(/^postcode/i)).toBeInTheDocument();
    });

    it("carries on at the contact screen when a half-done home request is reopened from a video link", () => {
      // Left on the postcode screen as a home visit, then came back through "Request a video appointment".
      const first = render(<VisitRequestForm />);
      type(/^postcode/i, "g72 8fe");
      first.unmount();
      withVideoLink(() => {
        render(<VisitRequestForm />);
        // A video request has no postcode screen, so "Step 0 of 2" must never show.
        expect(screen.getByText("Step 1 of 2")).toBeInTheDocument();
        expect(screen.getByRole("heading", { name: /your contact/i })).toBeInTheDocument();
      });
    });

    it("says the day and time will be agreed on the call, and gives the video prices", async () => {
      render(<VisitRequestForm />);
      preferVideo();
      contact();
      agree();
      send();
      await screen.findByRole("heading", { name: /thanks, john/i });
      expect(finalBody()).toMatchObject({ visitType: "video", preferredDate: "", preferredTime: "" });
      expect(screen.getByText(/to agree a day and time/i)).toBeInTheDocument();
      expect(screen.getByText(/video appointment: first/i)).toBeInTheDocument();
    });
  });

  describe("a postcode we don't visit", () => {
    /** On the postcode screen with one in Fife typed. */
    const toLocation = (postcode = "ky5 0aa") => type(/^postcode/i, postcode);
    const stillHome = () => fireEvent.click(screen.getByRole("button", { name: /still like to ask about a home visit/i }));

    it("offers a video appointment, with its price, in place of the way to a home visit", () => {
      render(<VisitRequestForm />);
      toLocation();
      expect(screen.getByText(/we don.t visit KY5 at home, but we can treat you by video/i)).toBeInTheDocument();
      expect(screen.getByText(/first appointment £[\d.]+, follow-ups £[\d.]+/i)).toBeInTheDocument();
      expect(screen.getByRole("button", { name: /continue with a video appointment/i })).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: /prefer a video appointment/i })).toBeNull();
    });

    it("takes the video route when the main button is pressed, with two screens left", async () => {
      render(<VisitRequestForm />);
      toLocation();
      next();
      expect(screen.getByText("Step 1 of 2")).toBeInTheDocument();
      expect(screen.getByRole("heading", { name: /your contact/i })).toBeInTheDocument();
      contact();
      expect(screen.getByText("Step 2 of 2")).toBeInTheDocument();
      agree();
      send();
      await screen.findByRole("heading", { name: /thanks, john/i });
      expect(finalBody()).toMatchObject({ visitType: "video", name: "John Smith", phone: "07518 953611" });
      expect(screen.getByText(/video appointment: first/i)).toBeInTheDocument();
      expect(screen.queryByText(/talk about the options/i)).toBeNull();
    });

    it("keeps a video request, not a home one, as the unfinished request once a number is given", () => {
      render(<VisitRequestForm />);
      toLocation();
      next();
      contact();
      expect(partialBodies().at(-1)).toMatchObject({ step: "contact", visitType: "video", name: "John Smith" });
    });

    it("saves nothing when video is chosen, because there is no name or number yet", () => {
      render(<VisitRequestForm />);
      toLocation();
      next();
      expect(partialBodies()).toHaveLength(0);
    });

    it("lets a patient who chose video go back to a home visit, which is then kept as asked", () => {
      render(<VisitRequestForm />);
      toLocation();
      next();
      preferHome();
      expect(screen.getByText("Step 1 of 3")).toBeInTheDocument();
      expect(screen.getByText(/talk about the options for KY5 when we ring you/i)).toBeInTheDocument();
      expect(screen.queryByText(/treat you by video/i)).toBeNull();
    });

    it("keeps the home-visit request, with its address boxes, when the patient asks to", async () => {
      render(<VisitRequestForm />);
      toLocation();
      stillHome();
      expect(screen.getByText(/talk about the options for KY5 when we ring you/i)).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: /continue with a video appointment/i })).toBeNull();
      next();
      expect(screen.getByText("Step 2 of 3")).toBeInTheDocument();
      contact();
      expect(screen.getByText("Step 3 of 3")).toBeInTheDocument();
      expect(screen.getByLabelText(/town/i)).toBeInTheDocument();
      agree();
      send();
      await screen.findByRole("heading", { name: /thanks, john/i });
      // Sent as typed; the server tidies the postcode and marks it as outside the area.
      expect(finalBody()).toMatchObject({ visitType: "home", postcode: "ky5 0aa" });
      expect(screen.getByText(/talk about the options for KY5 when we call/i)).toBeInTheDocument();
    });

    it("lets a patient who kept the home visit switch to video after all", () => {
      render(<VisitRequestForm />);
      toLocation();
      stillHome();
      fireEvent.click(screen.getByRole("button", { name: /switch to a video appointment/i }));
      expect(screen.getByText("Step 1 of 2")).toBeInTheDocument();
    });

    it("remembers the choice for the same district, and asks again for another", () => {
      render(<VisitRequestForm />);
      toLocation();
      stillHome();
      type(/^postcode/i, "ky5 0ab");
      expect(screen.queryByText(/treat you by video/i)).toBeNull();
      type(/^postcode/i, "eh6 4sy");
      expect(screen.getByText(/we don.t visit EH6 at home/i)).toBeInTheDocument();
    });

    it("shows no video offer for a postcode we visit, or one still being typed, but keeps the way to video", () => {
      render(<VisitRequestForm />);
      toLocation("ky5 0");
      expect(screen.queryByText(/treat you by video/i)).toBeNull();
      expect(screen.getByRole("button", { name: /prefer a video appointment/i })).toBeInTheDocument();
      type(/^postcode/i, "g72 8fe");
      expect(screen.getByText(/we visit G72/i)).toBeInTheDocument();
      expect(screen.queryByText(/treat you by video/i)).toBeNull();
      expect(screen.getByRole("button", { name: /^continue$/i })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: /prefer a video appointment/i })).toBeInTheDocument();
    });

    it("counts the offer once for the district and the choice once, with the district only", () => {
      render(<VisitRequestForm />);
      toLocation();
      type(/^postcode/i, "ky5 0ab");
      next();
      expect(videoEvents()).toEqual([
        ["visit_request_video_offered", { source: "request_visit_page", postcode_district: "KY5" }],
        ["visit_request_video_chosen", { source: "request_visit_page", postcode_district: "KY5" }],
      ]);
    });

    it("counts nothing for a postcode we visit", () => {
      render(<VisitRequestForm />);
      toConsent();
      expect(videoEvents()).toEqual([]);
    });
  });
});
