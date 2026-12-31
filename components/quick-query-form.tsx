"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import { FREE_CHAT_LEAD, FREE_CHAT_NOTE, isFreeChatAbout } from "@/lib/free-chat";
import { currentVisitSource, trackGrowthEvent } from "@/lib/growth-tracking";
import { VISIT_NOTE_MAX, visitRequestErrors, type RequestField } from "@/lib/visit-request";

// Kept in this tab so reading the privacy policy and pressing back loses nothing.
const DRAFT_KEY = "poc-quick-query";
const FREE_CHAT_KEY = "poc-quick-query-free-chat";

/**
 * Name and number (email optional): the practice calls back. With
 * `offerFreeChat`, a "free chat" box is shown: the same call-back request with
 * a first line in the note, so the physio knows the visitor wants the free
 * 15-minute chat before booking. Only /request-visit offers it for now.
 */
export function QuickQueryForm({ offerFreeChat = false }: { offerFreeChat?: boolean } = {}) {
  const [values, setValues] = useState({ name: "", phone: "", email: "", note: "" });
  const [freeChat, setFreeChat] = useState(false);
  const [consent, setConsent] = useState(false);
  const [errors, setErrors] = useState<Partial<Record<RequestField, string>>>({});
  const [problem, setProblem] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const honeypot = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let draft: Partial<typeof values> | null = null;
    let draftFreeChat = false;
    try {
      draft = JSON.parse(window.sessionStorage.getItem(DRAFT_KEY) ?? "null");
      draftFreeChat = window.sessionStorage.getItem(FREE_CHAT_KEY) === "1";
    } catch {
      // Storage blocked or unreadable: start empty.
    }
    // ?about= (service, price and exercise pages) says what the call is about.
    const about = new URLSearchParams(window.location.search).get("about")?.trim().slice(0, 120);
    // The free-chat link ticks the box instead of writing an "About:" line.
    const wantsFreeChat = offerFreeChat && isFreeChatAbout(about);
    if (offerFreeChat && (wantsFreeChat || draftFreeChat)) setFreeChat(true);
    setValues((current) => {
      const next = { ...current, ...draft };
      return { ...next, note: next.note || (about && !wantsFreeChat ? `About: ${about}\n` : "") };
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- read once on arrival
  }, []);

  function change(key: "name" | "phone" | "email" | "note", value: string) {
    const next = { ...values, [key]: value };
    setValues(next);
    try {
      window.sessionStorage.setItem(DRAFT_KEY, JSON.stringify(next));
    } catch {
      // Storage blocked: just not remembered.
    }
  }

  function toggleFreeChat(on: boolean) {
    setFreeChat(on);
    try {
      window.sessionStorage.setItem(FREE_CHAT_KEY, on ? "1" : "0");
    } catch {
      // Storage blocked: just not remembered.
    }
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    // The chat line goes first in the note, so the physio sees it straight away.
    const note = offerFreeChat && freeChat ? `${FREE_CHAT_NOTE}\n${values.note}`.trimEnd() : values.note;
    const found = visitRequestErrors({ ...values, note, quick: true });
    setErrors(found);
    setProblem(
      found.note ? "Please shorten your question a little." : consent ? "" : "Tick the box so we can contact you.",
    );
    if (Object.keys(found).length || !consent) return;
    setState("sending");
    try {
      const res = await fetch("/api/visit-request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...values,
          note,
          quick: true,
          consent,
          hp_ref: honeypot.current?.value ?? "",
          channel: currentVisitSource().channel,
        }),
      });
      const json = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!res.ok || !json.ok) throw new Error(json.error);
      try {
        window.sessionStorage.removeItem(DRAFT_KEY);
        window.sessionStorage.removeItem(FREE_CHAT_KEY);
      } catch {
        // Storage blocked: nothing was kept.
      }
      trackGrowthEvent("visit_request_sent", { source: "quick_query" });
      setState("sent");
    } catch (error) {
      setProblem((error as Error).message || "Sorry, that didn't send. Please call or WhatsApp us.");
      setState("idle");
    }
  }

  if (state === "sent") {
    return (
      <p role="status">
        <strong>Thanks.</strong> We&rsquo;ll call you, usually within a day.
      </p>
    );
  }

  const field = (key: "name" | "phone" | "email", label: React.ReactNode, type: string, autoComplete: string) => (
    <label htmlFor={`quick-${key}`}>
      <span>{label}</span>
      <input
        id={`quick-${key}`}
        type={type}
        autoComplete={autoComplete}
        value={values[key]}
        maxLength={120}
        onChange={(e) => change(key, e.target.value)}
        aria-invalid={errors[key] ? true : undefined}
      />
      {errors[key] ? <span className="field-error">{errors[key]}</span> : null}
    </label>
  );

  return (
    <form className="visit-request-form" noValidate onSubmit={(e) => void submit(e)} aria-label="Quick query">
      <div className="contact-form-honeypot" aria-hidden="true">
        <input ref={honeypot} name="hp_ref" type="text" tabIndex={-1} autoComplete="off" data-1p-ignore data-lpignore="true" />
      </div>
      {offerFreeChat ? (
        <label className="request-check free-chat-option" htmlFor="quick-free-chat">
          <input
            id="quick-free-chat"
            type="checkbox"
            checked={freeChat}
            onChange={(e) => toggleFreeChat(e.target.checked)}
          />
          <span>
            <strong>Start with the free 15-minute chat</strong>
            <span className="free-chat-option__detail">{FREE_CHAT_LEAD}.</span>
          </span>
        </label>
      ) : null}
      {field("name", "Full name", "text", "name")}
      {field("phone", "Contact number", "tel", "tel")}
      {field(
        "email",
        <>
          Email address <span className="muted">(optional)</span>
        </>,
        "email",
        "email",
      )}
      <label htmlFor="quick-note">
        <span>
          Your question <span className="muted">(optional)</span>
        </span>
        <textarea
          id="quick-note"
          rows={3}
          maxLength={offerFreeChat && freeChat ? VISIT_NOTE_MAX - FREE_CHAT_NOTE.length - 1 : VISIT_NOTE_MAX}
          value={values.note}
          onChange={(e) => change("note", e.target.value)}
        />
      </label>
      <label className="request-check">
        <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
        <span>
          I agree to the <Link href="/privacy-policy">privacy policy</Link> and to being contacted about my question.
        </span>
      </label>
      {problem ? (
        <p className="field-error" role="alert">
          {problem}
        </p>
      ) : null}
      <button className="button secondary full-width" type="submit" disabled={state === "sending"}>
        {state === "sending" ? "Sending…" : "Ring me back"}
      </button>
    </form>
  );
}
