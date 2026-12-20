"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { FirebaseError } from "firebase/app";
import {
  EmailAuthProvider,
  isSignInWithEmailLink,
  linkWithCredential,
  signInWithEmailLink,
  signOut,
  type Auth,
  type User,
  type UserCredential,
} from "firebase/auth";

import { auth } from "@/lib/firebase";
import { track } from "@/lib/analytics";
import { ensurePatientRecord } from "@/lib/patient-account";
import { validateEmail, LIMITS } from "@/lib/validation";
import { forgetGuestBooking, guestBookingMatches } from "@/lib/guest-booking";
import { SetPasswordForm } from "@/components/set-password-form";

type Stage =
  | "verifying"
  | "needs-email"
  | "signing-in"
  | "success"
  | "set-password"
  | "password-saved"
  | "error";

/**
 * True only when the server positively says this account has no password
 * (an emailed-link-only account). Any failure keeps the old behaviour: no
 * offer, straight on to the portal.
 */
async function accountLacksPassword(idToken: string): Promise<boolean> {
  try {
    const res = await fetch("/api/auth/password-status", {
      headers: { Authorization: `Bearer ${idToken}` },
    });
    if (!res.ok) return false;
    const data = (await res.json()) as { hasPassword?: unknown };
    return data.hasPassword === false;
  } catch {
    return false;
  }
}

// Only these in-app destinations are legitimate post-sign-in landing spots.
// The emailed link (and its query string) is attacker-editable once it sits in an
// inbox, so this is validated here too, not just server-side when the link is issued.
const ALLOWED_RETURN_PATHS = new Set<string>(["/book", "/patient", "/patient/assessment"]);

const EXERCISE_PATH = /^\/exercises(\/[a-z0-9-]+){0,2}$/;

function sanitizeReturnPath(value: string | null): string {
  return value && (ALLOWED_RETURN_PATHS.has(value) || EXERCISE_PATH.test(value)) ? value : "/patient";
}

/**
 * Completes the magic link. If this browser holds the anonymous session of a
 * guest checkout made with this same email (see lib/guest-booking.ts), the
 * email is LINKED to that session instead of signing in fresh — the uid stays
 * the same, so the pre-payment assessment and booking written under it become
 * this permanent account's with no migration. Everyone else (including a
 * different person on a shared browser) gets the normal signInWithEmailLink.
 */
async function signInOrClaimGuestAccount(
  firebaseAuth: Auth,
  email: string,
  href: string,
): Promise<UserCredential> {
  // auth.currentUser is null until the persisted session has been restored.
  await firebaseAuth.authStateReady();
  const current = firebaseAuth.currentUser;
  if (current && guestBookingMatches(current, email)) {
    try {
      const upgraded = await linkWithCredential(current, EmailAuthProvider.credentialWithLink(email, href));
      forgetGuestBooking();
      return upgraded;
    } catch (error) {
      const code = error instanceof FirebaseError ? error.code : "";
      if (code !== "auth/email-already-in-use" && code !== "auth/credential-already-in-use") throw error;
      // The email already belongs to a full account (a returning patient who
      // booked as a guest): sign in to that account instead. Dropping the
      // guest session first means a retry with a fresh link can't loop back
      // into this branch if the failed link attempt used up this one.
      forgetGuestBooking();
      await signOut(firebaseAuth);
    }
  }
  return signInWithEmailLink(firebaseAuth, email, href);
}

function VerifyPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [stage, setStage] = useState<Stage>("verifying");
  const [emailInput, setEmailInput] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [linkSent, setLinkSent] = useState(false);
  const [signedInUser, setSignedInUser] = useState<User | null>(null);
  const redirectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Computed once per render from the URL, shared by the auto-redirect and
  // the manual "Continue now" fallback so both always agree on where to go.
  const destination = sanitizeReturnPath(searchParams.get("returnTo"));

  useEffect(() => {
    return () => {
      if (redirectTimerRef.current) clearTimeout(redirectTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!auth) return;
    const href = window.location.href;
    if (!isSignInWithEmailLink(auth, href)) {
      setStage("error");
      setErrorMessage("This link is not a valid sign-in link.");
      return;
    }
    const emailFromUrl = searchParams.get("email");
    if (emailFromUrl) {
      void completeSignIn(emailFromUrl, href);
    } else {
      setStage("needs-email");
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function completeSignIn(email: string, href: string) {
    if (!auth) return;
    setStage("signing-in");
    try {
      const credential = await signInOrClaimGuestAccount(auth, email, href);
      await ensurePatientRecord(credential.user, credential.user.displayName || "");
      const idToken = await credential.user.getIdToken();
      await fetch("/api/auth/link-bookings", {
        method: "POST",
        headers: { Authorization: `Bearer ${idToken}` },
      }).catch(() => { /* non-blocking */ });
      track("login", { method: "magic_link", role: "patient" });
      // Offer a password to people heading to the portal whose account has
      // none, so next time they can sign in without waiting for an email.
      // Booking / assessment flows go straight on.
      if (destination === "/patient" && (await accountLacksPassword(idToken))) {
        setSignedInUser(credential.user);
        setStage("set-password");
        return;
      }
      setStage("success");
      redirectTimerRef.current = setTimeout(() => router.push(destination), 1500);
    } catch (error) {
      const code = error instanceof FirebaseError ? error.code : "";
      if (code === "auth/invalid-action-code" || code === "auth/expired-action-code") {
        setErrorMessage("This link has expired or has already been used.");
      } else if (code === "auth/invalid-email") {
        setErrorMessage("The email address does not match the one used to book. Please try again.");
        setStage("needs-email");
        setLinkSent(false);
        return;
      } else {
        setErrorMessage("Sign-in failed. Please request a new link.");
      }
      setStage("error");
    }
  }

  async function handleEmailSubmit(e: React.FormEvent) {
    e.preventDefault();
    const emailErr = validateEmail(emailInput);
    if (emailErr) {
      setErrorMessage(emailErr);
      return;
    }
    setIsSubmitting(true);
    await completeSignIn(emailInput.trim(), window.location.href);
    setIsSubmitting(false);
  }

  async function requestNewLink() {
    const email = emailInput.trim() || searchParams.get("email") || "";
    const emailErr = validateEmail(email);
    if (emailErr) {
      setErrorMessage(emailErr);
      return;
    }
    setIsSubmitting(true);
    setLinkSent(false);
    try {
      const res = await fetch("/api/auth/magic-link", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, returnTo: destination }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (res.ok && data.ok) {
        setErrorMessage(`A new sign-in link has been sent to ${email}. Check your inbox.`);
        setLinkSent(true);
      } else {
        setErrorMessage(data.error || "Could not send a new link. Please try again.");
      }
    } catch {
      setErrorMessage("Could not send a new link. Please try again.");
    }
    setIsSubmitting(false);
  }

  return (
    <div className="site-shell">
      <section className="page-section" style={{ maxWidth: 480, margin: "80px auto", padding: "0 1rem" }}>
        <div className="panel" style={{ padding: "2rem" }}>
          {stage === "verifying" && (
            <div role="status" aria-live="polite">
              <h1>Verifying your link&hellip;</h1>
              <p className="muted">Just a moment while we check your sign-in link.</p>
            </div>
          )}

          {stage === "needs-email" && (
            <>
              <h1>Confirm your email</h1>
              <p className="muted">
                For security, please enter the email address you used when booking your appointment.
              </p>
              {errorMessage && (
                <p className="auth-status auth-status-error" role="alert">
                  {errorMessage}
                </p>
              )}
              <form onSubmit={handleEmailSubmit} style={{ marginTop: "1.5rem" }}>
                <label htmlFor="verify-email-input">
                  Email address
                  <input
                    id="verify-email-input"
                    type="email"
                    autoComplete="email"
                    value={emailInput}
                    onChange={(e) => setEmailInput(e.target.value)}
                    required
                    maxLength={LIMITS.email}
                    placeholder="patient@example.com"
                    style={{ marginTop: "0.5rem" }}
                  />
                </label>
                <button
                  className="button primary full-width"
                  type="submit"
                  disabled={isSubmitting}
                  style={{ marginTop: "1rem" }}
                >
                  {isSubmitting ? "Signing you in…" : "Continue"}
                </button>
              </form>
            </>
          )}

          {stage === "signing-in" && (
            <div role="status" aria-live="polite">
              <h1>Signing you in&hellip;</h1>
              <p className="muted">Creating your patient account and linking your appointment.</p>
            </div>
          )}

          {stage === "success" && (
            <div role="status" aria-live="polite">
              <h1>You are in!</h1>
              <p className="muted">Redirecting you to your patient portal&hellip;</p>
              <button
                type="button"
                className="button primary full-width"
                style={{ marginTop: "1rem" }}
                onClick={() => {
                  if (redirectTimerRef.current) clearTimeout(redirectTimerRef.current);
                  router.push(destination);
                }}
              >
                Continue now
              </button>
            </div>
          )}

          {stage === "set-password" && signedInUser && (
            <div>
              <h1>You are in!</h1>
              <p style={{ margin: "0.75rem 0 0" }}>
                <strong>Would you like a password?</strong> Then next time you can sign in with your email and
                password, without waiting for an email.
              </p>
              <div style={{ marginTop: "1.25rem" }}>
                <SetPasswordForm
                  user={signedInUser}
                  submitLabel="Save my password"
                  onSaved={() => setStage("password-saved")}
                />
              </div>
              <button
                type="button"
                className="button secondary full-width"
                style={{ marginTop: "0.75rem" }}
                onClick={() => router.push(destination)}
              >
                Skip for now
              </button>
              <p className="muted" style={{ margin: "0.75rem 0 0", fontSize: "0.85rem" }}>
                You can also do this later from your account page.
              </p>
            </div>
          )}

          {stage === "password-saved" && (
            <div role="status" aria-live="polite">
              <h1>Password saved</h1>
              <p style={{ margin: "0.75rem 0 0" }}>Next time you want to sign in:</p>
              <ol style={{ margin: "0.5rem 0 0", paddingLeft: "1.25rem" }}>
                <li>Go to <strong>physioonclick.co.uk/patient</strong></li>
                <li>Type your email{signedInUser?.email ? <> (<strong>{signedInUser.email}</strong>)</> : null} and your new password</li>
                <li>Press <strong>Continue</strong></li>
              </ol>
              <p className="muted" style={{ margin: "0.75rem 0 0", fontSize: "0.85rem" }}>
                Forgot it? Tap &ldquo;Send me a sign-in link&rdquo; on the same page instead.
              </p>
              <button
                type="button"
                className="button primary full-width"
                style={{ marginTop: "1rem" }}
                onClick={() => router.push(destination)}
              >
                Go to my page
              </button>
            </div>
          )}

          {stage === "error" && linkSent && (
            <div role="status" aria-live="polite">
              <h1>Link sent</h1>
              <p className="auth-status auth-status-success">{errorMessage}</p>
            </div>
          )}

          {stage === "error" && !linkSent && (
            <div role="alert">
              <h1>Something went wrong</h1>
              <p className="auth-status auth-status-error">{errorMessage}</p>
              <label htmlFor="verify-recovery-email" style={{ marginTop: "1rem", display: "block" }}>
                Your booking email
                <input
                  id="verify-recovery-email"
                  type="email"
                  autoComplete="email"
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                  required
                  maxLength={LIMITS.email}
                  placeholder="patient@example.com"
                  style={{ marginTop: "0.5rem" }}
                />
              </label>
              <button
                className="button primary full-width"
                type="button"
                onClick={requestNewLink}
                disabled={isSubmitting || !emailInput.trim()}
                style={{ marginTop: "1rem" }}
              >
                {isSubmitting ? "Sending…" : "Send me a new link"}
              </button>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

export default function VerifyPageWrapper() {
  return (
    <Suspense
      fallback={
        <div className="site-shell">
          <section className="page-section" style={{ maxWidth: 480, margin: "80px auto", padding: "0 1rem" }}>
            <div className="panel" style={{ padding: "2rem" }} role="status" aria-live="polite">
              <p className="muted">Loading&hellip;</p>
            </div>
          </section>
        </div>
      }
    >
      <VerifyPage />
    </Suspense>
  );
}
