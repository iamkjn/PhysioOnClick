// One place for the owner-approved wording about the free first chat and the
// appointment languages (owner decision, 2026-12-30). It matches the live Google
// Business Profile word for word, so a visitor who arrives from the profile
// reads the same promise on the site. Dependency-free on purpose: server pages
// and client components both import it.
//
// The chat is not a separate booking flow. It rides on the call-back form on
// /request-visit: the visitor ticks the free-chat box (or arrives with
// ?about=FREE_CHAT_ABOUT) and the request note starts with FREE_CHAT_NOTE, so
// the physio sees it when she rings back.

/** The full promise, as on the Google Business Profile. */
export const FREE_CHAT_LEAD =
  "A free 15-minute phone or video chat with Shivaliba, an HCPC-registered physiotherapist, before you book";

/** The same offer as a short link or heading. */
export const FREE_CHAT_SHORT = "Free 15-minute phone or video chat before you book";

/** The languages sentence, as on the Google Business Profile (no full stop). */
export const LANGUAGES_LINE = "Appointments in English, Hindi, Gujarati and Urdu";

/** The same four languages as a list, for the business data (schema.org
 *  availableLanguage / knowsLanguage). A test keeps it in step with LANGUAGES_LINE. */
export const APPOINTMENT_LANGUAGES = ["English", "Hindi", "Gujarati", "Urdu"] as const;

/** ?about= value that opens /request-visit with the free-chat box already ticked. */
export const FREE_CHAT_ABOUT = "Free 15-minute first chat";

/** First line of the request note when the free-chat box is ticked. */
export const FREE_CHAT_NOTE = "Free 15-minute first chat requested (phone or video).";

/** True when an ?about= value is asking for the free chat. */
export function isFreeChatAbout(about: string | null | undefined): boolean {
  return (about ?? "").trim().toLowerCase().startsWith(FREE_CHAT_ABOUT.toLowerCase());
}
