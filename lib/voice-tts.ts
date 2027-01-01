/**
 * Helpers for the voice request assistant's spoken lines.
 *
 * Most lines never change, so they are recorded once and stored as files
 * (public/voice, listed in lib/voice-manifest.json). The few that do change,
 * such as reading a name back, are spoken live by Cloudflare Workers AI
 * (Deepgram Aura, free daily allowance). If that is unavailable, the dialog
 * uses the device's own voice.
 */

export const TTS_MODEL = "@cf/deepgram/aura-2-en";
/** Chosen by the owner from samples: Aura 2 "Draco", a British male voice. */
export const TTS_SPEAKER = "draco";
export const TTS_MAX_CHARS = 320;

/** What is actually sent to the voice: the brand said as three words, and "Back / neck" as "Back or neck". */
export function spokenText(text: string): string {
  return text.replace(/PhysioOnClick/g, "Physio On Click").replace(/\s*\/\s*/g, " or ");
}

/** Splits a spoken line into sentences so the first can play while the rest are still being made. */
export function splitSentences(text: string): string[] {
  return text.match(/[^.!?]+[.!?]*/g)?.map((s) => s.trim()).filter(Boolean) ?? [text];
}

/**
 * Where each sentence of a line starts inside the line, so the caption can be
 * highlighted word by word as each sentence is spoken.
 */
export function sentenceOffsets(text: string, sentences: readonly string[]): number[] {
  const offsets: number[] = [];
  let from = 0;
  for (const s of sentences) {
    const at = text.indexOf(s, from);
    offsets.push(at === -1 ? from : at);
    from = (at === -1 ? from : at) + s.length;
  }
  return offsets;
}

/** The words of a caption with where each starts and ends, for highlighting. */
export function captionWords(text: string): Array<{ word: string; start: number; end: number }> {
  const out: Array<{ word: string; start: number; end: number }> = [];
  const re = /\S+/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) out.push({ word: m[0], start: m.index, end: m.index + m[0].length });
  return out;
}

export type WordState = "done" | "now" | "next";

/** Which words have been spoken: `upTo` is how many characters of the caption are done. */
export function wordState(word: { start: number; end: number }, upTo: number): WordState {
  if (word.end <= upTo) return "done";
  if (word.start <= upTo) return "now";
  return "next";
}

/**
 * How far into a sentence the voice is, as a character position, when it is `fraction` of the way through
 * its audio. Speech is not even: it lingers on long words and pauses at commas, so each word is weighted
 * by its length plus a pause after a comma, which keeps the highlighted word with the voice.
 */
export function weightedChars(sentence: string, fraction: number): number {
  const f = Math.min(Math.max(fraction, 0), 1);
  const words = captionWords(sentence);
  if (words.length === 0) return 0;
  const weight = (w: { word: string }) => w.word.replace(/[^\p{L}\p{N}']/gu, "").length + 1 + (/[,;:]$/.test(w.word) ? 4 : 0);
  const total = words.reduce((sum, w) => sum + weight(w), 0);
  let target = f * total;
  for (const w of words) {
    const wt = weight(w);
    if (target <= wt) return Math.round(w.start + (target / wt) * (w.end - w.start));
    target -= wt;
  }
  return sentence.length;
}
