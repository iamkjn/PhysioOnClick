"use client";

import Link from "next/link";
import { ChevronRight, Keyboard, Mic, MicOff, RotateCcw, Send, Volume2, X } from "lucide-react";
import { Fragment, useCallback, useEffect, useRef, useState } from "react";

import { currentVisitSource } from "@/lib/growth-tracking";
import { PRACTICE_PHONE, PRACTICE_PHONE_HREF } from "@/lib/practice-contact";
import {
  buildVoiceRequestBody,
  EMPTY_VOICE_ANSWERS,
  isEmergencyText,
  matchConcern,
  matchUrgency,
  parseCommand,
  parseSpokenConsent,
  cleanConcernNote,
  collapseRepeats,
  parseSpokenName,
  parseSpokenPhone,
  parseSpokenPostcode,
  parseYesNo,
  phoneForSpeech,
  pickBestVoice,
  postcodeCovered,
  postcodeForSpeech,
  VOICE_CONSENTS,
  VOICE_STEPS,
  type VoiceAnswers,
  type VoiceStep,
} from "@/lib/voice-request";
import { optionLabel, URGENCY_OPTIONS, VISIT_CONCERNS } from "@/lib/visit-request";
import manifest from "@/lib/voice-manifest.json";
import { PAUSE, readBackSequence } from "@/lib/voice-spell";
import { captionWords, sentenceOffsets, splitSentences, weightedChars, wordState } from "@/lib/voice-tts";

/** Playback speed of the voice (the recordings are a little slow for a phone call). */
const SPEECH_SPEED = 1.0;
/** A calm gap between sentences, so nothing sounds rushed. */
const SENTENCE_PAUSE_MS = 450;
/** Extra volume on top of the recordings, held below clipping by a limiter. */
const VOICE_GAIN = 1.8;

/** Routes an audio element through a gain + limiter once, so the assistant is easy to hear. Silently skipped where unsupported. */
const boosted = new WeakSet<HTMLAudioElement>();
function boost(el: HTMLAudioElement) {
  if (boosted.has(el)) return;
  boosted.add(el);
  try {
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    const gain = ctx.createGain();
    gain.gain.value = VOICE_GAIN;
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -6;
    limiter.knee.value = 3;
    limiter.ratio.value = 20;
    limiter.attack.value = 0.003;
    limiter.release.value = 0.15;
    ctx.createMediaElementSource(el).connect(gain).connect(limiter).connect(ctx.destination);
    void ctx.resume();
  } catch {
    // Plain playback still works.
  }
}

/** The person's own words for the chip, kept short. The category behind it is only for sorting at the practice. */
function shortWords(text: string): string {
  const t = text.trim();
  return t.length > 44 ? `${t.slice(0, 43).trimEnd()}…` : t;
}

/** A soft two-note chime so people know the microphone just opened and it is their turn. */
function chime() {
  try {
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    const t = ctx.currentTime;
    [660, 880].forEach((hz, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = hz;
      gain.gain.setValueAtTime(0.0001, t + i * 0.09);
      gain.gain.exponentialRampToValueAtTime(0.16, t + i * 0.09 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.09 + 0.16);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t + i * 0.09);
      osc.stop(t + i * 0.09 + 0.18);
    });
    window.setTimeout(() => void ctx.close(), 600);
  } catch {
    // The chime is a nicety.
  }
}

/** Lines recorded once and stored on the site (public/voice): sentence -> file. */
const RECORDED = manifest as Record<string, string>;

/* Minimal typings: the Web Speech API is not in TypeScript's DOM lib. */
type RecognitionResult = { 0: { transcript: string }; isFinal: boolean; length: number };
type RecognitionEvent = { results: ArrayLike<RecognitionResult>; resultIndex: number };
type Recognition = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((e: RecognitionEvent) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
};
type RecognitionCtor = new () => Recognition;

function recognitionCtor(): RecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

const firstName = (name: string) => name.trim().split(/\s+/)[0] ?? "";

/** What the assistant asks at each step. Warmer once it knows the patient's name. */
function promptFor(step: VoiceStep, _a: VoiceAnswers): string {
  switch (step) {
    case "hello":
      return "Can you hear me clearly? Just say yes.";
    case "name":
      return "First, what is your full name?";
    case "phone":
      return "What is the best phone number to reach you on?";
    case "postcode":
      return "And what is the postcode where the visit would be?";
    case "concern":
      return "In a sentence or two, what would you like help with?";
    case "urgency":
      // The three-option wording is used once its clips are recorded; until then the older recorded line plays.
      return RECORDED["Please choose one of these."] && RECORDED["As soon as possible."]
        ? "How soon would you like a visit? Please choose one of these. As soon as possible. This week. Or, I'm flexible."
        : "How soon would you like a visit? You can say as soon as possible, this week, or I'm flexible.";
    default:
      return "";
  }
}

const STEP_LABEL: Record<string, string> = {
  name: "Name",
  phone: "Phone",
  postcode: "Postcode",
  concern: "Help with",
  urgency: "How soon",
  consent: "Agree",
};

const GREETING =
  "Hi, I'm the PhysioOnClick assistant, and we're here to help you. I'll ask a few quick questions to request your home visit, and you just answer out loud. If you can't hear me well, please turn your device volume up.";

/** 0.1s of silence: played on the opening tap so Safari lets later clips play without another tap. */
const SILENT_WAV = "data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=";

type Phase = "idle" | "running" | "sending" | "sent" | "stopped";
type Orb = "speaking" | "listening" | "thinking" | "idle";

/** Waits (briefly) for the browser to load its list of voices, then picks the most natural one. */
async function bestVoice(): Promise<SpeechSynthesisVoice | null> {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return null;
  const synth = window.speechSynthesis;
  let voices = synth.getVoices();
  if (voices.length === 0) {
    await new Promise<void>((resolve) => {
      const done = () => {
        synth.removeEventListener("voiceschanged", done);
        resolve();
      };
      synth.addEventListener("voiceschanged", done);
      window.setTimeout(done, 400);
    });
    voices = synth.getVoices();
  }
  return pickBestVoice(voices);
}

/**
 * Talk-through version of the request form, as a dialog. A fixed script, not a
 * free-form AI: it greets, checks the patient can hear it, asks one question at
 * a time, reads each answer back for a yes, then reads the three agreements and
 * only sends after a spoken (or tapped) "I agree". Typing is a small fallback.
 */
export function VoiceRequestAssistant() {
  const [phase, setPhase] = useState<Phase>("idle");
  const [answers, setAnswers] = useState<VoiceAnswers>(EMPTY_VOICE_ANSWERS);
  const [step, setStep] = useState<VoiceStep>("hello");
  const [listening, setListening] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [caption, setCaption] = useState("");
  /** How many characters of the caption have been spoken so far; null when nothing is being spoken. */
  const [upTo, setUpTo] = useState<number | null>(null);
  const [heard, setHeard] = useState("");
  const [lastYou, setLastYou] = useState("");
  const [transcript, setTranscript] = useState<Array<{ who: "assistant" | "you"; text: string }>>([]);
  const [typed, setTyped] = useState("");
  const [showTyping, setShowTyping] = useState(false);
  const [micProblem, setMicProblem] = useState("");
  const [canListen, setCanListen] = useState(false);
  const [needsTap, setNeedsTap] = useState(false);
  const [volumeHelp, setVolumeHelp] = useState(false);
  const [error, setError] = useState("");

  // The conversation's working state lives in a ref so speech callbacks never see stale values.
  const flow = useRef({
    step: "hello" as VoiceStep,
    mode: "ask" as "ask" | "confirm" | "offer",
    pending: null as Partial<VoiceAnswers> | null,
    answers: EMPTY_VOICE_ANSWERS,
    editing: false,
    fails: 0,
    silence: 0,
    canListen: false,
    alive: false,
    epoch: 0,
    gen: 0,
  });
  const recognition = useRef<Recognition | null>(null);
  const audio = useRef<HTMLAudioElement | null>(null);
  const clips = useRef(new Map<string, Promise<string | null>>());
  const liveDownUntil = useRef(0);
  const deviceVoiceSilent = useRef(false);
  /** Ends the clip that is playing right now (resolves its promise). Set by playClip. */
  const clipStop = useRef<(() => void) | null>(null);
  const captionWordsRef = useRef<ReturnType<typeof captionWords>>([]);
  const lastWord = useRef(-1);
  const closeButton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const can = recognitionCtor() !== null;
    flow.current.canListen = can;
    setCanListen(can);
  }, []);

  const stopAudio = useCallback(() => {
    flow.current.gen += 1; // Cancels any line still being spoken.
    try {
      recognition.current?.abort();
    } catch {
      // Already stopped.
    }
    recognition.current = null;
    setListening(false);
    setHeard("");
    audio.current?.pause();
    clipStop.current?.();
    if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
    setSpeaking(false);
  }, []);

  useEffect(() => () => {
    flow.current.alive = false;
    stopAudio();
  }, [stopAudio]);

  const open = phase !== "idle";

  // Dialog behaviour: no page scroll behind it, focus moves into it.
  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeButton.current?.focus();
    return () => {
      document.body.style.overflow = previous;
    };
  }, [open]);

  /** One live sentence from the Cloudflare voice (an object URL), or null when it is unavailable. Cached per sentence. */
  const fetchLive = useCallback((sentence: string): Promise<string | null> => {
    const cached = clips.current.get(sentence);
    if (cached) return cached;
    const job = (async () => {
      if (Date.now() < liveDownUntil.current) return null;
      try {
        const res = await fetch("/api/voice/speak", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text: sentence }),
          signal: AbortSignal.timeout(12000),
        });
        if (!res.ok) {
          // Allowance used up or down: use the device voice for a minute rather than wait on every line.
          liveDownUntil.current = Date.now() + 5 * 60_000;
          return null;
        }
        return URL.createObjectURL(await res.blob());
      } catch {
        liveDownUntil.current = Date.now() + 2 * 60_000;
        return null;
      }
    })();
    clips.current.set(sentence, job);
    void job.then((url) => {
      if (!url) clips.current.delete(sentence);
    });
    return job;
  }, []);

  /** Moves the caption highlight on, re-rendering only when it reaches a new word. */
  const mark = useCallback((chars: number) => {
    const words = captionWordsRef.current;
    const idx = words.findIndex((w) => w.end > chars);
    const at = idx === -1 ? words.length : idx;
    if (at !== lastWord.current) {
      lastWord.current = at;
      setUpTo(chars);
    }
  }, []);

  /** Plays one clip; `onProgress` gets 0..1 as it plays, for the caption highlight. */
  const playClip = useCallback((url: string, onProgress: (fraction: number) => void) => {
    const el = audio.current ?? new Audio();
    audio.current = el;
    // A little brisker than the recording, pitch unchanged; and louder through a soft limiter.
    // Browsers reset the rate when a new clip loads, so set the default rate too.
    el.defaultPlaybackRate = SPEECH_SPEED;
    el.playbackRate = SPEECH_SPEED;
    el.preservesPitch = true;
    boost(el);
    return new Promise<boolean>((resolve) => {
      let raf = 0;
      const tick = () => {
        if (el.duration > 0) onProgress(Math.min(el.currentTime / el.duration, 1));
        raf = requestAnimationFrame(tick);
      };
      const done = (ok: boolean) => {
        cancelAnimationFrame(raf);
        el.removeEventListener("ended", onEnd);
        el.removeEventListener("error", onError);
        if (clipStop.current === stop) clipStop.current = null;
        resolve(ok);
      };
      const stop = () => done(true);
      clipStop.current = stop;
      const onEnd = () => done(true);
      const onError = () => done(false);
      el.addEventListener("ended", onEnd);
      el.addEventListener("error", onError);
      el.src = url;
      el.playbackRate = SPEECH_SPEED;
      el.volume = 1;
      el.play().then(() => {
        raf = requestAnimationFrame(tick);
      }).catch(() => done(false));
    });
  }, []);

  /** "I heard" + each digit or letter from its recorded clip, with a short pause between the halves. */
  const playSequence = useCallback(
    async (seq: string[], alive: () => boolean, onProgress: (fraction: number) => void) => {
      const wait = (ms: number) => new Promise<void>((r) => window.setTimeout(r, ms));
      for (let k = 0; k < seq.length; k++) {
        if (!alive()) return true;
        if (seq[k] === PAUSE) {
          await wait(170);
          continue;
        }
        const ok = await playClip(RECORDED[seq[k]], () => {});
        if (!ok) return k > 0;
        onProgress((k + 1) / seq.length);
      }
      return true;
    },
    [playClip],
  );

  const browserSpeak = useCallback(async (sentence: string, gen: number, onProgress: (fraction: number) => void) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    // Some phones (iPhone Safari after the microphone has been used) accept the text and then stay silent
    // forever. Once that has happened, stop waiting on the device voice: the words are on screen anyway.
    if (deviceVoiceSilent.current) return;
    const synth = window.speechSynthesis;
    const voice = await bestVoice();
    if (flow.current.gen !== gen) return;
    await new Promise<void>((resolve) => {
      const u = new SpeechSynthesisUtterance(sentence);
      u.lang = voice?.lang || "en-GB";
      u.rate = 1.2;
      u.pitch = 1;
      u.volume = 1;
      if (voice) u.voice = voice;
      // Word positions where the browser reports them; otherwise an even pace (about 65 ms a letter).
      const startedAt = performance.now();
      let reported = 0;
      let raf = 0;
      const tick = () => {
        onProgress(Math.max(reported, Math.min((performance.now() - startedAt) / (sentence.length * 58), 0.97)));
        raf = requestAnimationFrame(tick);
      };
      u.onboundary = (e) => {
        const rest = sentence.slice(e.charIndex);
        reported = Math.max(reported, Math.min((e.charIndex + (/\S+/.exec(rest)?.[0].length ?? 0)) / sentence.length, 1));
      };
      let started = false;
      const timer = window.setTimeout(finish, Math.min(9000, 2500 + sentence.length * 110));
      const watchdog = window.setTimeout(() => {
        if (started) return;
        deviceVoiceSilent.current = true;
        synth.cancel();
        finish();
      }, 1500);
      function finish() {
        cancelAnimationFrame(raf);
        window.clearTimeout(timer);
        window.clearTimeout(watchdog);
        resolve();
      }
      u.onstart = () => {
        started = true;
        window.clearTimeout(watchdog);
        raf = requestAnimationFrame(tick);
      };
      u.onend = finish;
      u.onerror = finish;
      synth.speak(u);
    });
  }, []);

  /**
   * Shows the line as a caption, reads it aloud a sentence at a time, and highlights each
   * word as it is spoken. Each sentence uses, in order: the recorded clip (instant, most
   * lines); the live Cloudflare voice (lines with the patient's own details); the device's
   * own voice if neither is available.
   */
  const say = useCallback(async (text: string, shown?: string, seq?: string[] | null) => {
    // `shown` is what is written on screen when it should differ from what is spoken (a phone number is
    // spoken in pauses but written plainly). Word highlighting only applies when both split the same way.
    const sameShape = !shown || splitSentences(shown).length === splitSentences(text).length;
    const display = shown && sameShape ? shown : text;
    setCaption(display);
    setTranscript((t) => [...t, { who: "assistant", text: display }]);
    const gen = flow.current.gen;
    if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
    const sentences = splitSentences(text);
    const shownSentences = splitSentences(display);
    const offsets = sentenceOffsets(display, shownSentences);
    captionWordsRef.current = captionWords(display);
    lastWord.current = -1;
    setUpTo(0);
    // Start making every live sentence at once, so the first can play while the rest are still being made.
    // A phone number or postcode is read from recorded digit/letter clips when every one of them exists.
    const spelled = !!seq && seq.every((k) => k === PAUSE || !!RECORDED[k]);
    const live = sentences.map((s, idx) => (RECORDED[s] || (idx === 0 && spelled) || Date.now() < liveDownUntil.current ? null : fetchLive(s)));
    const current = () => flow.current.alive && flow.current.gen === gen;
    // Let the audio output settle after a stop/skip, so the first word is not swallowed.
    await new Promise<void>((r) => window.setTimeout(r, 180));
    for (let i = 0; i < sentences.length; i++) {
      if (!current()) break;
      const sentence = sentences[i];
      const spellThis = i === 0 && spelled;
      const url = spellThis ? null : (RECORDED[sentence] ?? (await live[i]));
      if (!current()) break;
      setSpeaking(true);
      const onProgress = (f: number) => mark(offsets[i] + weightedChars(shownSentences[i], f));
      const played = spellThis ? await playSequence(seq!, current, onProgress) : url ? await playClip(url, onProgress) : false;
      if (!played && current()) await browserSpeak(sentence, gen, onProgress);
      if (current()) mark(offsets[i] + shownSentences[i].length);
      if (current() && i < sentences.length - 1) await new Promise<void>((r) => window.setTimeout(r, SENTENCE_PAUSE_MS));
    }
    if (flow.current.gen === gen) {
      setSpeaking(false);
      setUpTo(null);
    }
  }, [browserSpeak, fetchLive, mark, playClip, playSequence]);

  const handleAnswerRef = useRef<(text: string) => void>(() => {});
  const repromptRef = useRef<() => void>(() => {});
  const listenRef = useRef<() => void>(() => {});

  const listen = useCallback(() => {
    const f = flow.current;
    if (!f.alive || !f.canListen) return;
    const Ctor = recognitionCtor();
    if (!Ctor) return;
    try {
      recognition.current?.abort();
    } catch {
      // Nothing running.
    }
    const rec = new Ctor();
    rec.lang = "en-GB";
    // Stay open through natural pauses (digits, postcodes) and stop only after a short silence.
    rec.continuous = true;
    rec.interimResults = true;
    let finalText = "";
    let lastInterim = "";
    let quietTimer = 0;
    const endSoon = () => {
      window.clearTimeout(quietTimer);
      const digits = flow.current.step === "phone" || flow.current.step === "postcode";
      // A plain yes / no / "I agree" is complete the moment it is heard.
      const heardNow = `${finalText} ${lastInterim}`.trim();
      const short = heardNow.split(/\s+/).length <= 3 && (parseYesNo(heardNow) !== null || parseSpokenConsent(heardNow) !== null) && !(flow.current.mode === "ask" && ["name", "phone", "postcode", "concern", "urgency"].includes(flow.current.step));
      quietTimer = window.setTimeout(() => {
        try {
          rec.stop();
        } catch {
          // Already stopped.
        }
      }, short ? 350 : digits ? 1800 : 1000);
    };
    rec.onresult = (e) => {
      // Rebuild from every result each time (not "add the new bit"): some phones resend what they already heard.
      const done: string[] = [];
      let interim = "";
      for (let i = 0; i < e.results.length; i++) {
        const r = e.results[i];
        const part = r[0].transcript.trim();
        if (!part) continue;
        if (r.isFinal) {
          if (done[done.length - 1]?.toLowerCase() !== part.toLowerCase()) done.push(part);
        } else interim += `${interim ? " " : ""}${part}`;
      }
      finalText = collapseRepeats(done.join(" "));
      if (interim) lastInterim = collapseRepeats(interim);
      setHeard(collapseRepeats(`${finalText} ${interim}`));
      endSoon();
    };
    rec.onerror = (e) => {
      if (e.error === "not-allowed" || e.error === "service-not-allowed") {
        setMicProblem("The microphone is blocked. Allow it in your browser's address bar, or type below.");
      } else if (e.error === "network" || e.error === "language-not-supported") {
        // Some browsers (Chromium-based ones without Google's speech service) cannot turn speech into text at all.
        setMicProblem("This browser can't hear speech. Please open this page in Chrome, Edge or Safari, or type your answers below.");
      } else if (e.error === "audio-capture") {
        setMicProblem("I can't find a microphone on this device. You can type your answers below.");
      } else {
        return;
      }
      setShowTyping(true);
      flow.current.canListen = false;
      setCanListen(false);
    };
    rec.onend = () => {
      window.clearTimeout(quietTimer);
      setListening(false);
      if (recognition.current !== rec) return;
      recognition.current = null;
      const text = collapseRepeats(finalText || lastInterim);
      if (text) {
        flow.current.silence = 0;
        setNeedsTap(false);
        handleAnswerRef.current(text);
        return;
      }
      setHeard("");
      flow.current.silence += 1;
      const n = flow.current.silence;
      if (!flow.current.alive || !flow.current.canListen) return;
      if (n === 1) listenRef.current(); // They may just be thinking: listen once more, quietly.
      else if (n <= 3) repromptRef.current();
      else setNeedsTap(true); // Stop nagging: wait for the microphone button.
    };
    recognition.current = rec;
    try {
      rec.start();
      setListening(true);
      chime();
    } catch {
      setListening(false);
    }
  }, []);

  useEffect(() => {
    listenRef.current = listen;
  }, [listen]);

  const sayThenListen = useCallback(
    async (text: string, shown?: string, seq?: string[] | null) => {
      const epoch = flow.current.epoch;
      await say(text, shown, seq);
      // A newer answer may have interrupted this line: then it is no longer ours to continue.
      if (flow.current.alive && flow.current.epoch === epoch) listen();
    },
    [say, listen],
  );

  useEffect(() => {
    repromptRef.current = () => {
      const f = flow.current;
      if (!f.alive) return;
      if (f.step === "hello") {
        setVolumeHelp(true);
        void sayThenListen("I can't hear you yet. If you can hear me, say yes. If not, please turn your volume up.");
      } else if (f.step === "consent") {
        void sayThenListen("Sorry, I didn't hear you. Do you agree? Say I agree, or no.");
      } else if (f.mode === "offer") {
        void sayThenListen("Sorry, I didn't hear you. Would you like an online video assessment instead? Say yes, or no.");
      } else if (f.mode === "confirm") {
        void sayThenListen("Sorry, I didn't hear you. Is that right? Please say yes or no.");
      } else {
        void sayThenListen(`Sorry, I didn't catch that. ${promptFor(f.step, f.answers)}`);
      }
    };
  }, [sayThenListen]);

  const goStep = useCallback(
    async (next: VoiceStep, lead = "") => {
      const f = flow.current;
      const epoch = f.epoch;
      f.step = next;
      f.mode = "ask";
      f.pending = null;
      f.fails = 0;
      f.silence = 0;
      setNeedsTap(false);
      setStep(next);
      if (next === "consent") {
        const a = f.answers;
        const outside = !postcodeCovered(a.postcode);
        const extra = !outside ? "" : a.visit === "video" ? " We'll arrange an online video assessment." : " Your postcode is outside our usual area, but we can still call you.";
        await say(`${lead} Your details are on the screen, so I won't read them out again. Please have a quick look.${extra}`.trim());
        if (f.epoch !== epoch) return;
        if (f.alive && f.epoch === epoch)
          await sayThenListen(RECORDED["Please read the points on the screen. If you accept them, say I agree."] ? "Please read the points on the screen. If you accept them, say I agree." : "Saying I agree means you accept our terms and cancellation policy, and our privacy policy, and ask for a visit within 14 days, which you can't cancel once it has taken place. Do you agree?");
        return;
      }
      await sayThenListen(`${lead} ${promptFor(next, f.answers)}`.trim());
    },
    [say, sayThenListen],
  );

  const advance = useCallback(
    async (lead = "") => {
      const f = flow.current;
      if (f.editing) {
        f.editing = false;
        await goStep("consent", lead);
        return;
      }
      const idx = VOICE_STEPS.indexOf(f.step);
      await goStep(VOICE_STEPS[Math.min(idx + 1, VOICE_STEPS.length - 1)], lead);
    },
    [goStep],
  );

  const send = useCallback(async () => {
    const f = flow.current;
    stopAudio();
    setPhase("sending");
    setError("");
    setCaption("Sending your request…");
    try {
      const res = await fetch("/api/visit-request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(buildVoiceRequestBody(f.answers, { channel: currentVisitSource().channel })),
      });
      const json = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!res.ok || !json.ok) throw new Error(json.error || "Sorry, that didn't send.");
      setPhase("sent");
      f.step = "done";
      setStep("done");
      await say(RECORDED["We'll call you within 24 to 48 hours to agree a time."] ? "Thank you. Your request has been sent. We'll call you within 24 to 48 hours to agree a time. Take care, goodbye." : `Thank you. Your request has been sent. We usually call within a day to agree a time. Take care, goodbye.`);
    } catch (e) {
      const message = e instanceof Error ? e.message : "Sorry, that didn't send.";
      setError(message);
      setPhase("running");
      f.step = "consent";
      f.mode = "ask";
      setStep("consent");
      await say(`${message} Nothing has been lost: you can press send again, or call ${PRACTICE_PHONE}.`);
    }
  }, [say, stopAudio]);

  const handleAnswer = useCallback(
    async (raw: string) => {
      const f = flow.current;
      const text = collapseRepeats(raw);
      if (!text || !f.alive) return;
      f.epoch += 1; // Whatever was being said is over: this answer takes over.
      stopAudio();
      setLastYou(text);
      setTranscript((t) => [...t, { who: "you", text }]);
      try {
        if (isEmergencyText(text)) {
          setPhase("stopped");
          f.alive = false;
          await say("If someone is badly hurt or in danger, please stop and call 999, or NHS 24 on 111. This request is not for emergencies.");
          return;
        }
        const command = parseCommand(text);
        if (command === "stop") {
          setPhase("stopped");
          f.alive = false;
          await say(`No problem, nothing has been sent. You can call us any time on ${PRACTICE_PHONE}.`);
          return;
        }
        if (command === "restart") {
          f.answers = EMPTY_VOICE_ANSWERS;
          setAnswers(EMPTY_VOICE_ANSWERS);
          f.editing = false;
          await goStep("name", "Of course, let's start again.");
          return;
        }
        if (command === "back") {
          if (f.step === "hello" || f.step === "name") await goStep(f.step, "We're at the beginning.");
          else await goStep(VOICE_STEPS[Math.max(VOICE_STEPS.indexOf(f.step) - 1, 0)], "Going back.");
          return;
        }
        if (command === "repeat") {
          if (f.mode === "offer") await sayThenListen("Would you like an online video assessment instead? Say yes, or no.");
          else if (f.mode === "confirm" && f.pending) await sayThenListen("Let me ask again. Is that right? Please say yes or no.");
          else await goStep(f.step);
          return;
        }

        if (f.step === "hello") {
          // Any reply shows they can hear us; only a clear "no" means the volume is too low.
          if (parseYesNo(text) === false || /\b(can'?t|cannot|too quiet|quiet|low)\b/i.test(text)) {
            setVolumeHelp(true);
            await sayThenListen("No problem. Please turn your device volume up, or hold it closer. When you can hear me, say yes.");
          } else {
            setVolumeHelp(false);
            await goStep("name", "Lovely.");
          }
          return;
        }

        if (f.step === "consent") {
          const agreed = parseSpokenConsent(text);
          if (agreed === true) await send();
          else if (agreed === false)
            await sayThenListen(`That's fine, I haven't sent anything. Say go back to change an answer, or stop to leave. You can also call us on ${PRACTICE_PHONE}.`);
          else await sayThenListen("I need a clear answer. Say I agree to send your request, or say no.");
          return;
        }

        if (f.mode === "offer") {
          const yn = parseYesNo(text);
          if (yn === null) {
            await sayThenListen("Would you like an online video assessment instead? Say yes, or no.");
            return;
          }
          const next = { ...f.answers, visit: yn ? ("video" as const) : ("home" as const) };
          f.answers = next;
          setAnswers(next);
          await advance(yn ? "Lovely, we'll arrange a video assessment." : "No problem, we'll call you to talk it through.");
          return;
        }

        if (f.mode === "confirm" && f.pending) {
          const yn = parseYesNo(text);
          if (yn === true) {
            const next = { ...f.answers, ...f.pending, ...(f.step === "postcode" ? { visit: "" as const } : {}) };
            f.answers = next;
            setAnswers(next);
            const pendingStep = f.step;
            f.pending = null;
            if (pendingStep === "postcode" && !postcodeCovered(next.postcode)) {
              // Outside the home-visit area: offer an online video assessment instead of a dead end.
              f.mode = "offer";
              await sayThenListen("That postcode is outside our home visit area, but we can do an online video assessment instead. Would you like that? Say yes, or no.");
              return;
            }
            const lead =
              pendingStep === "name"
                ? "Thank you."
                : pendingStep === "postcode"
                  ? "Good, that's inside our home visit area."
                  : pendingStep === "concern"
                    ? "Thank you. I'm sorry you're dealing with that."
                    : "Got it.";
            await advance(lead);
          } else if (yn === false) {
            f.pending = null;
            await goStep(f.step, "Sorry about that, let's try again.");
          } else {
            await sayThenListen("Please say yes, or no.");
          }
          return;
        }

        // mode === "ask": read the answer back before keeping it.
        const fail = async (message: string) => {
          f.fails += 1;
          if (f.fails >= 2) setShowTyping(true);
          await sayThenListen(message);
        };
        const confirm = async (pending: Partial<VoiceAnswers>, readBack: string, shownBack = readBack, seq?: string[] | null) => {
          f.mode = "confirm";
          f.pending = pending;
          await sayThenListen(`${readBack} Is that right?`, `${shownBack} Is that right?`, seq);
        };

        switch (f.step) {
          case "name": {
            const name = parseSpokenName(text);
            if (!name) return await fail("Sorry, I didn't catch your name. Please say your first and last name.");
            return await confirm({ name }, `${name}.`);
          }
          case "phone": {
            const phone = parseSpokenPhone(text);
            if (!phone) return await fail("Sorry, I need a full UK phone number. Please say it digit by digit.");
            return await confirm({ phone }, `${phoneForSpeech(phone)}.`, `${phone}.`, readBackSequence(phone));
          }
          case "postcode": {
            const postcode = parseSpokenPostcode(text);
            if (!postcode) return await fail("Sorry, I need your full postcode. For example, G 7 2, 8 F E.");
            return await confirm({ postcode }, `${postcodeForSpeech(postcode)}.`, `${postcode}.`, readBackSequence(postcode));
          }
          case "concern": {
            const concern = matchConcern(text);
            const next = { ...f.answers, concern, note: cleanConcernNote(text) };
            f.answers = next;
            setAnswers(next);
            return await advance("I'm sorry you're dealing with that.");
          }
          case "urgency": {
            const urgency = matchUrgency(text);
            if (!urgency) return await fail("Please say as soon as possible, this week, or flexible.");
            const next = { ...f.answers, urgency };
            f.answers = next;
            setAnswers(next);
            return await advance("Got it.");
          }
          default:
            return;
        }
      } catch (e) {
        console.error("[voice-request]", e);
      }
    },
    [advance, goStep, say, sayThenListen, send, stopAudio],
  );

  useEffect(() => {
    handleAnswerRef.current = (t) => void handleAnswer(t);
  }, [handleAnswer]);

  const start = useCallback(async () => {
    const f = flow.current;
    f.alive = true;
    f.answers = EMPTY_VOICE_ANSWERS;
    f.editing = false;
    setAnswers(EMPTY_VOICE_ANSWERS);
    setTranscript([]);
    setCaption("");
    setHeard("");
    setLastYou("");
    setMicProblem("");
    setShowTyping(false);
    setNeedsTap(false);
    setVolumeHelp(false);
    setError("");
    setPhase("running");
    // Opened by a tap: unlock audio playback now (Safari), and start making the first lines.
    audio.current ??= new Audio();
    boost(audio.current); // Inside the tap, so the browser lets the volume boost run.
    audio.current.src = SILENT_WAV;
    void audio.current.play().catch(() => {});
    f.step = "hello";
    f.mode = "ask";
    setStep("hello");
    await sayThenListen(`${GREETING} ${promptFor("hello", EMPTY_VOICE_ANSWERS)}`);
  }, [sayThenListen]);

  const close = useCallback(() => {
    flow.current.alive = false;
    stopAudio();
    setPhase("idle");
  }, [stopAudio]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, close]);

  const tapMic = () => {
    if (listening) {
      // "Listening" doubles as "I'm done": use what was heard so far (or ask again if nothing).
      try {
        recognition.current?.stop();
      } catch {
        // Already stopped.
      }
      return;
    }
    flow.current.silence = 0;
    setNeedsTap(false);
    stopAudio();
    listen();
  };

  /** Moves on once they have read the line on screen: stops the voice and opens the microphone. */
  const skip = () => {
    flow.current.gen += 1;
    audio.current?.pause();
    clipStop.current?.();
    if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
    setSpeaking(false);
    setUpTo(null);
  };

  const replay = () => {
    stopAudio();
    flow.current.alive = true;
    if (flow.current.step === "hello") void sayThenListen(`${GREETING} ${promptFor("hello", flow.current.answers)}`);
    else repromptRef.current();
  };

  const edit = (target: VoiceStep) => {
    const f = flow.current;
    stopAudio();
    f.editing = true;
    void goStep(target, "Okay.");
  };

  // Safety net: if nothing is speaking or listening for a few seconds, never leave them waiting: show the mic button.
  const quiet = phase === "running" && !speaking && !listening && !needsTap && !showTyping;
  useEffect(() => {
    if (!quiet) return;
    const t = window.setTimeout(() => setNeedsTap(true), 3500);
    return () => window.clearTimeout(t);
  }, [quiet]);

  if (phase === "idle") {
    return (
      <div className="voice-launch">
        <button type="button" className="voice-launch-button" onClick={() => void start()}>
          <span className="voice-launch-icon"><Mic size={22} aria-hidden="true" /></span>
          <span>
            <strong>Use voice request</strong>
            <small>Just talk. We&rsquo;ll ask a few questions and listen. About two minutes.</small>
          </span>
        </button>
      </div>
    );
  }

  const done = phase === "sent";
  const stopped = phase === "stopped";
  const sending = phase === "sending";
  const atConsent = step === "consent" && phase === "running";
  const orb: Orb = speaking ? "speaking" : listening ? "listening" : sending ? "thinking" : "idle";
  const statusText = done
    ? "All done"
    : stopped
      ? "Nothing was sent"
      : sending
        ? "Sending…"
        : speaking
          ? "Speaking…"
          : listening
            ? "I'm listening…"
            : needsTap
              ? "Tap the microphone when you're ready"
              : "One moment…";
  const currentIdx = VOICE_STEPS.indexOf(step);


  return (
    <div className="voice-overlay" role="presentation">
      <div className="voice-dialog" role="dialog" aria-modal="true" aria-labelledby="voice-dialog-title">
        <header className="voice-dialog-head">
          <h2 id="voice-dialog-title">PhysioOnClick assistant</h2>
          <button ref={closeButton} type="button" className="voice-dialog-close" onClick={close} aria-label="Close voice request">
            <X size={20} aria-hidden="true" />
          </button>
        </header>

        <ol className="voice-progress" aria-label="Progress">
          {VOICE_STEPS.map((s, idx) => {
            const state = done || idx < currentIdx ? "done" : s === step ? "now" : "todo";
            return (
              <li key={s} data-state={state} aria-current={state === "now" ? "step" : undefined}>
                {STEP_LABEL[s]}
              </li>
            );
          })}
        </ol>

        <div className={`voice-orb voice-orb--${orb}`} aria-hidden="true">
          <span className="voice-orb-ring" />
          <span className="voice-orb-ring voice-orb-ring--2" />
          <span className="voice-orb-core">{listening ? <Mic size={34} /> : <Volume2 size={34} />}</span>
        </div>
        <p className="voice-status" role="status">{statusText}</p>

        <p className="sr-only" aria-live="polite">{caption}</p>
        <p className="voice-caption" aria-hidden="true">
          {upTo === null
            ? caption
            : captionWords(caption).map((w) => (
                <Fragment key={w.start}>
                    <span className={`voice-word voice-word--${wordState(w, upTo)}`}>{w.word} </span>
                    {/[.?!]$/.test(w.word) ? <span className="voice-gap" aria-hidden="true" /> : null}
                  </Fragment>
              ))}
        </p>
        <p className={`voice-heard${heard ? " voice-heard--live" : ""}`}>
          {heard ? `“${heard}…”` : lastYou && !done && !stopped ? `You said: “${lastYou}”` : "\u00a0"}
        </p>

        {(step === "hello" || volumeHelp) && !done && !stopped ? (
          <div className="voice-tip" role="note">
            <Volume2 size={18} aria-hidden="true" />
            <span>Can&rsquo;t hear me? Turn your device volume up, then press play again.</span>
            <button type="button" onClick={replay}>Play again</button>
            {step === "hello" ? <button type="button" onClick={() => void handleAnswer("yes")}>I can hear you</button> : null}
          </div>
        ) : null}

        {step === "urgency" && phase === "running" && !done ? (
          <div className="voice-options" role="group" aria-label="How soon would you like a visit?">
            {["As soon as possible", "This week", "I'm flexible"].map((label) => (
              <button key={label} type="button" onClick={() => void handleAnswer(label)}>
                {label}
              </button>
            ))}
          </div>
        ) : null}

        {(answers.name || answers.phone || answers.postcode || answers.concern || answers.urgency) && !done && !stopped ? (
          <ul className="voice-chips" aria-label="What you've told us">
            {answers.visit === "video" ? (
              <li>
                <span>Visit</span> <strong>Online video</strong>
              </li>
            ) : null}
            {(["name", "phone", "postcode", "concern", "urgency"] as const).map((k) => {
              const value =
                k === "concern" ? shortWords(answers.note) || optionLabel(VISIT_CONCERNS, answers.concern) : k === "urgency" ? optionLabel(URGENCY_OPTIONS, answers.urgency) : answers[k];
              if (!value) return null;
              return (
                <li key={k}>
                  <span>{STEP_LABEL[k]}</span> <strong>{value}</strong>
                  <button type="button" onClick={() => edit(k)} aria-label={`Change ${STEP_LABEL[k]}`}>Change</button>
                </li>
              );
            })}
          </ul>
        ) : null}

        {atConsent ? (
          <div className="voice-consent">
            <ul>
              <li>You agree to our <Link href="/terms">terms</Link> and <Link href="/cancellation-policy">cancellation policy</Link>.</li>
              <li>You have read our <Link href="/privacy-policy">privacy policy</Link>, which explains how your information, including health information, is used to provide your care.</li>
              <li>You ask for your appointment within 14 days if that suits, and understand that once it has taken place you can&rsquo;t cancel it.</li>
            </ul>
            <button type="button" className="button primary" onClick={() => void send()}>
              <Send size={16} aria-hidden="true" />&nbsp;I agree, send my request
            </button>
          </div>
        ) : null}

        {done ? (
          <p className="voice-result" role="status">
            Request sent. We&rsquo;ll call you within 24 to 48 hours from <a href={PRACTICE_PHONE_HREF}>{PRACTICE_PHONE}</a>.
            <button type="button" className="button secondary" onClick={close}>Close</button>
          </p>
        ) : null}
        {stopped ? (
          <p className="voice-result" role="status">
            Nothing has been sent. Call us on <a href={PRACTICE_PHONE_HREF}>{PRACTICE_PHONE}</a>, or use the forms on the page. In an emergency call 999, or NHS 24 on 111.
            <button type="button" className="button secondary" onClick={close}>Close</button>
          </p>
        ) : null}
        {error ? <p className="voice-error" role="alert">{error}</p> : null}
        {micProblem ? <p className="voice-error" role="alert">{micProblem}</p> : null}
        {!canListen && !done && !stopped ? (
          <p className="voice-note">This browser can&rsquo;t listen. I&rsquo;ll speak, and you can type your answers. Chrome, Edge or Safari can also listen.</p>
        ) : null}

        {!done && !stopped ? (
          <div className="voice-controls">
            {canListen ? (
              <button
                type="button"
                className={`voice-mic${listening ? " voice-mic--on" : ""}`}
                onClick={tapMic}
                aria-pressed={listening}
                aria-label={listening ? "Stop listening" : "Tap to speak"}
                disabled={sending}
              >
                {listening ? <Mic size={24} aria-hidden="true" /> : <MicOff size={24} aria-hidden="true" />}
                <span>{listening ? "Listening" : "Tap to speak"}</span>
              </button>
            ) : null}
            {speaking ? (
              <button type="button" className="voice-skip" onClick={skip}>
                Skip <ChevronRight size={16} aria-hidden="true" />
              </button>
            ) : null}
            <button type="button" className="voice-ghost" onClick={replay} disabled={sending}>
              <RotateCcw size={16} aria-hidden="true" /> Say that again
            </button>
            <button type="button" className="voice-ghost" onClick={() => setShowTyping((v) => !v)} aria-expanded={showTyping}>
              <Keyboard size={16} aria-hidden="true" /> {showTyping ? "Hide typing" : "Type instead"}
            </button>
          </div>
        ) : null}

        {showTyping && !done && !stopped ? (
          <form
            className="voice-typing"
            onSubmit={(e) => {
              e.preventDefault();
              const value = typed;
              setTyped("");
              void handleAnswer(value);
            }}
          >
            <label className="sr-only" htmlFor="voice-typed">Type your answer</label>
            <input id="voice-typed" value={typed} onChange={(e) => setTyped(e.target.value)} placeholder="Type your answer" autoComplete="off" disabled={sending} />
            <button type="submit" className="button secondary" disabled={!typed.trim() || sending}>Answer</button>
          </form>
        ) : null}

        {transcript.length > 0 ? (
          <details className="voice-transcript">
            <summary>See the conversation</summary>
            <ol>
              {transcript.map((t, i) => (
                <li key={i} data-who={t.who}><strong>{t.who === "you" ? "You" : "Assistant"}:</strong> {t.text}</li>
              ))}
            </ol>
          </details>
        ) : null}

        <p className="voice-note">
          Your browser turns your voice into text and may use its own speech service to do it. We don&rsquo;t record your voice; only the answers you confirm are sent.
        </p>
      </div>
    </div>
  );
}
