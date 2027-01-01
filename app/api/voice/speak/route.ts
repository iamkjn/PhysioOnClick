import { getCloudflareContext } from "@opennextjs/cloudflare";
import { NextResponse } from "next/server";

import { clientIp, isRateLimited } from "@/lib/rate-limit";
import { spokenText, TTS_MAX_CHARS, TTS_MODEL, TTS_SPEAKER } from "@/lib/voice-tts";

type AiBinding = {
  run(model: string, input: Record<string, unknown>, options?: Record<string, unknown>): Promise<Response>;
};

/**
 * Speaks one short line for the voice request assistant, with Cloudflare Workers
 * AI (Deepgram Aura, free daily allowance, no data kept). Only on builds with
 * NEXT_PUBLIC_VOICE_ASSISTANT=1 (dev for now). The dialog falls back to the
 * device's own voice on any non-200 answer, including when the daily allowance
 * is used up.
 */
export async function POST(request: Request) {
  if (process.env.NEXT_PUBLIC_VOICE_ASSISTANT !== "1") return NextResponse.json({ error: "Not found" }, { status: 404 });

  // Shares the address-lookup limiter (30 a minute per visitor): a whole conversation is about 30 short lines.
  if (await isRateLimited("ADDRESS_RATE_LIMITER", clientIp(request))) {
    return NextResponse.json({ error: "Too many requests." }, { status: 429 });
  }

  let body: { text?: unknown };
  try {
    body = (await request.json()) as { text?: unknown };
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }
  const text = typeof body.text === "string" ? body.text.trim() : "";
  if (!text || text.length > TTS_MAX_CHARS) return NextResponse.json({ error: "Text must be 1 to 320 characters." }, { status: 400 });

  let ai: AiBinding | undefined;
  try {
    ai = (getCloudflareContext().env as { AI?: AiBinding }).AI;
  } catch {
    ai = undefined;
  }
  if (!ai) return NextResponse.json({ error: "Voice is not available here." }, { status: 503 });

  try {
    const res = await ai.run(
      TTS_MODEL,
      { text: spokenText(text), speaker: TTS_SPEAKER, encoding: "linear16", container: "wav", sample_rate: 24000 },
      { returnRawResponse: true },
    );
    if (!res.ok || !res.body) {
      console.warn("[voice-speak] Workers AI answered", res.status);
      return NextResponse.json({ error: "Voice unavailable." }, { status: 503 });
    }
    return new Response(res.body, {
      status: 200,
      headers: { "Content-Type": "audio/wav", "Cache-Control": "private, max-age=3600" },
    });
  } catch (error) {
    // Includes the free daily allowance running out.
    console.warn("[voice-speak] failed", error instanceof Error ? error.message : error);
    return NextResponse.json({ error: "Voice unavailable." }, { status: 503 });
  }
}
