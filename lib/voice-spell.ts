/**
 * Reading a phone number or postcode back without live speech: every digit and letter is
 * recorded once (public/voice, lib/voice-manifest.json) and played one after another with
 * a short pause between the two halves, so it is instant, natural and free.
 */

/** 0 is said "oh", as people say phone numbers in the UK. */
export const DIGIT_WORDS = ["oh", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"] as const;

/** Letters as they sound, so a single recorded word is never read as a word ("A" as "uh"). */
export const LETTER_WORDS: Record<string, string> = {
  a: "ay", b: "bee", c: "see", d: "dee", e: "ee", f: "eff", g: "gee", h: "aitch", i: "eye", j: "jay", k: "kay", l: "el", m: "em",
  n: "en", o: "oh", p: "pee", q: "queue", r: "ar", s: "ess", t: "tee", u: "you", v: "vee", w: "double you", x: "ex", y: "why", z: "zed",
};

/** The recorded words that start a read-back, before the digits or letters. */
export const HEARD_CLIP = "I heard";

/** A short pause marker between the two halves of a number or postcode. */
export const PAUSE = "|";

/** Every line that has to be recorded for read-backs. */
export function spellClipLines(): string[] {
  return Array.from(new Set([HEARD_CLIP, ...DIGIT_WORDS, ...Object.values(LETTER_WORDS)]));
}

/**
 * "07700 900123" -> ["I heard", "oh", "seven", ..., "|", "nine", ...]; "G72 8FE" -> letters and digits.
 * null when the value holds anything that cannot be spelled this way.
 */
export function readBackSequence(value: string): string[] | null {
  const groups = value.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (groups.length === 0) return null;
  const out: string[] = [HEARD_CLIP];
  for (let g = 0; g < groups.length; g++) {
    if (g > 0) out.push(PAUSE);
    for (const ch of groups[g]) {
      if (/[0-9]/.test(ch)) out.push(DIGIT_WORDS[Number(ch)]);
      else if (LETTER_WORDS[ch]) out.push(LETTER_WORDS[ch]);
      else return null;
    }
  }
  return out;
}
