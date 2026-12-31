// lib/spam-check.ts
// Scores a public form submission for "cold sales pitch" content, and builds the
// keys used to remember senders the owner has marked as spam.
//
// Pure functions only (no server or Firebase imports), so the same file runs in
// the API routes, in the admin screen and in tests.
//
// How it is used (see app/api/enquiry and app/api/visit-request):
//   - level "held"       -> saved to `heldEnquiries`, no alert email. The owner can
//                           restore it from Admin → Enquiries ("Not spam").
//   - level "borderline" -> delivered as normal, with a "[Possible spam]" email label.
//   - level "ok"         -> delivered as normal.
//
// Design rule from the owner (25 Nov 2026, a real request was lost to an over-eager
// filter): never lose a real person's message. So "held" needs a HIGH score and a
// real symptom or body-part word lowers the score. Signals are weak on their own;
// only several together reach HOLD_AT.

export const BORDERLINE_AT = 3;
export const HOLD_AT = 6;

export type SpamLevel = "ok" | "borderline" | "held";

export type SpamVerdict = {
  score: number;
  level: SpamLevel;
  /** Plain-words reasons, shown to the owner next to a held message. */
  reasons: string[];
};

export type SpamInput = {
  name?: string;
  email?: string;
  phone?: string;
  message?: string;
};

const OWN_DOMAIN = /physioonclick\.co\.uk/gi;
const EMAIL_ADDRESS = /[^\s@<>()",;:]+@[^\s@<>()",;:]+\.[a-z]{2,}/gi;

// Symptom / body-part / condition words a genuine patient (or their relative) uses.
const HEALTH_WORDS = new RegExp(
  "\\b(" +
    [
      "pain(?:ful)?", "ache[sd]?", "aching", "hurts?", "hurting", "sore", "injur(?:y|ed|ies)",
      "knees?", "shoulders?", "hips?", "ankles?", "foot", "feet", "legs?", "wrists?", "elbows?",
      "spine", "neck", "sciatica", "stroke", "parkinson'?s?", "arthritis", "fractures?", "fractured",
      "broken", "sprain(?:ed)?", "strain(?:ed)?", "stiff(?:ness)?", "swollen", "swells?", "swelling",
      "numb(?:ness)?", "tingling", "dizz(?:y|iness)", "surgery", "replacement", "slipped disc",
      "lower back", "upper back", "back pain", "my back", "bad back", "mobility", "rehab(?:ilitation)?",
      "walking", "my (?:mum|mom|dad|mother|father|husband|wife|son|daughter)",
    ].join("|") +
    ")\\b",
  "gi",
);

// Phrases that only a seller uses. Each distinct match adds 2 (capped).
const PITCH_PATTERNS: Array<[RegExp, string]> = [
  [/\b(?:build(?:ing)?|design(?:ing)?|develop(?:ing)?|redesign(?:ing)?|revamp(?:ing)?)\b[^.?!\n]{0,40}\b(?:web ?sites?|web ?pages?|apps?|online (?:shop|store))\b/i, "offers to build websites"],
  [/\b(?:new|modern|better|improved|redesigned) (?:web ?site|web design|site design)\b/i, "offers a new website"],
  [/\b(?:web ?(?:site )?(?:design|developer|development|agency)|seo|search engine|google rankings?|rank(?:ing)? (?:higher|on google)|backlinks?|link[- ]?building|digital marketing|marketing agency|social media (?:management|marketing))\b/i, "SEO / web-marketing wording"],
  [/\b(?:automations?|chat ?bots?|ai (?:assistant|agent|receptionist)|phone assistant|voice (?:assistant|agent)|virtual assistant)\b/i, "sells automation / AI assistants"],
  [/\bfree (?:of charge )?(?:audit|preview|mock-?up|demo|trial|seo|website review)\b|\b(?:preview|mock-?up|demo|audit)\b[^.?!\n]{0,40}\b(?:free|no cost|no charge)\b/i, "free audit / preview offer"],
  [/\b(?:without (?:any )?obligation|no obligation|no strings attached)\b/i, "'no obligation' wording"],
  [/\b(?:grow your (?:business|clinic|practice)|more (?:clients|patients|leads|customers|bookings)|lead generation|increase your (?:bookings|revenue|sales|traffic|visibility)|guaranteed (?:results|rankings|leads))\b/i, "promises more patients / leads"],
  [/\b(?:i(?:'ve| have) been (?:building|helping|working)|i(?:'m| am) (?:a )?(?:freelance|seo|marketing|designer)|(?:i|we) (?:help|specialis\w*|specializ\w*|build|offer|provide)\b[^.?!\n]{0,40}\b(?:clinics?|businesses|practices|owners|websites|services)|our (?:agency|company|studio)|my (?:agency|company|studio)|we(?:'ve| have) helped)\b/i, "describes their own services"],
  [/\b(?:i (?:took|had) a (?:close )?look at your (?:web ?)?site|i (?:came across|noticed|found|spotted) (?:an? |some )?(?:small |smaller |minor )?(?:errors?|issues?|problems?|mistakes?) (?:on|with|in) your|your (?:web ?)?site (?:has|is missing|needs|could)|quick question (?:about|regarding) your)\b/i, "'I looked at your website' opener"],
  [/\b(?:partnership|collaborat(?:e|ion)|sponsored (?:post|content)|guest post|advertis(?:e|ing) (?:with|on)|affiliate)\b/i, "partnership / advertising wording"],
];

const SCAM_WORDS = /\b(?:crypto|bitcoin|forex|casino|viagra|business loan|loan offer|investment opportunity)\b/i;

const OPT_OUT =
  /\bunsubscribe\b|\breply (?:with )?["“']?(?:stop|no|unsubscribe)\b|\bopt[- ]?out\b|if this isn'?t of interest/i;

const LINK =
  /\b(?:https?:\/\/|www\.)\S+|\b[a-z0-9][a-z0-9-]*\.(?:com|net|org|io|eu|ai|app|dev|agency|studio|digital|online|site|biz|info|xyz|co\.uk|de|fr|nl|es|it|pl|ro)\b/i;

const FOREIGN_NUMBER = /(?<![\w+])\+(?!44)\d{1,3}[\s\d-]{7,}/;

const BUSINESS_WORDS = /(studio|agency|seo|digital|marketing|media|web|webdesign|solutions|systems|consult|growth|leads|labs)/i;

/** Digits only, with +44 / 0044 turned into a leading 0: "+44 7700 900123" -> "07700900123". */
export function normalisePhone(phone: string): string {
  let digits = phone.replace(/[^\d+]/g, "");
  if (digits.startsWith("+44")) digits = "0" + digits.slice(3);
  else if (digits.startsWith("0044")) digits = "0" + digits.slice(4);
  return digits.replace(/\D/g, "");
}

/**
 * Document ids for the owner's blocklist (`blockedSenders` collection):
 * one per email address and one per phone number. Safe as Firestore ids.
 */
export function senderKeys(input: { email?: string; phone?: string }): string[] {
  const keys: string[] = [];
  const email = (input.email ?? "").trim().toLowerCase();
  if (email) keys.push(`email:${email.replaceAll("/", "%2F")}`);
  const phone = normalisePhone(input.phone ?? "");
  if (phone.length >= 7) keys.push(`phone:${phone}`);
  return keys;
}

function distinct(text: string, re: RegExp): number {
  return new Set((text.match(re) ?? []).map((w) => w.toLowerCase())).size;
}

export function scoreSubmission(input: SpamInput): SpamVerdict {
  const message = (input.message ?? "").trim();
  const email = (input.email ?? "").trim().toLowerCase();
  const name = (input.name ?? "").trim();
  const phone = normalisePhone(input.phone ?? "");

  let score = 0;
  const reasons: string[] = [];
  const add = (points: number, reason: string) => {
    score += points;
    reasons.push(reason);
  };

  // Look for links outside email addresses and outside the practice's own address.
  const withoutEmails = message.replace(EMAIL_ADDRESS, " ").replace(OWN_DOMAIN, " ");
  if (LINK.test(withoutEmails)) add(2, "link in the message");

  const otherEmails = (message.match(EMAIL_ADDRESS) ?? []).filter((e) => e.toLowerCase() !== email);
  if (otherEmails.length > 0) add(1, "another email address in the message");

  if (OPT_OUT.test(message)) add(4, "'unsubscribe' / 'reply STOP' wording");

  const pitchHits = PITCH_PATTERNS.filter(([re]) => re.test(message));
  if (pitchHits.length > 0) {
    const points = Math.min(pitchHits.length * 2, 6);
    add(points, `sales wording (${pitchHits.slice(0, 3).map(([, why]) => why).join("; ")})`);
  }

  if (SCAM_WORDS.test(message)) add(4, "scam-style wording");

  if (FOREIGN_NUMBER.test(message)) add(2, "overseas phone number in the message");

  const domain = email.split("@")[1] ?? "";
  if (domain && BUSINESS_WORDS.test(domain.split(".")[0])) add(2, "business-sounding email address");
  if (BUSINESS_WORDS.test(name) && /\b(studio|agency|seo|digital|marketing|media|solutions|systems)\b/i.test(name)) {
    add(2, "company-style name");
  }

  if (phone.startsWith("076") || phone.startsWith("070") || phone.startsWith("00")) {
    add(2, "phone number is not a normal UK number");
  }

  if (/\b(?:dear (?:team|sir|madam|owner)|to whom it may concern)\b/i.test(message)) {
    add(1, "mass-mail style greeting");
  }

  if (message.length > 900) add(1, "very long message");

  // A real patient talks about a symptom or body part; a seller almost never does.
  const healthWords = distinct(message, HEALTH_WORDS);
  if (healthWords >= 2) {
    score -= 4;
  } else if (healthWords === 1) {
    score -= 2;
  } else if (message.length >= 200) {
    add(1, "no mention of any symptom or condition");
  }

  score = Math.max(0, score);
  const level: SpamLevel = score >= HOLD_AT ? "held" : score >= BORDERLINE_AT ? "borderline" : "ok";
  return { score, level, reasons };
}
