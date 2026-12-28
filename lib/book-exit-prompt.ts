/** One-tap answers to "What stopped you?" on /book. Ids are stored; labels are shown. */
export const EXIT_REASONS = [
  { id: "price", label: "Not sure about the price" },
  { id: "not_sure_fit", label: "Not sure you can help me" },
  { id: "talk_first", label: "I'd rather talk to someone first" },
  { id: "time", label: "Couldn't find a time that suits" },
  { id: "too_long", label: "The form asked too much" },
  { id: "just_looking", label: "Just looking for now" },
  { id: "other", label: "Something else" },
] as const;

export type ExitReasonId = (typeof EXIT_REASONS)[number]["id"];

export const EXIT_PROMPT_SHOWN_KEY = "poc-exit-prompt-shown";
export const REQUEST_SENT_KEY = "poc-request-sent";

export function exitReasonLabel(id: unknown): string {
  return EXIT_REASONS.find((r) => r.id === id)?.label ?? "";
}

/** Waits this long on the page before the prompt may appear. */
export const MIN_TIME_ON_PAGE_MS = 12_000;
/** Phones have no mouse to leave the window with, so they get it after this long without a touch or key press. */
export const IDLE_MS = 30_000;
