/** "How did they find us?" choices, picked by the owner when adding an appointment. */
export const FOUND_VIA = [
  { id: "website_form", label: "Website request form" },
  { id: "whatsapp", label: "WhatsApp message" },
  { id: "phone_call", label: "Phone call" },
  { id: "google_search", label: "Google search" },
  { id: "google_business", label: "Google Business Profile / Maps" },
  { id: "facebook", label: "Facebook" },
  { id: "instagram", label: "Instagram" },
  { id: "nextdoor", label: "Nextdoor" },
  { id: "gp_referral", label: "GP or healthcare referral" },
  { id: "care_home", label: "Care home" },
  { id: "friend_family", label: "Friend or family" },
  { id: "flyer", label: "Flyer or poster" },
  { id: "other", label: "Other" },
] as const;

export type FoundViaId = (typeof FOUND_VIA)[number]["id"];

export function foundViaLabel(id: unknown): string {
  return FOUND_VIA.find((o) => o.id === id)?.label ?? "";
}

/** Returns the id if it is one of the choices, otherwise "". */
export function cleanFoundVia(value: unknown): FoundViaId | "" {
  return FOUND_VIA.find((o) => o.id === value)?.id ?? "";
}
