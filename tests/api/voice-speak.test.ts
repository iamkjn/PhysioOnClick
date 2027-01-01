import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { POST } from "@/app/api/voice/speak/route";
import { resetRateLimitMemory } from "@/lib/rate-limit";
import { containsPersonal, pcmToWav, splitSentences, ttsPrompt } from "@/lib/voice-tts";

const fetchMock = vi.fn();
const req = (body: unknown) =>
  new Request("http://localhost/api/voice/speak", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
const audio = (mimeType: string, bytes = [1, 2, 3, 4]) => ({
  ok: true,
  json: async () => ({ candidates: [{ content: { parts: [{ inlineData: { mimeType, data: btoa(String.fromCharCode(...bytes)) } }] } }] }),
});

describe("POST /api/voice/speak", () => {
  beforeEach(() => {
    resetRateLimitMemory();
    fetchMock.mockReset();
    vi.stubGlobal("fetch", fetchMock);
    process.env.NEXT_PUBLIC_VOICE_ASSISTANT = "1";
    process.env.GEMINI_API_KEY = "test-key";
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    delete process.env.NEXT_PUBLIC_VOICE_ASSISTANT;
    delete process.env.GEMINI_API_KEY;
  });

  it("does not exist on builds without the voice flag", async () => {
    delete process.env.NEXT_PUBLIC_VOICE_ASSISTANT;
    expect((await POST(req({ text: "Hello" }))).status).toBe(404);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("rejects empty and over-long text without calling Gemini", async () => {
    expect((await POST(req({ text: "" }))).status).toBe(400);
    expect((await POST(req({ text: "x".repeat(400) }))).status).toBe(400);
    expect((await POST(req({}))).status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("returns WAV audio and sends the tagged prompt with the API key in a header", async () => {
    fetchMock.mockResolvedValueOnce(audio("audio/wav"));
    const res = await POST(req({ text: "Hi, I'm the PhysioOnClick assistant." }));
    expect(res.status).toBe(200);
    expect(res.headers.get("Content-Type")).toBe("audio/wav");
    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).not.toContain("test-key");
    expect(init.headers["x-goog-api-key"]).toBe("test-key");
    const sent = JSON.parse(init.body as string);
    expect(sent.contents[0].parts[0].text).toBe("[British accent, warm, calm] Hi, I'm the Physio On Click assistant.");
  });

  it("wraps raw PCM in a WAV header", async () => {
    fetchMock.mockResolvedValueOnce(audio("audio/l16; rate=24000; channels=1"));
    const res = await POST(req({ text: "Hello" }));
    const bytes = new Uint8Array(await res.arrayBuffer());
    expect(String.fromCharCode(...bytes.slice(0, 4))).toBe("RIFF");
    expect(bytes.length).toBe(44 + 4);
  });

  it("tries the next model when one is over quota", async () => {
    fetchMock.mockResolvedValueOnce({ ok: false, status: 429 }).mockResolvedValueOnce(audio("audio/wav"));
    const res = await POST(req({ text: "Hello" }));
    expect(res.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(String(fetchMock.mock.calls[0][0])).not.toBe(String(fetchMock.mock.calls[1][0]));
  });

  it("answers 503 when every model fails, so the dialog uses the device voice", async () => {
    fetchMock.mockResolvedValue({ ok: false, status: 429 });
    expect((await POST(req({ text: "Hello" }))).status).toBe(503);
  });

  it("answers 503 when no key is set", async () => {
    delete process.env.GEMINI_API_KEY;
    expect((await POST(req({ text: "Hello" }))).status).toBe(503);
  });
});

describe("voice-tts helpers", () => {
  it("builds a 44-byte WAV header", () => {
    const wav = pcmToWav(new Uint8Array([0, 0, 0, 0]), 24000);
    expect(wav.length).toBe(48);
    expect(new DataView(wav.buffer).getUint32(24, true)).toBe(24000);
  });
  it("prefixes the direction and spells the brand as three words", () => {
    expect(ttsPrompt("PhysioOnClick")).toBe("[British accent, warm, calm] Physio On Click");
  });
  it("splits sentences", () => {
    expect(splitSentences("Hi there. How are you? Fine!")).toEqual(["Hi there.", "How are you?", "Fine!"]);
  });
  it("spots lines that repeat what the patient told us", () => {
    const personal = ["Jane Smith", "Jane", "G 7 2, 8 F E", ""];
    expect(containsPersonal("I heard Jane Smith.", personal)).toBe(true);
    expect(containsPersonal("Nice to meet you, jane.", personal)).toBe(true);
    expect(containsPersonal("First, what is your full name?", personal)).toBe(false);
  });
});
