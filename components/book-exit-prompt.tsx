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
import { trackGrowthEvent } from "@/lib/growth-tracking";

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
    if (!thanked) return;
    const t = setTimeout(() => setOpen(false), 2500);
    return () => clearTimeout(t);
  }, [thanked]);

  if (!open) return null;

  return (
    <div className="book-exit" role="dialog" aria-labelledby="book-exit-title">
      <button type="button" className="book-exit-close" aria-label="Close" onClick={() => setOpen(false)}>
        <X aria-hidden="true" />
      </button>
      {thanked ? (
        <p className="book-exit-thanks">Thank you, that helps us improve.</p>
      ) : (
        <>
          <h2 id="book-exit-title">Before you go, what stopped you?</h2>
          <p className="muted">One tap is plenty. We don&rsquo;t record anything else.</p>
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
