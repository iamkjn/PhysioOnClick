"use client";

import { useState } from "react";
import Link from "next/link";

import { AccountPrompt } from "@/components/exercise-library/account-prompt";
import { useVisitorRegion } from "@/components/region-switch";
import { PAYMENT_CHOICE_SHORT } from "@/lib/home-visit-pricing";
import { useAccountUser } from "@/lib/use-account-user";
import { visitRequestHrefAbout } from "@/lib/visit-request";

/** Visible sign-up / sign-in card on the exercise pages, with the home-visit offer. */
export function AccountCta({ about }: { about: string }) {
  const user = useAccountUser();
  const region = useVisitorRegion();
  const [mode, setMode] = useState<"signup" | "signin" | null>(null);
  const signedIn = Boolean(user);

  return (
    <aside className="exlib-account-cta" aria-label="Your free account">
      <p className="exlib-account-cta__title">
        <strong>{signedIn ? "You're signed in" : "Keep your exercises"}</strong>
      </p>
      <p>
        {signedIn
          ? "Press “Add to my plan” on any exercise and it stays on your account."
          : "Create a free account to add exercises to your plan and download them to print."}
      </p>
      <div className="exlib-account-cta__actions">
        {signedIn ? (
          <Link className="button primary" href="/exercises#my-plan">
            See my plan
          </Link>
        ) : (
          <>
            <button type="button" className="button primary" onClick={() => setMode("signup")}>
              Create free account
            </button>
            <button type="button" className="button secondary" onClick={() => setMode("signin")}>
              Sign in
            </button>
          </>
        )}
      </div>
      {region !== "overseas" ? (
        <p className="exlib-account-cta__visit">
          Want a physio to check your exercises?{" "}
          <Link className="inline-link" href={visitRequestHrefAbout(about)}>
            Reserve your visit
          </Link>
          . {PAYMENT_CHOICE_SHORT}
        </p>
      ) : null}
      {mode && !signedIn ? (
        <AccountPrompt
          reason={mode === "signup" ? "Create your free account." : "Sign in to your account."}
          signIn={mode === "signin"}
          onClose={() => setMode(null)}
        />
      ) : null}
    </aside>
  );
}
