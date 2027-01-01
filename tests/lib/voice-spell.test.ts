import { describe, expect, it } from "vitest";

import { DIGIT_WORDS, HEARD_CLIP, LETTER_WORDS, PAUSE, readBackSequence, spellClipLines } from "@/lib/voice-spell";

describe("readBackSequence", () => {
  it("spells a phone number digit by digit with a pause between the halves", () => {
    expect(readBackSequence("07700 900123")).toEqual([
      HEARD_CLIP, "oh", "seven", "seven", "oh", "oh", PAUSE, "nine", "oh", "oh", "one", "two", "three",
    ]);
  });
  it("spells a postcode with letters and digits", () => {
    expect(readBackSequence("G72 8FE")).toEqual([HEARD_CLIP, "gee", "seven", "two", PAUSE, "eight", "eff", "ee"]);
  });
  it("gives up on anything that cannot be spelled", () => {
    expect(readBackSequence("")).toBeNull();
    expect(readBackSequence("07700-900123")).toBeNull();
  });
  it("lists every clip to record once, and covers every digit and letter", () => {
    const lines = spellClipLines();
    expect(new Set(lines).size).toBe(lines.length);
    for (const w of [...DIGIT_WORDS, ...Object.values(LETTER_WORDS)]) expect(lines).toContain(w);
    expect(lines).toContain(HEARD_CLIP);
  });
});
