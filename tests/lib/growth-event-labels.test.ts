import { describe, expect, it } from "vitest";

import { contactEventTitle } from "@/lib/growth-event-labels";

describe("contactEventTitle", () => {
  it("names phone, WhatsApp and email taps", () => {
    expect(contactEventTitle({ event: "call_click" })).toBe("Phone number tapped");
    expect(contactEventTitle({ event: "whatsapp_click" })).toBe("WhatsApp tapped");
    expect(contactEventTitle({ event: "email_click" })).toBe("Email tapped");
  });

  it("names each step of the call-back form", () => {
    expect(contactEventTitle({ event: "visit_request_started" })).toBe("Started the call-back form");
    expect(contactEventTitle({ event: "visit_request_sent" })).toBe("Call-back requested");
    expect(contactEventTitle({ event: "visit_request_failed", params: { status: 503 } })).toBe(
      "Call-back form didn't send (server error 503)",
    );
    expect(contactEventTitle({ event: "visit_request_failed", params: { status: 0 } })).toBe(
      "Call-back form didn't send (no connection)",
    );
  });

  it("says which fields stopped the form, in plain words", () => {
    expect(
      contactEventTitle({ event: "visit_request_error", params: { fields: "phone:invalid,postcode:missing" } }),
    ).toBe("Call-back form stopped: phone number not accepted, postcode missing");
    expect(contactEventTitle({ event: "visit_request_error", params: { fields: "name:missing" } })).toBe(
      "Call-back form stopped: name missing",
    );
    expect(contactEventTitle({ event: "visit_request_error" })).toBe("Call-back form stopped");
  });

  it("leaves other events to the caller", () => {
    expect(contactEventTitle({ event: "page_view" })).toBeNull();
  });

  it("describes a postcode check without showing the postcode", () => {
    expect(
      contactEventTitle({ event: "home_postcode_checked", params: { source: "exercise_home_help", covered: true } }),
    ).toBe("Postcode checked on an exercise page (in our area)");
    expect(contactEventTitle({ event: "home_postcode_checked", params: { source: "home_page", covered: false } })).toBe(
      "Postcode checked on the home page (outside our usual area)",
    );
  });

  it("names the video offer for a postcode we don't visit, with the district only", () => {
    expect(contactEventTitle({ event: "visit_request_video_offered", params: { postcode_district: "KY5" } })).toBe(
      "Outside our home-visit area (KY5): offered a video appointment",
    );
    expect(contactEventTitle({ event: "visit_request_video_chosen", params: { postcode_district: "KY5" } })).toBe(
      "Outside our home-visit area (KY5): chose a video appointment",
    );
    expect(contactEventTitle({ event: "visit_request_video_chosen" })).toBe("Outside our home-visit area: chose a video appointment");
  });

  it("names the call-back form step reached", () => {
    expect(contactEventTitle({ event: "visit_request_step", params: { step: "when" } })).toBe(
      "Call-back form: reached day and time",
    );
  });

  it("still names the screens of the older call-back form, which earlier visits went through", () => {
    expect(contactEventTitle({ event: "visit_request_step", params: { step: "details" } })).toBe(
      "Call-back form: reached your details",
    );
    expect(contactEventTitle({ event: "visit_request_step", params: { step: "soon" } })).toBe(
      "Call-back form: reached how soon",
    );
  });
});
