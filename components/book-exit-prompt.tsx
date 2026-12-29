"use client";

import { X } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import {
  EXIT_PROMPT_SHOWN_KEY,
  EXIT_REASONS,
  IDLE_MS,
  MIN_TIME_ON_PAGE_MS,
  REQUEST_SENT_KEY,
} from "@/lib/book-exit-prompt";
import { currentVisitSource, trackGrowthEvent } from "@/lib/growth-tracking";
import { PARTIAL_ID_KEY } from "@/lib/partial-lead";
import { visitRequestErrors } from "@/lib/visit-request";

function stored(key: string) {
  try {
    return window.sessionStorage.getItem(key) === "1";
  } catch {
    return false;
  }
}

/**
 * A small "What stopped you?" card for people about to leave /book without
 * asking for an appointment. Desktop: the mouse heads for the browser's top
 * edge. Phones: no touch or key press for a while. Shown once per visit, never
 * after a request was sent, never to people who rejected analytics. One tap
 * answers it; nothing typed is collected.
 */
export function BookExitPrompt() {
  const [open, setOpen] = useState(false);
  const [thanked, setThanked] = useState(false);
  const [called, setCalled] = useState(false);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [ok, setOk] = useState(false);
  const [problem, setProblem] = useState("");
  const [sending, setSending] = useState(false);
  const arrived = useRef(0);

  useEffect(() => {
    arrived.current = Date.now();
    try {
      if (window.localStorage.getItem("poc-cookie-consent") === "denied") return;
    } catch {
      // storage blocked: carry on
    }
    if (stored(EXIT_PROMPT_SHOWN_KEY)) return;

    const show = () => {
      if (stored(EXIT_PROMPT_SHOWN_KEY) || stored(REQUEST_SENT_KEY)) return;
      if (Date.now() - arrived.current < MIN_TIME_ON_PAGE_MS) return;
      try {
        window.sessionStorage.setItem(EXIT_PROMPT_SHOWN_KEY, "1");
      } catch {
        // shown again next page load at worst
      }
      trackGrowthEvent("booking_exit_prompt_shown", { source: "book_page" });
      setOpen(true);
    };

    const onMouseOut = (event: MouseEvent) => {
      if (event.clientY <= 0 && !event.relatedTarget) show();
    };
    document.addEventListener("mouseout", onMouseOut);

    let idle: ReturnType<typeof setTimeout> | undefined;
    const touch = window.matchMedia?.("(hover: none)").matches ?? false;
    const resetIdle = () => {
      if (idle) clearTimeout(idle);
      idle = setTimeout(show, IDLE_MS);
    };
    if (touch) {
      resetIdle();
      for (const name of ["touchstart", "keydown", "scroll"]) window.addEventListener(name, resetIdle, { passive: true });
    }

    return () => {
      document.removeEventListener("mouseout", onMouseOut);
      if (idle) clearTimeout(idle);
      for (const name of ["touchstart", "keydown", "scroll"]) window.removeEventListener(name, resetIdle);
    };
  }, []);

  useEffect(() => {
    if (!thanked && !called) return;
    const t = setTimeout(() => setOpen(false), called ? 4000 : 2500);
    return () => clearTimeout(t);
  }, [thanked, called]);

  async function askForCall(event: React.FormEvent) {
    event.preventDefault();
    const found = visitRequestErrors({ name, phone, email: "", quick: true });
    if (found.name || found.phone) {
      setProblem(found.name || found.phone || "");
      return;
    }
    if (!ok) {
      setProblem("Tick the box so we can ring you.");
      return;
    }
    setSending(true);
    setProblem("");
    let partialId = "";
    try {
      partialId = window.sessionStorage.getItem(PARTIAL_ID_KEY) ?? "";
    } catch {
      // Storage blocked: nothing to tidy up.
    }
    try {
      const res = await fetch("/api/visit-request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          phone,
          email: "",
          note: "Asked for a call back when leaving the booking form.",
          quick: true,
          consent: true,
          partialId,
          channel: currentVisitSource().channel,
        }),
      });
      const json = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!res.ok || !json.ok) throw new Error(json.error);
      trackGrowthEvent("exit_callback_sent", { source: "book_page" });
      trackGrowthEvent("visit_request_sent", { source: "exit_prompt" });
      try {
        window.sessionStorage.setItem(REQUEST_SENT_KEY, "1");
      } catch {
        // Storage blocked: at worst the card can show again.
      }
      setCalled(true);
    } catch (error) {
      setProblem((error as Error).message || "Sorry, that didn't send. Please call or WhatsApp us.");
    } finally {
      setSending(false);
    }
  }

  if (!open) return null;

  return (
    <div className="book-exit" role="dialog" aria-labelledby="book-exit-title">
      <button type="button" className="book-exit-close" aria-label="Close" onClick={() => setOpen(false)}>
        <X aria-hidden="true" />
      </button>
      {called ? (
        <p className="book-exit-thanks">Thank you. We&rsquo;ll ring you, usually within a day.</p>
      ) : thanked ? (
        <p className="book-exit-thanks">Thank you, that helps us improve.</p>
      ) : (
        <>
          <h2 id="book-exit-title">Would you rather we ring you?</h2>
          <p className="muted">Leave your name and number and we&rsquo;ll call to sort it out with you. Nothing to pay.</p>
          <form className="book-exit-call" noValidate onSubmit={(e) => void askForCall(e)}>
            <input
              aria-label="Your name"
              placeholder="Your name"
              autoComplete="name"
              maxLength={80}
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
            <input
              aria-label="Your phone number"
              placeholder="Phone number"
              type="tel"
              autoComplete="tel"
              maxLength={20}
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
            />
            <label className="request-check">
              <input type="checkbox" checked={ok} onChange={(e) => setOk(e.target.checked)} />
              <span>OK to ring me about this. <a href="/privacy-policy">Privacy</a></span>
            </label>
            {problem ? (
              <p className="field-error" role="alert">
                {problem}
              </p>
            ) : null}
            <button type="submit" className="button primary" disabled={sending}>
              {sending ? "Sending…" : "Ring me"}
            </button>
          </form>
          <p className="muted book-exit-or">Or tell us what stopped you:</p>
          <div className="book-exit-options">
            {EXIT_REASONS.map((reason) => (
              <button
                key={reason.id}
                type="button"
                onClick={() => {
                  trackGrowthEvent("booking_exit_reason", { source: "book_page", reason: reason.id });
                  setThanked(true);
                }}
              >
                {reason.label}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
