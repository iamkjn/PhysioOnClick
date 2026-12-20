"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

import { AccountPrompt } from "@/components/exercise-library/account-prompt";
import { useVisitorRegion } from "@/components/region-switch";
import { getPlan, onPlanChange } from "@/lib/exercise-plan-store";
import { PAYMENT_CHOICE_SHORT } from "@/lib/home-visit-pricing";
import { useAccountUser } from "@/lib/use-account-user";
import { visitRequestHrefAbout } from "@/lib/visit-request";

/** Visible sign-up / sign-in card on the exercise pages, with the home-visit offer. */
export function AccountCta({ about, onLibrary = false }: { about: string; onLibrary?: boolean }) {
  const user = useAccountUser();
  const region = useVisitorRegion();
  const [mode, setMode] = useState<"signup" | "signin" | null>(null);
  const signedIn = Boolean(user);
  const [savedCount, setSavedCount] = useState(0);

  useEffect(() => {
    setSavedCount(getPlan().length);
    return onPlanChange((slugs) => setSavedCount(slugs.length));
  }, []);

  // On the library page the saved list sits right under this card, so "See my plan" would go nowhere.
  const nothingSaved = onLibrary && savedCount === 0;

  return (
    <aside className="exlib-account-cta" aria-label="Your free account">
      <p className="exlib-account-cta__title">
        <strong>{signedIn ? "You're signed in" : "Keep your exercises"}</strong>
      </p>
      <p>
        {signedIn
          ? `${nothingSaved ? "You haven’t saved any exercises yet. " : ""}Press “Add to my plan” on any exercise and it stays on your account.`
          : "Create a free account to add exercises to your plan and download them to print."}
      </p>
      <div className="exlib-account-cta__actions">
        {signedIn ? (
          onLibrary ? (
            nothingSaved ? (
              <a className="button primary" href="#exercise-browser">
                Browse exercises
              </a>
            ) : null
          ) : (
            <Link className="button primary" href="/exercises#my-plan">
              See my plan
            </Link>
          )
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
