"use client";

import { useEffect } from "react";

import { AuthPanel } from "@/components/auth-panel";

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
