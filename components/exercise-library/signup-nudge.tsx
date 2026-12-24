"use client";

import { useState } from "react";

import { AccountPrompt } from "@/components/exercise-library/account-prompt";
import { trackGrowthEvent } from "@/lib/growth-tracking";
import { useAccountUser } from "@/lib/use-account-user";

/**
 * A visible one-line offer for signed-out visitors, so the free account is seen
 * before anyone tries to save. Hidden once signed in (and while still loading,
 * so a signed-in visitor never sees it flash).
 */
export function SignupNudge({ exerciseSlug }: { exerciseSlug: string }) {
  const user = useAccountUser();
  const [open, setOpen] = useState(false);

  if (user !== null) return null;

  return (
    <>
      <p className="exlib-signup-nudge">
        <strong>Free account:</strong> save this exercise and print your plan.{" "}
        <button
          type="button"
          className="exlib-signup-nudge__btn"
          onClick={() => {
            trackGrowthEvent("account_nudge_click", { exercise_slug: exerciseSlug });
            setOpen(true);
          }}
        >
          Create one
        </button>
      </p>
      {open ? (
        <AccountPrompt reason="Create a free account to save and print exercises." onClose={() => setOpen(false)} />
      ) : null}
    </>
  );
}
