import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const runMock = vi.fn();
let aiAvailable = true;
vi.mock("@opennextjs/cloudflare", () => ({
  getCloudflareContext: () => {
    if (!aiAvailable) throw new Error("no cloudflare context");
    return { env: { AI: { run: runMock } } };
  },
}));

import { POST } from "@/app/api/voice/speak/route";
import { resetRateLimitMemory } from "@/lib/rate-limit";
import { captionWords, sentenceOffsets, spokenText, splitSentences, wordState } from "@/lib/voice-tts";

const req = (body: unknown) =>
  new Request("http://localhost/api/voice/speak", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });

describe("POST /api/voice/speak", () => {
  beforeEach(() => {
    resetRateLimitMemory();
    runMock.mockReset();
    aiAvailable = true;
    process.env.NEXT_PUBLIC_VOICE_ASSISTANT = "1";
  });
  afterEach(() => {
    delete process.env.NEXT_PUBLIC_VOICE_ASSISTANT;
  });

  it("does not exist on builds without the voice flag", async () => {
    delete process.env.NEXT_PUBLIC_VOICE_ASSISTANT;
    expect((await POST(req({ text: "Hello" }))).status).toBe(404);
    expect(runMock).not.toHaveBeenCalled();
  });

  it("rejects empty and over-long text without calling the model", async () => {
    expect((await POST(req({ text: "" }))).status).toBe(400);
    expect((await POST(req({ text: "x".repeat(400) }))).status).toBe(400);
    expect((await POST(req({}))).status).toBe(400);
    expect(runMock).not.toHaveBeenCalled();
  });

  it("speaks the line with the chosen British voice and returns the audio", async () => {
    runMock.mockResolvedValueOnce(new Response(new Uint8Array([1, 2, 3]), { status: 200 }));
    const res = await POST(req({ text: "I heard Jane Smith." }));
    expect(res.status).toBe(200);
    expect(res.headers.get("Content-Type")).toBe("audio/wav");
    expect(new Uint8Array(await res.arrayBuffer())).toEqual(new Uint8Array([1, 2, 3]));
    expect(runMock).toHaveBeenCalledWith(
      "@cf/deepgram/aura-2-en",
      { text: "I heard Jane Smith.", speaker: "draco", encoding: "linear16", container: "wav", sample_rate: 24000 },
      { returnRawResponse: true },
    );
  });

  it("says the brand as three words", async () => {
    runMock.mockResolvedValueOnce(new Response(new Uint8Array([1]), { status: 200 }));
    await POST(req({ text: "Hi, I'm the PhysioOnClick assistant." }));
    expect(runMock.mock.calls[0][1].text).toBe("Hi, I'm the Physio On Click assistant.");
  });

  it("answers 503 when the daily allowance is used up, so the dialog uses the device voice", async () => {
    runMock.mockRejectedValueOnce(new Error("4006: you have used up your daily free allocation"));
    expect((await POST(req({ text: "Hello" }))).status).toBe(503);
  });

  it("answers 503 when the AI connection does not exist (local dev, prod)", async () => {
    aiAvailable = false;
    expect((await POST(req({ text: "Hello" }))).status).toBe(503);
  });
});

describe("voice-tts helpers", () => {
  it("spells the brand out and turns a slash into 'or'", () => {
    expect(spokenText("PhysioOnClick")).toBe("Physio On Click");
    expect(spokenText("Back / neck pain")).toBe("Back or neck pain");
  });
  it("splits sentences and finds where each starts in the line", () => {
    const text = "Thank you. I'm sorry you're dealing with that. How soon?";
    const sentences = splitSentences(text);
    expect(sentences).toEqual(["Thank you.", "I'm sorry you're dealing with that.", "How soon?"]);
    expect(sentenceOffsets(text, sentences)).toEqual([0, 11, 47]);
  });
  it("marks words spoken, being spoken, and still to come", () => {
    const words = captionWords("Hi there friend");
    expect(words.map((w) => w.word)).toEqual(["Hi", "there", "friend"]);
    expect(words.map((w) => wordState(w, 4))).toEqual(["done", "now", "next"]);
    expect(words.map((w) => wordState(w, 0))).toEqual(["now", "next", "next"]);
    expect(words.map((w) => wordState(w, 15))).toEqual(["done", "done", "done"]);
  });
});

describe("weightedChars", () => {
  it("starts at 0, ends at the end, and never goes backwards", async () => {
    const { weightedChars } = await import("@/lib/voice-tts");
    const s = "Hello there, how are you today?";
    expect(weightedChars(s, 0)).toBe(0);
    expect(weightedChars(s, 1)).toBeGreaterThanOrEqual(s.length - 1);
    let last = -1;
    for (let f = 0; f <= 1; f += 0.05) {
      const c = weightedChars(s, f);
      expect(c).toBeGreaterThanOrEqual(last);
      last = c;
    }
  });
  it("lingers at a comma: the word before it is still current a little longer", async () => {
    const { weightedChars } = await import("@/lib/voice-tts");
    expect(weightedChars("Hello there, how are you", 0.3)).toBeLessThanOrEqual("Hello there,".length);
  });
});
