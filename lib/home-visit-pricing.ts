import { bookServiceFor } from "@/lib/cal-services";
import type { VisitType } from "@/lib/home-visit";
import type { BookServiceId } from "@/lib/site-data";
import { homeVisitBand, homeVisitBandOfDistrict } from "@/lib/home-visit-area";

/**
 * Home-visit price per band (see lib/home-visit-area for which district is in
 * which). Owner decision 2026-11-27; this is the only place the amounts live.
 * Patients see one whole price for their postcode, never a separate fee line,
 * and marketing says "from" the nearest band's price.
 */
export const HOME_VISIT_BANDS = [
  { initial: 8000, followUp: 7000 },
  { initial: 9500, followUp: 8500 },
  { initial: 11000, followUp: 10000 },
  { initial: 12000, followUp: 11000 },
] as const;

/** Extra per visit used only to describe packages bought before they were withdrawn. */
const RETIRED_PACKAGE_HOME_EXTRA_PENCE = 3000;

/**
 * What the patient pays. A home visit is priced by postcode; without a known,
 * covered postcode this gives the starting price. Anything that takes money
 * must pass the postcode.
 */
export function sessionPricePence(service: BookServiceId, visitType?: VisitType, postcode?: string): number {
  const { price, sessions } = bookServiceFor(service);
  const videoPence = Math.round(price * 100);
  if (visitType !== "home") return videoPence;
  if (service !== "initial-assessment" && service !== "follow-up") {
    return videoPence + RETIRED_PACKAGE_HOME_EXTRA_PENCE * sessions;
  }
  const band = HOME_VISIT_BANDS[homeVisitBand(postcode ?? "") ?? 0];
  return service === "follow-up" ? band.followUp : band.initial;
}

/** The whole price of a service booked as home visits. */
export function homeVisitPricePence(service: BookServiceId, postcode?: string): number {
  return sessionPricePence(service, "home", postcode);
}

/** "£55" for whole pounds, "£51.50" otherwise. */
export function formatPounds(pence: number): string {
  return pence % 100 === 0 ? `£${pence / 100}` : `£${(pence / 100).toFixed(2)}`;
}

/** Starting home-visit prices for marketing copy ("starting from £80"). */
export const homeVisitPrices = {
  initial: `starting from ${formatPounds(HOME_VISIT_BANDS[0].initial)}`,
  followUp: `starting from ${formatPounds(HOME_VISIT_BANDS[0].followUp)}`,
};

/** Price wording for a set of districts: always "starting from" the lowest (owner, 2026-11-28). */
export function homeVisitPriceRange(districts: readonly string[]): { initial: string; followUp: string } {
  const bands = [...new Set(districts.map((d) => homeVisitBandOfDistrict(d) ?? 0))].sort();
  const lowest = HOME_VISIT_BANDS[bands[0] ?? 0];
  return {
    initial: `starting from ${formatPounds(lowest.initial)}`,
    followUp: `starting from ${formatPounds(lowest.followUp)}`,
  };
}

/** The one sentence that explains "starting from". */
export const HOME_VISIT_PRICE_NOTE = "Your price is confirmed before you book.";

/** How to pay. Cash is for home visits only (owner decision 2026-11-27). */
export const PAYMENT_METHODS_NOTE =
  "For a home visit you can pay online when you book, or after your session in cash or by secure link. It's your choice.";

/** Short form of the same promise, for buttons, eyebrows and small print. Owner decision 2026-12-18: pay before or after, patient's choice. */
/** Reassurance under the main buttons. True of the request route: nothing is taken to ask, payment is after the visit or online. */
export const PAYMENT_REASSURANCE =
  "Nothing to pay to ask. Pay after your visit in cash or by secure link, or online if you prefer.";

export const PAYMENT_CHOICE_SHORT = "Pay before or after your visit, whichever suits you.";
export const PAYMENT_CHOICE_EYEBROW = "Pay before or after your session, as suits you. Cash accepted for home visits";
