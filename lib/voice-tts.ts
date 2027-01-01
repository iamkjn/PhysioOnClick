/**
 * Pure helpers for the Gemini voice used by the voice request assistant.
 * The route (app/api/voice/speak/route.ts) calls Gemini's speech models; the
 * dialog falls back to the device's own voice whenever Gemini is unavailable.
 */

/** Tried in order. The lite model has the smallest free quota, so it goes last. */
export const TTS_MODELS = ["gemini-3.8-flash-tts", "gemini-3.1-flash-tts-preview", "gemini-3.8-flash-lite-tts"] as const;

/** A warm Gemini voice. The accent and tone come from the bracketed direction below. */
export const TTS_VOICE = "Sulafat";

export const TTS_MAX_CHARS = 320;

/**
 * Gemini speech models read plain instructions aloud, but treat a bracketed tag
 * as a direction (checked by transcribing the audio). "PhysioOnClick" is spelt
 * out so it is said as three words.
 */
export function ttsPrompt(text: string): string {
  const spoken = text.replace(/PhysioOnClick/g, "Physio On Click").replace(/\s*\/\s*/g, " or ");
  return `[British accent, warm, calm] ${spoken}`;
}

/** Wraps raw 16-bit mono PCM (what some Gemini models return) in a WAV header so any browser can play it. */
export function pcmToWav(pcm: Uint8Array, sampleRate = 24000): Uint8Array {
  const header = new ArrayBuffer(44);
  const v = new DataView(header);
  const write = (offset: number, s: string) => [...s].forEach((c, i) => v.setUint8(offset + i, c.charCodeAt(0)));
  write(0, "RIFF");
  v.setUint32(4, 36 + pcm.length, true);
  write(8, "WAVE");
  write(12, "fmt ");
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true); // PCM
  v.setUint16(22, 1, true); // mono
  v.setUint32(24, sampleRate, true);
  v.setUint32(28, sampleRate * 2, true);
  v.setUint16(32, 2, true);
  v.setUint16(34, 16, true);
  write(36, "data");
  v.setUint32(40, pcm.length, true);
  const out = new Uint8Array(44 + pcm.length);
  out.set(new Uint8Array(header), 0);
  out.set(pcm, 44);
  return out;
}

export function base64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

/** Splits a spoken line into sentences so the first can start playing while the rest are still being made. */
export function splitSentences(text: string): string[] {
  return text.match(/[^.!?]+[.!?]*/g)?.map((s) => s.trim()).filter(Boolean) ?? [text];
}

/**
 * True when the text says something the patient told us (name, phone, postcode).
 * Those lines stay on the device's own voice so personal details are not sent
 * to Gemini just to be spoken back.
 */
export function containsPersonal(text: string, personal: readonly string[]): boolean {
  const t = text.toLowerCase();
  return personal.some((p) => p.trim().length >= 2 && t.includes(p.trim().toLowerCase()));
}
