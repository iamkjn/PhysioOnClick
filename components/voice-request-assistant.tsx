"use client";

import Link from "next/link";
import { Mic, MicOff, Send, Volume2, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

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
  parseSpokenName,
  parseSpokenPhone,
  parseSpokenPostcode,
  parseYesNo,
  phoneForSpeech,
  postcodeCovered,
  postcodeForSpeech,
  VOICE_CONSENTS,
  VOICE_STEPS,
  type VoiceAnswers,
  type VoiceStep,
} from "@/lib/voice-request";
import { optionLabel, URGENCY_OPTIONS, VISIT_CONCERNS } from "@/lib/visit-request";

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

const PROMPTS: Record<string, string> = {
  name: "What is your full name?",
  phone: "What is the best phone number to call you on?",
  postcode: "What is the postcode where the visit would be?",
  concern: "In a sentence, what would you like help with?",
  urgency: "How soon would you like a visit? You can say as soon as possible, this week, or I'm flexible.",
};

const STEP_LABEL: Record<string, string> = {
  name: "Name",
  phone: "Phone",
  postcode: "Postcode",
  concern: "Help with",
  urgency: "How soon",
};

type Bubble = { id: number; role: "assistant" | "you"; text: string };
type Phase = "idle" | "running" | "sending" | "sent" | "stopped";

/**
 * Talk-through version of the request form. A fixed script, not a free-form AI:
 * one question at a time, each answer read back and confirmed, then the three
 * agreements read out and agreed aloud before anything is sent. Typing always
 * works too, for browsers that cannot listen and for names that get misheard.
 */
export function VoiceRequestAssistant() {
  const [phase, setPhase] = useState<Phase>("idle");
  const [bubbles, setBubbles] = useState<Bubble[]>([]);
  const [answers, setAnswers] = useState<VoiceAnswers>(EMPTY_VOICE_ANSWERS);
  const [step, setStep] = useState<VoiceStep>("name");
  const [listening, setListening] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [heard, setHeard] = useState("");
  const [typed, setTyped] = useState("");
  const [voiceOn, setVoiceOn] = useState(true);
  const [micProblem, setMicProblem] = useState("");
  const [canListen, setCanListen] = useState(false);
  const [error, setError] = useState("");

  // The conversation's working state lives in a ref so speech callbacks never see stale values.
  const flow = useRef({
    step: "name" as VoiceStep,
    mode: "ask" as "ask" | "confirm",
    pending: null as Partial<VoiceAnswers> | null,
    answers: EMPTY_VOICE_ANSWERS,
    editing: false,
    fails: 0,
    silence: 0,
    voiceOn: true,
    canListen: false,
    alive: false,
    busy: false,
  });
  const recognition = useRef<Recognition | null>(null);
  const bubbleId = useRef(0);
  const logEnd = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const can = recognitionCtor() !== null;
    flow.current.canListen = can;
    setCanListen(can);
  }, []);

  useEffect(() => {
    logEnd.current?.scrollIntoView?.({ block: "nearest" });
  }, [bubbles]);

  const stopAudio = useCallback(() => {
    try {
      recognition.current?.abort();
    } catch {
      // Already stopped.
    }
    recognition.current = null;
    setListening(false);
    if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
    setSpeaking(false);
  }, []);

  useEffect(() => () => {
    flow.current.alive = false;
    stopAudio();
  }, [stopAudio]);

  const addBubble = useCallback((role: Bubble["role"], text: string) => {
    bubbleId.current += 1;
    const id = bubbleId.current;
    setBubbles((b) => [...b, { id, role, text }]);
  }, []);

  /** Shows the line, and reads it aloud (a sentence at a time) when the voice is on. */
  const say = useCallback(
    async (text: string) => {
      addBubble("assistant", text);
      if (!flow.current.voiceOn || typeof window === "undefined" || !("speechSynthesis" in window)) return;
      const synth = window.speechSynthesis;
      synth.cancel();
      const voices = synth.getVoices();
      const voice = voices.find((v) => v.lang === "en-GB") ?? voices.find((v) => v.lang.startsWith("en"));
      const sentences = text.match(/[^.!?]+[.!?]*/g)?.map((s) => s.trim()).filter(Boolean) ?? [text];
      setSpeaking(true);
      for (const sentence of sentences) {
        if (!flow.current.alive) break;
        await new Promise<void>((resolve) => {
          const u = new SpeechSynthesisUtterance(sentence);
          u.lang = "en-GB";
          u.rate = 0.95;
          if (voice) u.voice = voice;
          const timer = window.setTimeout(resolve, 12000);
          u.onend = () => {
            window.clearTimeout(timer);
            resolve();
          };
          u.onerror = () => {
            window.clearTimeout(timer);
            resolve();
          };
          synth.speak(u);
        });
      }
      setSpeaking(false);
    },
    [addBubble],
  );

  const handleAnswerRef = useRef<(text: string) => void>(() => {});

  const listen = useCallback(() => {
    const f = flow.current;
    if (!f.alive || !f.canListen || !f.voiceOn) return;
    const Ctor = recognitionCtor();
    if (!Ctor) return;
    try {
      recognition.current?.abort();
    } catch {
      // Nothing running.
    }
    const rec = new Ctor();
    rec.lang = "en-GB";
    rec.continuous = false;
    rec.interimResults = true;
    let finalText = "";
    rec.onresult = (e) => {
      let interim = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i];
        if (r.isFinal) finalText += r[0].transcript;
        else interim += r[0].transcript;
      }
      setHeard(finalText || interim);
    };
    rec.onerror = (e) => {
      if (e.error === "not-allowed" || e.error === "service-not-allowed") {
        setMicProblem("The microphone is blocked. Allow it in your browser, or type your answers below.");
        flow.current.voiceOn = false;
        setVoiceOn(false);
      }
    };
    rec.onend = () => {
      setListening(false);
      setHeard("");
      if (recognition.current !== rec) return;
      recognition.current = null;
      const text = finalText.trim();
      if (text) {
        flow.current.silence = 0;
        handleAnswerRef.current(text);
        return;
      }
      // Heard nothing: try once more, then wait for the mic button or typing.
      flow.current.silence += 1;
      if (flow.current.silence === 1 && flow.current.alive) listen();
      else if (flow.current.silence === 2) addBubble("assistant", "I didn't catch that. Press the microphone to try again, or type your answer below.");
    };
    recognition.current = rec;
    try {
      rec.start();
      setListening(true);
    } catch {
      setListening(false);
    }
  }, [addBubble]);

  /** Says the line, then opens the microphone. */
  const sayThenListen = useCallback(
    async (text: string) => {
      await say(text);
      if (flow.current.alive) listen();
    },
    [say, listen],
  );

  const goStep = useCallback(
    async (next: VoiceStep, lead = "") => {
      const f = flow.current;
      f.step = next;
      f.mode = "ask";
      f.pending = null;
      f.fails = 0;
      f.silence = 0;
      setStep(next);
      if (next === "consent") {
        const a = f.answers;
        const covered = postcodeCovered(a.postcode);
        const summary = `Here is your request. Name, ${a.name}. Phone, ${phoneForSpeech(a.phone)}. Postcode, ${postcodeForSpeech(a.postcode)}${covered ? "" : ", which is outside our usual area, but we can still call you"}. Help with, ${optionLabel(VISIT_CONCERNS, a.concern)}. How soon, ${optionLabel(URGENCY_OPTIONS, a.urgency)}.`;
        await say(`${lead} ${summary}`.trim());
        await say(`Before I send it, please listen to three agreements. ${VOICE_CONSENTS.join(" ")}`);
        if (f.alive) await sayThenListen("Do you agree to all three? Say I agree, and I'll send your request. Or say no, or go back, to change something.");
        return;
      }
      await sayThenListen(`${lead} ${PROMPTS[next]}`.trim());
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
    f.step = "sending";
    setPhase("sending");
    setError("");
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
      await say("Thank you. Your request has been sent. We usually call within a day to agree a time. Goodbye.");
    } catch (e) {
      const message = e instanceof Error ? e.message : "Sorry, that didn't send.";
      setError(message);
      setPhase("running");
      f.step = "consent";
      f.mode = "ask";
      await say(`${message} Nothing has been lost: you can press send again, or call ${PRACTICE_PHONE}.`);
    }
  }, [say, stopAudio]);

  const handleAnswer = useCallback(
    async (raw: string) => {
      const f = flow.current;
      const text = raw.trim();
      if (!text || f.busy || !f.alive) return;
      f.busy = true;
      stopAudio();
      addBubble("you", text);
      try {
        if (isEmergencyText(text)) {
          setPhase("stopped");
          f.alive = false;
          await say("If someone is badly hurt or in danger, please stop and call 999, or NHS 24 on 111. This form is not for emergencies.");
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
          await goStep("name", "Starting again.");
          return;
        }
        if (command === "back") {
          const idx = VOICE_STEPS.indexOf(f.step);
          await goStep(VOICE_STEPS[Math.max(idx - 1, 0)], "Going back.");
          return;
        }
        if (command === "repeat") {
          if (f.mode === "confirm" && f.pending) await sayThenListen("Let me say that again. Is that right? Say yes or no.");
          else await goStep(f.step);
          return;
        }

        if (f.step === "consent") {
          const agreed = parseSpokenConsent(text);
          if (agreed === true) {
            await send();
          } else if (agreed === false) {
            await sayThenListen("That's fine, I have not sent anything. Say go back to change an answer, or stop to leave. You can also call us on " + PRACTICE_PHONE + ".");
          } else {
            await sayThenListen("I need a clear answer. Say I agree to send your request, or say no.");
          }
          return;
        }

        if (f.mode === "confirm" && f.pending) {
          const yn = parseYesNo(text);
          if (yn === true) {
            const next = { ...f.answers, ...f.pending };
            f.answers = next;
            setAnswers(next);
            const pendingStep = f.step;
            f.pending = null;
            const lead =
              pendingStep === "postcode"
                ? postcodeCovered(next.postcode)
                  ? "Good, that is inside our home visit area."
                  : "That looks outside our usual area, but we can still call you to talk it through."
                : "Thank you.";
            await advance(lead);
          } else if (yn === false) {
            f.pending = null;
            await goStep(f.step, "Sorry about that. Let's try again. You can also type it below.");
          } else {
            await sayThenListen("Please say yes, or no.");
          }
          return;
        }

        // mode === "ask": read the answer back before keeping it.
        const fail = async (message: string) => {
          f.fails += 1;
          const tip = f.fails >= 2 ? " You can also type it in the box below." : "";
          await sayThenListen(`${message}${tip}`);
        };
        const confirm = async (pending: Partial<VoiceAnswers>, readBack: string) => {
          f.mode = "confirm";
          f.pending = pending;
          await sayThenListen(`${readBack} Is that right?`);
        };

        switch (f.step) {
          case "name": {
            const name = parseSpokenName(text);
            if (!name) return await fail("Sorry, I didn't catch your name. Please say your first and last name.");
            return await confirm({ name }, `I heard ${name}.`);
          }
          case "phone": {
            const phone = parseSpokenPhone(text);
            if (!phone) return await fail("Sorry, I need a full UK phone number, digit by digit.");
            return await confirm({ phone }, `I heard ${phoneForSpeech(phone)}.`);
          }
          case "postcode": {
            const postcode = parseSpokenPostcode(text);
            if (!postcode) return await fail("Sorry, I need your full postcode, for example G 7 2, 8 F E.");
            return await confirm({ postcode }, `I heard ${postcodeForSpeech(postcode)}.`);
          }
          case "concern": {
            const concern = matchConcern(text);
            const label = optionLabel(VISIT_CONCERNS, concern);
            return await confirm({ concern, note: text }, `I've noted this as ${label}.`);
          }
          case "urgency": {
            const urgency = matchUrgency(text);
            if (!urgency) return await fail("Please say as soon as possible, this week, or flexible.");
            return await confirm({ urgency }, `${optionLabel(URGENCY_OPTIONS, urgency)}.`);
          }
          default:
            return;
        }
      } finally {
        f.busy = false;
      }
    },
    [addBubble, advance, goStep, say, sayThenListen, send, stopAudio],
  );

  useEffect(() => {
    handleAnswerRef.current = (t) => void handleAnswer(t);
  }, [handleAnswer]);

  const start = useCallback(async () => {
    const f = flow.current;
    f.alive = true;
    f.answers = EMPTY_VOICE_ANSWERS;
    f.editing = false;
    f.voiceOn = true;
    setVoiceOn(true);
    setMicProblem("");
    setAnswers(EMPTY_VOICE_ANSWERS);
    setBubbles([]);
    setError("");
    setPhase("running");
    await goStep(
      "name",
      "Hello, I'm the PhysioOnClick assistant. I'll ask a few quick questions to request your home visit, and read each answer back so you can check it. You can type instead at any time, and say stop to leave.",
    );
  }, [goStep]);

  const close = useCallback(() => {
    flow.current.alive = false;
    stopAudio();
    setPhase("idle");
  }, [stopAudio]);

  const toggleMic = () => {
    if (listening) {
      stopAudio();
      return;
    }
    flow.current.voiceOn = true;
    setVoiceOn(true);
    setMicProblem("");
    stopAudio();
    listen();
  };

  const edit = (target: VoiceStep) => {
    const f = flow.current;
    stopAudio();
    f.editing = true;
    void goStep(target, "Okay.");
  };

  if (phase === "idle") {
    return (
      <div className="voice-assistant voice-assistant--closed">
        <button type="button" className="voice-assistant-open" onClick={() => void start()}>
          <Mic size={20} aria-hidden="true" />
          <span>
            <strong>Request by voice</strong>
            <small>Speak your answers instead of typing. About two minutes.</small>
          </span>
        </button>
      </div>
    );
  }

  const done = phase === "sent";
  const stopped = phase === "stopped";
  const atConsent = step === "consent" && phase === "running";

  return (
    <section className="voice-assistant" aria-label="Voice request assistant">
      <header className="voice-assistant-head">
        <h2>
          <Volume2 size={18} aria-hidden="true" /> Voice request
        </h2>
        <button type="button" className="voice-assistant-close" onClick={close} aria-label="Close voice assistant">
          <X size={18} aria-hidden="true" />
        </button>
      </header>

      <ol className="voice-assistant-steps" aria-label="Progress">
        {VOICE_STEPS.map((s) => {
          const idx = VOICE_STEPS.indexOf(s);
          const current = VOICE_STEPS.indexOf(step);
          const state = done || idx < current ? "done" : s === step ? "now" : "todo";
          return <li key={s} data-state={state} aria-current={state === "now" ? "step" : undefined}>{s === "consent" ? "Agree" : STEP_LABEL[s]}</li>;
        })}
      </ol>

      <div className="voice-assistant-log" aria-live="polite">
        {bubbles.map((b) => (
          <p key={b.id} className={`voice-bubble voice-bubble--${b.role}`}>{b.text}</p>
        ))}
        {heard ? <p className="voice-bubble voice-bubble--you voice-bubble--live">{heard}…</p> : null}
        <div ref={logEnd} />
      </div>

      {(answers.name || answers.phone || answers.postcode || answers.concern || answers.urgency) && !done ? (
        <dl className="voice-assistant-summary">
          {(["name", "phone", "postcode", "concern", "urgency"] as const).map((k) => {
            const value =
              k === "concern" ? optionLabel(VISIT_CONCERNS, answers.concern) : k === "urgency" ? optionLabel(URGENCY_OPTIONS, answers.urgency) : answers[k];
            if (!value) return null;
            return (
              <div key={k}>
                <dt>{STEP_LABEL[k]}</dt>
                <dd>
                  {value}{" "}
                  {!stopped ? (
                    <button type="button" onClick={() => edit(k)} className="voice-link">Change</button>
                  ) : null}
                </dd>
              </div>
            );
          })}
        </dl>
      ) : null}

      {atConsent ? (
        <div className="voice-assistant-consent">
          <ul>
            <li>You agree to our <Link href="/terms">terms</Link> and <Link href="/cancellation-policy">cancellation policy</Link>.</li>
            <li>You have read our <Link href="/privacy-policy">privacy policy</Link>, which explains how your information, including health information, is used to provide your care.</li>
            <li>You ask for your appointment within 14 days if that suits, and understand that once it has taken place you can&rsquo;t cancel it.</li>
          </ul>
          <button type="button" className="button primary" onClick={() => void send()}>
            <Send size={16} aria-hidden="true" /> I agree, send my request
          </button>
        </div>
      ) : null}

      {done ? (
        <p className="voice-assistant-done" role="status">
          Request sent. We usually call within a day from <a href={PRACTICE_PHONE_HREF}>{PRACTICE_PHONE}</a>.
        </p>
      ) : null}
      {stopped ? (
        <p className="voice-assistant-done" role="status">
          Nothing has been sent. Call us on <a href={PRACTICE_PHONE_HREF}>{PRACTICE_PHONE}</a>, or use the forms below. In an emergency call 999 or NHS 24 on 111.
        </p>
      ) : null}
      {error ? <p className="voice-assistant-error" role="alert">{error}</p> : null}
      {micProblem ? <p className="voice-assistant-error" role="alert">{micProblem}</p> : null}
      {!canListen && !done && !stopped ? (
        <p className="voice-assistant-note">This browser can&rsquo;t listen, so I&rsquo;ll speak and you type your answers below. Chrome or Safari can also listen.</p>
      ) : null}

      {!done && !stopped ? (
        <form
          className="voice-assistant-input"
          onSubmit={(e) => {
            e.preventDefault();
            const value = typed;
            setTyped("");
            void handleAnswer(value);
          }}
        >
          {canListen ? (
            <button
              type="button"
              className={`voice-mic${listening ? " voice-mic--on" : ""}`}
              onClick={toggleMic}
              aria-pressed={listening}
              aria-label={listening ? "Stop listening" : "Start listening"}
              disabled={phase === "sending"}
            >
              {listening ? <Mic size={22} aria-hidden="true" /> : <MicOff size={22} aria-hidden="true" />}
            </button>
          ) : null}
          <label className="sr-only" htmlFor="voice-typed">Type your answer</label>
          <input
            id="voice-typed"
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            placeholder={listening ? "Listening… or type here" : speaking ? "Speaking…" : "Type your answer"}
            autoComplete="off"
            disabled={phase === "sending"}
          />
          <button type="submit" className="button secondary" disabled={!typed.trim() || phase === "sending"}>Answer</button>
        </form>
      ) : null}

      <p className="voice-assistant-note">
        Your browser turns your voice into text and may use its own speech service to do it. We don&rsquo;t record your voice; only the answers you confirm are sent.
        {voiceOn ? null : " Voice is off."}
      </p>
    </section>
  );
}
