/**
 * Voice assistant for "Request an appointment". It is a fixed script, not a
 * free-form AI: it asks one question at a time, reads the answer back and only
 * moves on when the patient says yes. The send goes through the same
 * /api/visit-request route as the form, so the practice gets the same
 * Enquiries entry and alert email.
 *
 * This file is the pure part (no browser APIs): turning what was said into a
 * name, phone number, postcode or choice, and deciding yes / no. The speaking
 * and listening live in components/voice-request-assistant.tsx.
 */
import { isCoveredPostcode } from "@/lib/home-visit-area";
import { normalisePostcode } from "@/lib/home-visit";
import { UK_PHONE_RE, validateName } from "@/lib/validation";
import { URGENCY_OPTIONS, VISIT_CONCERNS } from "@/lib/visit-request";

/** Off unless the build sets it: .env.development only, never .env.production. */
export const VOICE_ASSISTANT_ENABLED = process.env.NEXT_PUBLIC_VOICE_ASSISTANT === "1";

/** Channel label sent with the request, so admin can tell voice requests apart. */
export const VOICE_CHANNEL_VIA = "voice";

export type VoiceStep = "hello" | "name" | "phone" | "postcode" | "concern" | "urgency" | "consent" | "sending" | "done";

/** The order the assistant asks things in. */
export const VOICE_STEPS: readonly VoiceStep[] = ["name", "phone", "postcode", "concern", "urgency", "consent"];

export type VoiceAnswers = {
  name: string;
  phone: string;
  postcode: string;
  concern: string;
  urgency: string;
  /** Everything the patient said about what is wrong, in their own words. */
  note: string;
  /** "video" when the postcode is outside the home-visit area and they chose an online video assessment instead. */
  visit?: "" | "home" | "video";
};

export const EMPTY_VOICE_ANSWERS: VoiceAnswers = { name: "", phone: "", postcode: "", concern: "", urgency: "", note: "" };

/** Read out and shown before the patient agrees. Same three agreements as the form. */
export const VOICE_CONSENTS = [
  "You agree to our terms and cancellation policy.",
  "You have read our privacy policy, which explains how your information, including health information, is used to provide your care.",
  "You ask for your appointment to take place within 14 days if that suits, and understand that once it has taken place you can't cancel it.",
] as const;

const DIGIT_WORDS: Record<string, string> = {
  zero: "0", oh: "0", o: "0", nought: "0", naught: "0",
  one: "1", two: "2", three: "3", four: "4", five: "5",
  six: "6", seven: "7", eight: "8", nine: "9",
  // Speech recognisers often hear these instead.
  won: "1", to: "2", too: "2", for: "4", fore: "4", ate: "8",
};

const MULTIPLIERS: Record<string, number> = { double: 2, triple: 3, treble: 3 };

/** "oh seven double one two" / "07 123 456" -> "071123456"-style digits. */
export function spokenToDigits(text: string): string {
  const tokens = text.toLowerCase().replace(/[^a-z0-9+\s]/g, " ").split(/\s+/).filter(Boolean);
  let out = "";
  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i];
    const times = MULTIPLIERS[token];
    if (times) {
      const next = tokens[i + 1];
      const digit = next === undefined ? undefined : /^\d$/.test(next) ? next : DIGIT_WORDS[next];
      if (digit) {
        out += digit.repeat(times);
        i++;
      }
      continue;
    }
    if (/^\+?\d+$/.test(token)) out += token.replace("+", "");
    else if (DIGIT_WORDS[token]) out += DIGIT_WORDS[token];
  }
  return out;
}

/** A UK phone number from speech, in the same "07123 456789" shape the form accepts, or "". */
export function parseSpokenPhone(text: string): string {
  let digits = spokenToDigits(collapseRepeats(text));
  // International forms: "+44 7700 900123", "0044 7700...", "+44 (0) 7700...".
  if (digits.startsWith("0044")) digits = digits.slice(2);
  if (digits.startsWith("440")) digits = digits.slice(2);
  else if (digits.startsWith("44") && digits.length >= 12) digits = `0${digits.slice(2)}`;
  // Ten digits with the leading 0 left off (people often say "7700 900123"): add it for them.
  // It is read back for them to confirm before it is kept.
  if (digits.length === 10 && /^[1237]/.test(digits)) digits = `0${digits}`;
  if (!UK_PHONE_RE.test(digits)) return "";
  // Not a real number: the same digit over and over ("07777 777777").
  if (new Set(digits.slice(1)).size <= 2) return "";
  return digits.length === 11 ? `${digits.slice(0, 5)} ${digits.slice(5)}` : digits;
}

/** "07123 456789" -> "0 7 1 2 3, 4 5 6 7 8 9": read back slowly, in two chunks. */
export function phoneForSpeech(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  const cut = digits.length > 5 ? 5 : digits.length;
  const group = (s: string) => s.split("").join(" ");
  return [group(digits.slice(0, cut)), group(digits.slice(cut))].filter(Boolean).join(", ");
}

/** Words people say around a postcode that are not part of it. */
const POSTCODE_FILLER = new Set(["my", "postcode", "post", "code", "is", "its", "it's", "it", "the", "um", "uh", "er", "erm", "and", "that", "that's", "thats", "please", "yes", "yeah", "i", "live", "at", "in"]);

const LETTER_WORDS: Record<string, string> = {
  // Common mis-hearings of single letters, and the phonetic alphabet.
  gee: "g", jay: "j", kay: "k", why: "y", you: "u", are: "r", see: "c", sea: "c", bee: "b", tea: "t", pea: "p",
  alpha: "a", bravo: "b", charlie: "c", delta: "d", echo: "e", foxtrot: "f", golf: "g", hotel: "h", india: "i",
  juliet: "j", kilo: "k", lima: "l", mike: "m", november: "n", oscar: "o", papa: "p", quebec: "q", romeo: "r",
  sierra: "s", tango: "t", uniform: "u", victor: "v", whiskey: "w", xray: "x", yankee: "y", zulu: "z",
};

/** A full UK postcode from speech ("g seven two, eight f e" / "G72 8FE"), normalised, or "". */
export function parseSpokenPostcode(text: string): string {
  text = collapseRepeats(text);
  const tokens = text.toLowerCase().replace(/[^a-z0-9\s]/g, " ").split(/\s+/).filter((t) => t && !POSTCODE_FILLER.has(t));
  let compact = "";
  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i];
    const times = MULTIPLIERS[token];
    if (times) {
      const next = tokens[i + 1];
      const unit = next === undefined ? "" : DIGIT_WORDS[next] ?? LETTER_WORDS[next] ?? (next.length === 1 ? next : "");
      if (unit) {
        compact += unit.repeat(times);
        i++;
      }
      continue;
    }
    if (DIGIT_WORDS[token] && token.length > 1 && token !== "oh") compact += DIGIT_WORDS[token];
    else if (LETTER_WORDS[token]) compact += LETTER_WORDS[token];
    else if (/^[a-z0-9]+$/.test(token)) compact += token === "oh" ? "0" : token;
  }
  // "oh" and "o" are ambiguous in a postcode; a letter O never follows a
  // district number, so leave "o" alone and only map the spelled-out "oh".
  const postcode = normalisePostcode(compact.toUpperCase());
  return /^[A-Z]{1,2}\d[A-Z\d]? \d[A-Z]{2}$/.test(postcode) ? postcode : "";
}

/** "G72 8FE" -> "G, 7, 2, 8, F, E" for reading back. */
export function postcodeForSpeech(postcode: string): string {
  return postcode.replace(/\s+/g, "").split("").join(", ");
}

/**
 * Speech recognition on some phones (iPhone Safari) repeats what it heard, sometimes glued together:
 * "Krunal NayakKrunal Nayak". Collapses an exact repeat back to one copy.
 */
export function collapseRepeats(text: string): string {
  let t = text.replace(/\s+/g, " ").trim();
  for (let i = 0; i < 3; i++) {
    const m = /^([\s\S]{2,}?)\s*\1$/i.exec(t);
    if (!m) break;
    t = m[1].trim();
  }
  return t;
}

/** Where a name starts: after the last "my name is", "I'm", "call me" and so on. */
const NAME_MARK = /\b(?:(?:my|the)\s+(?:(?:full|first|last|whole)\s+)?name(?:\s+is|'s|s)?|name\s+is|(?:you\s+can\s+|they\s+)?call\s+me|this\s+is|i\s+am|i'm|im|it\s+is|it's|its)\b/gi;
const NAME_NOISE = /^(?:(?:hi|hello|hey|um+|uh+|er+m?|so|well|okay|ok|yes|yeah)\b[\s,]*)+/i;
const NAME_TAIL = /[\s,]*\b(?:thank you|thanks|please|yes|yeah)\b[\s.!?,]*$/i;

/** "my full name is my name is krunal nayak, thanks" -> "Krunal Nayak", or "" if it is not a usable name. */
export function parseSpokenName(text: string): string {
  let t = collapseRepeats(text);
  // "first name is Priya and last name is Shah"
  const split = /first\s+name(?:\s+is)?\s+([a-z'-]+).*?(?:last|sur)\s*name(?:\s+is)?\s+([a-z'-]+)/i.exec(t);
  if (split) t = `${split[1]} ${split[2]}`;
  let cut = 0;
  for (const m of t.matchAll(NAME_MARK)) cut = (m.index ?? 0) + m[0].length;
  t = t.slice(cut).trim().replace(NAME_NOISE, "").replace(NAME_TAIL, "");
  const stripped = t.replace(/[.!?,]+$/g, "").replace(/\s+/g, " ").trim();
  if (!stripped || /\d/.test(stripped) || stripped.split(" ").length > 5) return "";
  const name = stripped
    .split(" ")
    .map((w) => (w === w.toLowerCase() || w === w.toUpperCase() ? w.charAt(0).toUpperCase() + w.slice(1).toLowerCase() : w))
    .join(" ");
  return validateName(name) ? "" : name;
}

const NOTE_LEAD = /^(?:(?:um+|uh+|er+m?|so|well|okay|ok|yes|yeah|hi|hello)\b[\s,]*)*(?:(?:i\s+(?:have|had|got|need|want|am\s+having|am\s+suffering\s+from|am\s+dealing\s+with)|i've\s+got|i'm\s+having|i'm\s+suffering\s+from|it's|it\s+is|my\s+(?:issue|problem|concern)\s+is|the\s+(?:issue|problem)\s+is|it's\s+about|it\s+is\s+about)\s+(?:some\s+|a\s+|an\s+|help\s+with\s+)?)?/i;

/** Only what the person is describing, without "um, I have a ...": kept as a short note for the physio. */
export function cleanConcernNote(text: string): string {
  const t = collapseRepeats(text).replace(NOTE_LEAD, "").trim();
  return t ? t.charAt(0).toUpperCase() + t.slice(1) : collapseRepeats(text);
}

const YES = new Set(["yes", "yeah", "yep", "yup", "yea", "correct", "right", "ok", "okay", "sure", "agree", "agreed", "absolutely", "definitely", "confirm", "confirmed", "please", "go", "send", "fine", "perfect"]);
const NO = new Set(["no", "nope", "nah", "wrong", "incorrect", "not", "don't", "dont", "change", "again", "redo", "different", "disagree"]);

/** true = yes, false = no, null = could not tell (so ask again rather than guess). */
export function parseYesNo(text: string): boolean | null {
  const tokens = text.toLowerCase().replace(/[^a-z'\s]/g, " ").split(/\s+/).filter(Boolean);
  if (tokens.length === 0 || tokens.length > 8) return null;
  const yes = tokens.some((t) => YES.has(t));
  const no = tokens.some((t) => NO.has(t));
  if (yes && no) return null;
  if (yes) return true;
  if (no) return false;
  return null;
}

/**
 * Consent is the one answer that must never be guessed: only an explicit
 * agreement counts, and anything that also contains a refusal does not.
 */
export function parseSpokenConsent(text: string): boolean | null {
  const t = text.toLowerCase();
  if (/\b(don'?t|do not|not|never|no|nope|disagree)\b/.test(t)) return /\b(i )?(don'?t|do not) agree\b|\bno\b|\bnope\b|\bdisagree\b/.test(t) ? false : null;
  return /\b(i agree|agree|agreed|yes|yeah|yep|i do|i consent|consent)\b/.test(t) ? true : null;
}

const CONCERN_KEYWORDS: Array<[string, RegExp]> = [
  ["neuro", /stroke|parkinson|neuro|multiple sclerosis|\bms\b|paralys|brain/],
  ["post-surgery", /surgery|operation|replacement|post.?op|after (an? )?op|fracture|broken|cast/],
  ["falls", /\bfall|\bfell\b|balance|mobility|walking|unsteady|dizz/],
  ["sports", /sport|football|running|runner|gym|ligament|acl|sprain|strain|torn/],
  ["joint", /joint|arthritis|knee|hip|shoulder|elbow|wrist|ankle|osteo/],
  ["back-neck", /back|neck|spine|spinal|sciatica|disc|lumbar/],
  ["older", /elderly|older|my (mum|mother|dad|father|nan|gran|grandma|grandad)|parent/],
];

/** Best-fit condition tile for what was said; "other" when nothing matches. */
export function matchConcern(text: string): string {
  const t = text.toLowerCase();
  const hit = CONCERN_KEYWORDS.find(([, re]) => re.test(t));
  const id = hit ? hit[0] : "other";
  return VISIT_CONCERNS.some((c) => c.id === id) ? id : "other";
}

/** "asap" / "week" / "flexible", or "" when it could not be told. */
export function matchUrgency(text: string): string {
  const t = text.toLowerCase();
  let id = "";
  if (/as soon|asap|urgent|today|tomorrow|straight away|right away|quickly|immediately|soonest|1 or 2 days|couple of days/.test(t)) id = "asap";
  else if (/flexible|any ?time|whenever|no rush|not urgent|don'?t mind|doesn'?t matter|anytime|next month|later/.test(t)) id = "flexible";
  else if (/this week|few days|week|soon/.test(t)) id = "week";
  return URGENCY_OPTIONS.some((u) => u.id === id) ? id : "";
}

/** Global phrases that work at any step. */
export type VoiceCommand = "repeat" | "back" | "restart" | "stop" | null;
export function parseCommand(text: string): VoiceCommand {
  const t = text.toLowerCase().trim();
  if (/^(stop|cancel|quit|exit|goodbye|bye|never ?mind)\b/.test(t)) return "stop";
  if (/\b(start over|start again|restart|from the beginning)\b/.test(t)) return "restart";
  if (/\b(go back|previous|back one)\b/.test(t)) return "back";
  if (/\b(repeat|say that again|say again|pardon|what was that|sorry what)\b/.test(t)) return "repeat";
  return null;
}

/**
 * Words that mean this is not a booking: the assistant stops and says to call
 * 999 / NHS 24 (same advice as the bottom of the request page). Kept narrow on
 * purpose: "my mum had a stroke" is a normal request, "she is having a stroke
 * now" is not.
 */
export function isEmergencyText(text: string): boolean {
  return /chest pain|can'?t breathe|cannot breathe|not breathing|struggling to breathe|unconscious|unresponsive|severe bleeding|bleeding heavily|\b999\b|ambulance|emergency|having a (stroke|heart attack)|suicid|end my life|kill myself/i.test(text);
}

/** What the patient's answers say about whether we can reach them. */
export function postcodeCovered(postcode: string): boolean {
  return isCoveredPostcode(postcode);
}

/** The body sent to /api/visit-request. Mirrors what the full form sends. */
export function buildVoiceRequestBody(answers: VoiceAnswers, extra: { channel: string; partialId?: string }) {
  const video = answers.visit === "video";
  const note = answers.note.trim().slice(0, 500);
  return {
    quick: false,
    visitType: video ? ("video" as const) : ("home" as const),
    name: answers.name,
    phone: answers.phone,
    email: "",
    postcode: answers.postcode,
    town: "",
    concern: answers.concern,
    urgency: answers.urgency,
    gender: "not-said",
    dateOfBirth: "",
    preferredDate: "",
    preferredTime: "",
    emergencyName: "",
    emergencyPhone: "",
    times: [] as string[],
    note: `${video ? "Outside the home-visit area: asked for an online video assessment. " : ""}${note ? `Said by voice: ${note}` : "Request made with the voice assistant."}`.slice(0, 500),
    consent: true,
    via: VOICE_CHANNEL_VIA,
    channel: extra.channel,
    ...(extra.partialId ? { partialId: extra.partialId } : {}),
  };
}

type VoiceLike = { name: string; lang: string; localService?: boolean };

/**
 * Picks the most natural-sounding English voice the device has. Browsers list
 * robotic voices next to good ones, so each is scored: British English first,
 * then "Natural / Neural / Online / Premium / Enhanced" (the newest, human-like
 * voices on Edge, Chrome, Windows and Apple devices), with novelty voices ruled out.
 */
export function voiceScore(v: VoiceLike): number {
  const lang = v.lang.replace("_", "-");
  if (!/^en/i.test(lang)) return -1000;
  let score = 0;
  if (/^en-GB$/i.test(lang)) score += 30;
  else if (/^en-(IE|AU|NZ|ZA|IN)$/i.test(lang)) score += 12;
  else if (/^en-US$/i.test(lang)) score += 8;
  if (/natural|neural|online/i.test(v.name)) score += 60;
  if (/premium|enhanced|siri/i.test(v.name)) score += 45;
  if (/google uk english female/i.test(v.name)) score += 35;
  if (/\b(sonia|libby|maisie|serena|stephanie|kate|martha|fiona|moira|samantha|karen)\b/i.test(v.name)) score += 22;
  if (/\b(ryan|thomas|daniel|oliver|arthur|male)\b/i.test(v.name) && !/female/i.test(v.name)) score -= 6;
  if (/compact|novelty|fred|albert|bad news|bahh|bells|boing|bubbles|cellos|good news|jester|junior|organ|ralph|superstar|trinoids|whisper|wobble|zarvox|deranged|hysterical|pipe/i.test(v.name)) score -= 200;
  if (v.localService) score += 3;
  return score;
}

export function pickBestVoice<T extends VoiceLike>(voices: readonly T[]): T | null {
  let best: T | null = null;
  let bestScore = -Infinity;
  for (const v of voices) {
    const sc = voiceScore(v);
    if (sc > bestScore) {
      best = v;
      bestScore = sc;
    }
  }
  return best && bestScore > -1000 ? best : null;
}
