/** A request someone started but did not finish: kept so the practice can ring them. */
export const PARTIAL_ID_KEY = "poc-partial-lead";

/** Our own random id for one visitor's unfinished request. Letters, digits and dashes only. */
export function cleanPartialId(value: unknown): string {
  const id = typeof value === "string" ? value.trim() : "";
  return /^[a-z0-9-]{16,48}$/i.test(id) ? id.toLowerCase() : "";
}

export function partialDocId(id: string): string {
  return `partial-${id}`;
}

/** The ready-to-send follow-up message for an unfinished request. */
export function followUpMessage(name: string): string {
  const first = name.trim().split(/\s+/)[0] || "there";
  return `Hi ${first}, it's PhysioOnClick. You started asking for a physio appointment on our website. Can I help you finish it? I can book it for you over the phone or here on WhatsApp. No payment is needed up front.`;
}
