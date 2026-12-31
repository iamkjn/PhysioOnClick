/**
 * Plain-English titles for the contact events (phone, WhatsApp and email taps,
 * and each step of the "Request a home visit" form) in the admin Growth tab.
 * Shared by the dashboard and the per-metric pages so they read the same.
 */

import { exitReasonLabel } from "@/lib/book-exit-prompt";

type LabelledEvent = { event: string; params?: Record<string, unknown> };

const FIELD_NAMES: Record<string, string> = {
  name: "name",
  phone: "phone number",
  postcode: "postcode",
  note: "note",
};

/** "phone:invalid,postcode:missing" → "phone number not accepted, postcode missing". */
function describeBlockedFields(fields: string): string {
  return fields
    .split(",")
    .map((entry) => {
      const [field = "", problem = ""] = entry.split(":");
      const name = FIELD_NAMES[field];
      if (!name) return "";
      return problem === "missing" ? `${name} missing` : `${name} not accepted`;
    })
    .filter(Boolean)
    .join(", ");
}

export function contactEventTitle(event: LabelledEvent): string | null {
  switch (event.event) {
    case "call_click":
      return "Phone number tapped";
    case "whatsapp_click":
      return "WhatsApp tapped";
    case "email_click":
      return "Email tapped";
    case "home_postcode_checked": {
      const where = event.params?.source === "exercise_home_help" ? "an exercise page" : "the home page";
      const covered = event.params?.covered;
      const result = covered === true ? "in our area" : covered === false ? "outside our usual area" : "no full postcode yet";
      return `Postcode checked on ${where} (${result})`;
    }
    case "visit_request_step": {
      const names: Record<string, string> = {
        contact: "your contact",
        location: "location",
        when: "day and time",
        // Screens of the older form, still in earlier visits' history.
        soon: "how soon",
        date: "preferred date",
        details: "your details",
        consent: "consent",
      };
      const step = event.params?.step;
      return `Call-back form: reached ${typeof step === "string" && names[step] ? names[step] : "the next step"}`;
    }
    case "visit_request_video_offered":
    case "visit_request_video_chosen": {
      // A postcode we don't visit is pointed at video; the first half of the postcode says where.
      const district = event.params?.postcode_district;
      const area = typeof district === "string" && district ? ` (${district})` : "";
      return event.event === "visit_request_video_offered"
        ? `Outside our home-visit area${area}: offered a video appointment`
        : `Outside our home-visit area${area}: chose a video appointment`;
    }
    case "visit_request_contact_saved":
      return "Left a name and number (kept as unfinished)";
    case "exit_callback_sent":
      return "Asked for a ring when leaving the booking page";
    case "visit_request_started":
      return "Started the call-back form";
    case "visit_request_sent":
      return "Call-back requested";
    case "visit_request_error": {
      const fields = event.params?.fields;
      const problems = typeof fields === "string" ? describeBlockedFields(fields) : "";
      return problems ? `Call-back form stopped: ${problems}` : "Call-back form stopped";
    }
    case "visit_request_abandoned": {
      const p = event.params ?? {};
      const where = typeof p.step === "string" ? ` at "${p.step}"` : "";
      const area = typeof p.postcode_district === "string" && p.postcode_district ? ` (${p.postcode_district})` : "";
      return `Left the call-back form${where}${area}`;
    }
    case "booking_exit_prompt_shown":
      return "Asked \"what stopped you?\" on the booking page";
    case "booking_exit_reason": {
      const label = exitReasonLabel(event.params?.reason);
      return label ? `Left /book: "${label}"` : "Left /book (answered the exit question)";
    }
    case "booking_abandoned": {
      const p = event.params ?? {};
      const where = typeof p.step === "string" ? ` at "${p.step}"` : "";
      const area = typeof p.postcode_district === "string" && p.postcode_district ? ` (${p.postcode_district})` : "";
      return `Left the booking${where}${area}`;
    }
    case "visit_request_failed": {
      const status = event.params?.status;
      if (typeof status === "number" && status > 0) return `Call-back form didn't send (server error ${status})`;
      return "Call-back form didn't send (no connection)";
    }
    default:
      return null;
  }
}

const PLAIN_NAMES: Record<string, string> = {
  account_prompt_shown: "Sign-up box shown",
  account_prompt_closed: "Sign-up box closed",
  account_nudge_click: "Sign-up nudge clicked",
  account_created: "Account created",
  quick_chat_shown: "Free-chat card shown",
  quick_chat_closed: "Free-chat card closed",
  chat_opened: "Chat assistant opened",
  chat_booking_intent: "Chat: asked to book",
  booking_draft_saved: "Booking draft saved",
  booking_resumed: "Booking resumed",
  booking_draft_discarded: "Booking draft removed",
  exercise_click: "Exercise opened",
  service_view: "Service viewed",
  service_click: "Service clicked",
  condition_click: "Condition clicked",
};

/** A readable title for any event name: a known label, else "some_event_name" -> "Some event name". */
export function plainEventName(name: string): string {
  const known = PLAIN_NAMES[name];
  if (known) return known;
  const words = name.replaceAll(/[_-]+/g, " ").trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
}
