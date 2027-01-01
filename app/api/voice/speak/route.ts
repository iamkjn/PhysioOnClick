import { NextResponse } from "next/server";

import { clientIp, isRateLimited } from "@/lib/rate-limit";
import { base64ToBytes, pcmToWav, TTS_MAX_CHARS, TTS_MODELS, TTS_VOICE, ttsPrompt } from "@/lib/voice-tts";

/**
 * Speaks one short line in a natural Gemini voice for the voice request
 * assistant. Only on builds with NEXT_PUBLIC_VOICE_ASSISTANT=1 (dev for now).
 * The dialog falls back to the device's own voice on any non-200 answer.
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

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return NextResponse.json({ error: "Voice is not configured." }, { status: 503 });

  for (const model of TTS_MODELS) {
    try {
      const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: "POST",
        headers: { "x-goog-api-key": apiKey, "Content-Type": "application/json" },
        signal: AbortSignal.timeout(12_000),
        body: JSON.stringify({
          contents: [{ parts: [{ text: ttsPrompt(text) }] }],
          generationConfig: {
            responseModalities: ["AUDIO"],
            speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: TTS_VOICE } } },
          },
        }),
      });
      if (!res.ok) {
        // Quota or overload on this model: try the next one.
        console.warn("[voice-speak]", model, res.status);
        continue;
      }
      const json = (await res.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ inlineData?: { mimeType?: string; data?: string } }> } }>;
      };
      const inline = json.candidates?.[0]?.content?.parts?.find((p) => p.inlineData?.data)?.inlineData;
      if (!inline?.data) continue;
      let bytes = base64ToBytes(inline.data);
      const mime = (inline.mimeType ?? "").toLowerCase();
      if (!mime.includes("wav")) {
        const rate = Number(/rate=(\d+)/.exec(mime)?.[1] ?? 24000);
        bytes = pcmToWav(bytes, rate);
      }
      return new Response(bytes as unknown as BodyInit, {
        status: 200,
        headers: { "Content-Type": "audio/wav", "Cache-Control": "private, max-age=3600" },
      });
    } catch (error) {
      console.warn("[voice-speak]", model, "failed", error instanceof Error ? error.message : error);
    }
  }
  return NextResponse.json({ error: "Voice unavailable." }, { status: 503 });
}
