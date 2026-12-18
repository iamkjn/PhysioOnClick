// Derived copy for the town home-visit pages (app/physiotherapy-home-visits/[town]).
// Kept out of the page file because Next only allows its own exports there.
// Prices and hours come from their single sources, so a price change reaches
// every town page, title and FAQ answer at once.

import { APPOINTMENT_HOURS_SENTENCE, HOME_VISIT_NOTICE_SENTENCE } from "@/lib/appointment-hours";
import { HOME_VISIT_PRICE_NOTE, homeVisitPriceRange, PAYMENT_METHODS_NOTE } from "@/lib/home-visit-pricing";
import type { HomeVisitTown } from "@/lib/home-visit-towns";

// Clinical sign-off wording (rounds 1-2, 2026-10-03/04), kept word for word.
export const NEURO_CLEARANCE =
  "For neurological rehabilitation, your GP or specialist team must confirm it is safe for you to begin physiotherapy before you start.";
export const POSTOP_READINESS =
  "After an operation, rehab with us starts once your surgical team has said you are ready for outpatient or community physiotherapy, and we follow any restrictions or precautions they give you.";

function titleName(town: HomeVisitTown): string {
  return town.shortName ?? town.name;
}

/** <title>, kept within 60 characters (falls back to a shorter pattern). */
export function townSeoTitle(town: HomeVisitTown): string {
  const long = `Home Physiotherapy ${titleName(town)}: Home Visits | PhysioOnClick`;
  return long.length <= 60 ? long : `Home Physiotherapy ${titleName(town)} | PhysioOnClick`;
}

/** Meta description, kept within 160 characters (shorter lead-in for long names). */
export function townSeoDescription(town: HomeVisitTown): string {
  const tail = "7 days 9am–9pm, no GP referral.";
  const long = `Home physio in ${titleName(town)}: back, knee, shoulder and ankle problems assessed at home by a HCPC registered physio. ${tail}`;
  if (long.length <= 160) return long;
  const short = `Home physio in ${titleName(town)} for back, knee, shoulder and ankle problems, from an HCPC registered physio. ${tail}`;
  return short.length <= 160 ? short : `Home physio in ${titleName(town)} from a Glasgow-based HCPC registered physio, 7 days 9am–9pm. Cash accepted.`;
}

/** Problems people in a town search for, shown on its page as plain text (no outcome claims). */
export const TOWN_PROBLEMS = [
  "Back and neck pain",
  "Knee pain and arthritis",
  "Shoulder and arm pain",
  "Ankle, foot and heel pain",
  "Recovery after surgery or a fall",
  "Sports injuries, including ACL rehab",
] as const;

export function townFaqs(town: HomeVisitTown) {
  const price = homeVisitPriceRange(town.districts);
  return [
    {
      question: `How much is a home visit in ${town.name}?`,
      answer: `A home visit in ${town.name} is ${price.initial} for the initial assessment and ${price.followUp} for a follow-up. ${HOME_VISIT_PRICE_NOTE} ${PAYMENT_METHODS_NOTE}`,
    },
    {
      question: `When can you visit in ${town.name}?`,
      answer: `${APPOINTMENT_HOURS_SENTENCE} ${HOME_VISIT_NOTICE_SENTENCE} The booking page shows every free time.`,
    },
    ...town.faqs,
    {
      question: "How long does a home visit take?",
      answer:
        "The first visit is an assessment of about an hour, and follow-ups at home are about an hour too. You'll have time to explain what's going on, be examined, try the exercises and ask questions.",
    },
    {
      question: "What should I have ready for the visit?",
      answer:
        "A clear, safe space to work in, comfortable clothing that lets you move the area being treated, and any letters or instructions from your GP, consultant or surgical team. A family member or carer is welcome to join.",
    },
    {
      question: "Do I have to pay before the visit?",
      answer: `No. ${PAYMENT_METHODS_NOTE} Cash is for home visits only.`,
    },
    {
      question: "Will I see the same physiotherapist each time?",
      answer:
        "Yes. Follow-ups are with the same physiotherapist, by home visit or video, so you don't have to explain your history to someone new at every appointment.",
    },
    {
      question: "Do I need a GP referral?",
      answer: `No, you can book directly. ${NEURO_CLEARANCE} ${POSTOP_READINESS}`,
    },
  ];
}

/** Step by step, from first message to after the visit. Facts come from the live booking set-up (60 minute first visit, 24 hours notice, written summary, pay before or after). */
export const VISIT_STEPS: readonly { title: string; text: string }[] = [
  {
    title: "Tell us what's going on",
    text: "Send a request and we'll call you back, message us on WhatsApp, or choose a time and book online. If you're not sure a home visit suits you, ask first. There's no obligation to book.",
  },
  {
    title: "We confirm your time and price",
    text: `Enter your postcode and you see the price for your address before you book. ${HOME_VISIT_NOTICE_SENTENCE} Evenings and weekends are included, so you don't have to take time off work.`,
  },
  {
    title: "Your first visit, about an hour",
    text: "Your physiotherapist asks about your history, what you want to get back to doing, and what makes it worse or better. Then we look at how you move, in your own rooms, on your own stairs, in the places the problem actually shows up.",
  },
  {
    title: "Treatment and a plan you can follow",
    text: "Where it's appropriate, hands-on treatment sits alongside exercise and advice. You leave with an exercise plan with pictures, set up for the space you really have. A 3D model of the body on screen shows you the area involved and the muscles each exercise works.",
  },
  {
    title: "Afterwards",
    text: "You get a written summary and your exercise plan online and printed. Follow-ups are by home visit or video with the same physiotherapist, and a family member or carer is welcome to join and learn how to help. Payment is your choice: online when you book, or after your session in cash or by secure link.",
  },
];

/** What to have ready, matching the main home-visit page. */
export const VISIT_PREPARE: readonly string[] = [
  "A clear, safe space to work in, with safe and reasonable access to it",
  "Comfortable clothing that lets you move the area being treated",
  "Any letters or instructions from your GP, consultant or surgical team",
  "A family member or carer if you'd like them to learn the exercises with you",
  "For a patient under 18, a parent, guardian or other responsible adult present for the whole visit",
];
