"use client";

import { isInternalDevice } from "@/lib/internal-device";
import { maskPrivatePath } from "@/lib/private-paths";
import { classifyTrafficSource, type TrafficSource } from "@/lib/traffic-source";

export type GrowthEventName =
  | "page_view"
  | "book_now_click"
  | "service_view"
  | "service_click"
  | "page_engagement"
  | "library_view"
  | "blog_saved"
  | "exercise_click"
  | "exercise_plan_saved"
  | "exercise_booking_intent"
  | "saved_plan_booking_intent"
  | "condition_click"
  | "booking_service_selected"
  | "booking_focus_selected"
  | "booking_step_completed"
  | "booking_slot_selected"
  | "booking_details_completed"
  | "assessment_started"
  | "checkout_started"
  | "discount_applied"
  | "booking_confirmed"
  | "booking_draft_saved"
  | "booking_resumed"
  | "booking_draft_discarded"
  | "chat_opened"
  | "chat_message_sent"
  | "chat_booking_intent"
  | "whatsapp_click"
  | "email_click"
  | "visit_request_sent"
  | "visit_request_started"
  | "visit_request_error"
  | "visit_request_failed"
  | "visit_request_contact_saved"
  | "exit_callback_sent"
  | "visit_request_abandoned"
  | "booking_abandoned"
  | "booking_exit_prompt_shown"
  | "booking_exit_reason"
  | "call_click"
  | "quick_chat_shown"
  | "quick_chat_closed"
  | "home_postcode_checked"
  | "visit_request_step"
  | "visit_request_video_offered"
  | "visit_request_video_chosen"
  | "account_created"
  | "account_prompt_shown"
  | "account_prompt_closed"
  | "account_nudge_click";

export type GrowthEventParams = Record<string, string | number | boolean | null | undefined>;

const SESSION_KEY = "poc-growth-session-id";
// Per browser tab: the first page's referrer and URL say where this visit came
// from, so it's worked out once and sent with every event of the visit.
const SOURCE_KEY = "poc-growth-source";
const MAX_PARAM_KEYS = 16;
// The cookie banner's choice (components/cookie-consent.tsx). "Reject analytics"
// switches off these first-party visit statistics as well as Google Analytics,
// as the privacy policy says.
const CONSENT_KEY = "poc-cookie-consent";

function rejectedAnalytics() {
  try {
    return window.localStorage.getItem(CONSENT_KEY) === "denied";
  } catch {
    return false;
  }
}

/** Called when a visitor chooses "Reject analytics": stop counting them and drop their visitor id. */
export function forgetGrowthVisitor() {
  try {
    window.localStorage.removeItem(SESSION_KEY);
    window.sessionStorage.removeItem(SOURCE_KEY);
  } catch {
    // Storage blocked: nothing was kept.
  }
}

function sessionId() {
  try {
    const existing = window.localStorage.getItem(SESSION_KEY);
    if (existing) return existing;
    const id = crypto.randomUUID();
    window.localStorage.setItem(SESSION_KEY, id);
    return id;
  } catch {
    return "session-unavailable";
  }
}

/** Where this visit came from (worked out once per tab); also sent with form submissions. */
export function currentVisitSource(): TrafficSource {
  try {
    const saved = window.sessionStorage.getItem(SOURCE_KEY);
    if (saved) return JSON.parse(saved) as TrafficSource;
  } catch {
    // Fall through and classify again.
  }
  const source = classifyTrafficSource({
    referrer: document.referrer,
    search: window.location.search,
    userAgent: navigator.userAgent,
    ownHost: window.location.host,
  });
  try {
    window.sessionStorage.setItem(SOURCE_KEY, JSON.stringify(source));
  } catch {
    // Private mode: classify per event instead.
  }
  return source;
}

function cleanPath(path: string) {
  if (!path) return "/";
  try {
    return maskPrivatePath(new URL(path, window.location.origin).pathname || "/");
  } catch {
    return maskPrivatePath(path.split("?")[0] ?? "").slice(0, 160) || "/";
  }
}

function cleanParams(params: GrowthEventParams = {}) {
  return Object.fromEntries(
    Object.entries(params)
      .slice(0, MAX_PARAM_KEYS)
      .map(([key, value]) => {
        if (typeof value === "string") return [key, value.slice(0, 160)];
        if (typeof value === "number" && Number.isFinite(value)) return [key, value];
        if (typeof value === "boolean") return [key, value];
        return [key, null];
      }),
  );
}

// A call, WhatsApp or email tap this soon after the page loaded, or from an
// automated browser, is a scanner pressing buttons rather than a person. It is
// left out of the Growth tab; the link itself still works.
const CONTACT_TAPS: ReadonlySet<GrowthEventName> = new Set(["call_click", "whatsapp_click", "email_click"]);
export const MIN_HUMAN_TAP_MS = 3000;

function looksAutomated() {
  return navigator.webdriver === true || performance.now() < MIN_HUMAN_TAP_MS;
}

export function trackGrowthEvent(event: GrowthEventName, params?: GrowthEventParams, options?: { path?: string }) {
  if (typeof window === "undefined") return;
  if (event === "visit_request_sent") {
    try {
      window.sessionStorage.setItem("poc-request-sent", "1");
    } catch {
      // the exit prompt may still show; harmless
    }
  }
  // `options.path`: an event sent as the visitor leaves must name the page they were on, not the next one.
  const path = cleanPath(options?.path ?? window.location.pathname);
  if (path === "/admin" || path.startsWith("/admin/")) return;
  if (rejectedAnalytics()) return;
  // The owner's own devices (/count-me-out) are never counted.
  if (isInternalDevice()) return;
  if (CONTACT_TAPS.has(event) && looksAutomated()) return;

  const payload = {
    event,
    sessionId: sessionId(),
    path,
    referrer: document.referrer ? cleanPath(document.referrer) : "",
    ...currentVisitSource(),
    params: cleanParams(params),
  };

  const body = JSON.stringify(payload);
  try {
    if (navigator.sendBeacon) {
      const blob = new Blob([body], { type: "application/json" });
      if (navigator.sendBeacon("/api/growth/track", blob)) return;
    }
  } catch {
    // Fall back to fetch below.
  }

  fetch("/api/growth/track", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body,
    keepalive: true,
  }).catch(() => {
    // Tracking should never disturb the user journey.
  });
}
