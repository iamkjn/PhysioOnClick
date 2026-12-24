"use client";

import { useEffect } from "react";

import { AuthPanel } from "@/components/auth-panel";
import { trackGrowthEvent } from "@/lib/growth-tracking";

/** Sign in or create an account without leaving the exercise page. */
export function AccountPrompt({
  reason,
  onClose,
  signIn = false,
}: {
  reason: string;
  onClose: () => void;
  signIn?: boolean;
}) {
  // Shown / closed are counted so the Growth tab can tell a prompt nobody sees
  // from one people open and walk away from.
  useEffect(() => {
    trackGrowthEvent("account_prompt_shown", { reason });
    return () => trackGrowthEvent("account_prompt_closed", { reason });
  }, [reason]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="exlib-account" role="dialog" aria-modal="true" aria-label={reason}>
      <div className="exlib-account__box">
        <div className="exlib-account__head">
          <p>
            <strong>{reason}</strong> It&rsquo;s free. Reading the exercises never needs an account.
          </p>
          <button type="button" className="button secondary small" onClick={onClose} autoFocus>
            Close
          </button>
        </div>
        <AuthPanel role="patient" redirectTo={null} startWithSignup={!signIn} />
      </div>
    </div>
  );
}
