"use client";

import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { FirebaseError } from "firebase/app";
import {
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  getRedirectResult,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  updateProfile
} from "firebase/auth";

import { auth, firebaseEnabled } from "@/lib/firebase";
import { track } from "@/lib/analytics";
import { trackGrowthEvent } from "@/lib/growth-tracking";
import { ensureAppUserRecord, ensurePatientRecord } from "@/lib/patient-account";
import { requestEmailVerification } from "@/lib/email-verification";
import { LIMITS, validateDob, validateEmail, validateName } from "@/lib/validation";
import { formatPersonName } from "@/lib/name-format";
import { PasswordInput } from "@/components/password-input";

// A Google sign-in creates the account on first use; both times then match.
function trackNewGoogleAccount(user: { metadata?: { creationTime?: string; lastSignInTime?: string } }) {
  const made = user.metadata?.creationTime;
  if (made && made === user.metadata?.lastSignInTime) trackGrowthEvent("account_created", { method: "google" });
}

export function AuthPanel({
  role,
  redirectTo = "/patient",
  startWithSignup = false,
}: {
  role: "patient" | "admin";
  redirectTo?: string | null;
  /** Exercise library: most visitors there have no account yet. */
  startWithSignup?: boolean;
}) {
  const router = useRouter();
  const [mode, setMode] = useState<"signin" | "signup" | "magic-link">(startWithSignup ? "signup" : "signin");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [message, setMessage] = useState(
    firebaseEnabled ? "Use Firebase Authentication to sign in securely." : "Firebase Authentication is not configured yet."
  );
  const [messageTone, setMessageTone] = useState<"info" | "success" | "error">(firebaseEnabled ? "info" : "error");
  const isPatient = role === "patient";
  const isSignup = mode === "signup";

  function setStatus(nextMessage: string, tone: "info" | "success" | "error") {
    setMessage(nextMessage);
    setMessageTone(tone);
  }

  // "text-button" has no rule in globals.css (nothing renders it), so this
  // component defines its look inline — see report for the recommended
  // shared class. Keeping the className too so a future global rule "just
  // works" without another pass here.
  const textButtonStyle: React.CSSProperties = {
    background: "none",
    border: "none",
    padding: "0.4rem 0",
    color: "var(--primary)",
    fontWeight: 700,
    fontSize: 14,
    fontFamily: "inherit",
    cursor: "pointer",
  };

  function completePatientSignIn(successMessage: string) {
    if (redirectTo) {
      setStatus(`${successMessage} Redirecting you to your portal…`, "success");
      router.push(redirectTo);
      router.refresh();
    } else {
      setStatus(successMessage, "success");
    }
  }

  function runAfterSignIn(task: Promise<unknown>, label: string) {
    void task.catch((error) => {
      console.error(`${label} failed after sign-in`, error);
    });
  }

  useEffect(() => {
    if (!auth || !isPatient) return;
    getRedirectResult(auth)
      .then(async (result) => {
        if (!result) return;
        trackNewGoogleAccount(result.user);
        await ensurePatientRecord(result.user);
        completePatientSignIn("Google sign-in successful.");
      })
      .catch((error) => setStatus(parseAuthError(error), "error"));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function parseAuthError(error: unknown) {
    if (!(error instanceof FirebaseError)) {
      return "Authentication failed. Please try again.";
    }

    switch (error.code) {
      case "auth/invalid-credential":
      case "auth/wrong-password":
      case "auth/user-not-found":
        return "Your email or password is incorrect.";
      case "auth/email-already-in-use":
        return "This email is already registered. Try signing in instead.";
      case "auth/weak-password":
        return "Use a stronger password with at least 8 characters.";
      case "auth/popup-closed-by-user":
        return "Google sign-in was cancelled before it completed.";
      case "auth/popup-blocked":
      case "auth/operation-not-supported-in-this-environment":
        return "Popup sign-in is blocked here. We are redirecting you to Google instead.";
      case "auth/unauthorized-domain":
        return "This website domain is not yet authorised in Firebase Authentication.";
      case "auth/network-request-failed":
        return "We could not reach Firebase. Check your connection and try again.";
      case "auth/too-many-requests":
        return "Too many attempts were made. Please wait a moment and try again.";
      default:
        return "Authentication failed. Check Firebase settings and try again.";
    }
  }

  async function handleAuth(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const formData = new FormData(event.currentTarget);
    const email = String(formData.get("email")).trim();
    const password = String(formData.get("password"));
    const fullName = formatPersonName(String(formData.get("fullName") || ""), "");
    const dob = String(formData.get("dob") || "").trim();

    if (!auth) {
      setStatus("Firebase Authentication is not configured. Add your environment variables first.", "error");
      return;
    }

    const emailErr = validateEmail(email);
    if (emailErr) {
      setStatus(emailErr, "error");
      return;
    }
    if (isSignup) {
      const nameErr = validateName(fullName);
      if (nameErr) {
        setStatus(nameErr, "error");
        return;
      }
      const dobErr = validateDob(dob);
      if (dobErr) {
        setStatus(dobErr, "error");
        return;
      }
    }

    try {
      setIsSubmitting(true);
      setStatus("Checking your credentials securely…", "info");
      if (mode === "signup" && role === "patient") {
        const credential = await createUserWithEmailAndPassword(auth, email, password);
        if (fullName) {
          await updateProfile(credential.user, { displayName: fullName });
        }
        runAfterSignIn(ensurePatientRecord(credential.user, fullName, dob), "ensurePatientRecord");
        // Password sign-ups are never verified by Firebase on their own, and
        // carer access needs a verified email (lib/email-verification.ts).
        runAfterSignIn(requestEmailVerification(credential.user), "requestEmailVerification");
        track("sign_up", { method: "password" });
        trackGrowthEvent("account_created", { method: "password" });
        completePatientSignIn("Patient account created. We've emailed you a link to confirm your address.");
        return;
      }

      const credential = await signInWithEmailAndPassword(auth, email, password);
      if (role === "admin") {
        runAfterSignIn(
          ensureAppUserRecord(credential.user, credential.user.displayName || "", "admin"),
          "ensureAppUserRecord"
        );
        track("login", { method: "password", role: "admin" });
        setStatus("Admin sign-in successful. Redirecting…", "success");
        router.push("/admin");
        router.refresh();
      } else {
        runAfterSignIn(ensurePatientRecord(credential.user), "ensurePatientRecord");
        track("login", { method: "password", role: "patient" });
        completePatientSignIn("Patient sign-in successful.");
      }
    } catch (error) {
      setStatus(parseAuthError(error), "error");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleMagicLink(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const email = String(formData.get("email") || "").trim();
    const emailErr = validateEmail(email);
    if (emailErr) {
      setStatus(emailErr, "error");
      return;
    }
    try {
      setIsSubmitting(true);
      setStatus("Sending your sign-in link…", "info");
      const res = await fetch("/api/auth/magic-link", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, returnTo: window.location.pathname }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setStatus(data.error || "Could not send the link. Please try again.", "error");
      } else {
        track("magic_link_requested");
        setStatus(`Sign-in link sent to ${email}. Check your inbox.`, "success");
      }
    } catch {
      setStatus("Could not send the link. Please try again.", "error");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleGoogleSignIn() {
    if (!auth) {
      setStatus("Firebase Authentication is not configured. Add your environment variables first.", "error");
      return;
    }

    try {
      setIsSubmitting(true);
      setStatus("Opening Google sign-in…", "info");
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: "select_account" });
      const credential = await signInWithPopup(auth, provider);
      trackNewGoogleAccount(credential.user);
      runAfterSignIn(ensurePatientRecord(credential.user), "ensurePatientRecord");
      track("login", { method: "google", role: "patient" });
      completePatientSignIn("Google sign-in successful.");
    } catch (error) {
      if (error instanceof FirebaseError && (error.code === "auth/popup-blocked" || error.code === "auth/operation-not-supported-in-this-environment")) {
        const provider = new GoogleAuthProvider();
        provider.setCustomParameters({ prompt: "select_account" });
        await signInWithRedirect(auth, provider);
        return;
      }

      setStatus(parseAuthError(error), "error");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="panel auth-panel">
      <div className="auth-panel-header">
        <span className="auth-panel-eyebrow">{role === "admin" ? "Secure admin access" : startWithSignup ? "Free account" : "Patient access"}</span>
        <h3>
          {role === "admin"
            ? "Admin login"
            : isSignup
            ? "Create your account"
            : mode === "magic-link"
            ? "Sign in with a link"
            : "Sign in to continue"}
        </h3>
        <p className="muted">
          {role === "admin"
            ? "Use your secure admin credentials to access bookings, enquiries and patient operations."
            : mode === "magic-link"
            ? "Enter your booking email and we will send you a sign-in link. No password needed."
            : startWithSignup
            ? "Your saved exercises stay on your account, ready on any device."
            : "Use the same email you want to use for bookings, rehab updates and secure uploads."}
        </p>
      </div>

      {isPatient && mode !== "magic-link" ? (
        <div className="auth-provider-stack">
          <button className="auth-provider-button auth-provider-google" disabled={isSubmitting} onClick={handleGoogleSignIn} type="button">
            <span className="auth-provider-icon" aria-hidden="true">G</span>
            <span>Continue with Google</span>
          </button>
          <div className="auth-divider">
            <span>or use email &amp; password</span>
          </div>
        </div>
      ) : null}

      {mode === "magic-link" ? (
        <form className="auth-form" onSubmit={handleMagicLink}>
          <label>
            Email
            <input type="email" name="email" required autoComplete="email" placeholder="patient@example.com" maxLength={LIMITS.email} />
          </label>
          <button
            className="button primary"
            type="submit"
            disabled={isSubmitting}
            style={{ opacity: isSubmitting ? 0.7 : 1, cursor: isSubmitting ? "not-allowed" : "pointer" }}
          >
            {isSubmitting ? "Sending…" : "Send sign-in link"}
          </button>
        </form>
      ) : (
        <form className="auth-form" onSubmit={handleAuth}>
          {isSignup && isPatient ? (
            <>
              <label>
                Full name
                <input type="text" name="fullName" required minLength={2} maxLength={LIMITS.name} autoComplete="name" placeholder="Your full name" />
              </label>
              <label>
                Date of birth
                <input type="date" name="dob" required max={new Date().toISOString().slice(0, 10)} autoComplete="bday" />
                <span className="muted" style={{ fontSize: "var(--text-xs)", fontWeight: 400 }}>
                  So your physiotherapist can tailor your care to your age.
                </span>
              </label>
            </>
          ) : null}
          <label>
            Email
            <input type="email" name="email" required autoComplete="email" placeholder={role === "admin" ? "admin@physioonclick.co.uk" : "patient@example.com"} maxLength={LIMITS.email} />
          </label>
          <label>
            Password
            <PasswordInput name="password" required minLength={8} maxLength={LIMITS.password} autoComplete={isSignup ? "new-password" : "current-password"} />
          </label>
          <button
            className="button primary"
            type="submit"
            disabled={isSubmitting}
            style={{ opacity: isSubmitting ? 0.7 : 1, cursor: isSubmitting ? "not-allowed" : "pointer" }}
          >
            {isSubmitting ? "Please wait…" : isSignup ? (startWithSignup ? "Create free account" : "Create patient account") : "Continue"}
          </button>
        </form>
      )}

      {isPatient ? (
        <div className="auth-panel-footer">
          {mode === "magic-link" ? (
            <>
              <span className="muted">Prefer a password?</span>
              <button className="text-button" style={textButtonStyle} onClick={() => setMode("signin")} type="button">Sign in with password</button>
            </>
          ) : (
            <>
              <span className="muted">{isSignup ? "Already have an account?" : "Need a patient account?"}</span>
              <button className="text-button" style={textButtonStyle} onClick={() => setMode(isSignup ? "signin" : "signup")} type="button">
                {isSignup ? "Use sign in" : "Create account"}
              </button>
            </>
          )}
        </div>
      ) : null}

      {isPatient && mode !== "magic-link" ? (
        <div className="auth-panel-footer" style={{ marginTop: "0.5rem" }}>
          <span className="muted">Booked before? No password?</span>
          <button className="text-button" style={textButtonStyle} onClick={() => setMode("magic-link")} type="button">
            Send me a sign-in link
          </button>
        </div>
      ) : null}

      <p
        className={`auth-status auth-status-${messageTone}`}
        role={messageTone === "error" ? "alert" : "status"}
        aria-live={messageTone === "error" ? "assertive" : "polite"}
      >
        {message}
      </p>
    </div>
  );
}
