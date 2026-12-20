"use client";

// Toggles an exercise in the visitor's localStorage "my plan" list. The store is
// read on mount (never during render, so SSR and first paint match), and the
// button stays in sync with other instances / other tabs via `onPlanChange`.

import { useEffect, useState } from "react";
import {
  addToPlan,
  getPlan,
  onPlanChange,
  removeFromPlan,
} from "@/lib/exercise-plan-store";
import { AccountPrompt } from "@/components/exercise-library/account-prompt";
import { useAccountUser } from "@/lib/use-account-user";
import { trackLibraryEvent } from "@/lib/analytics";
import { trackGrowthEvent } from "@/lib/growth-tracking";

export function AddToPlanButton({
  exerciseSlug,
  exerciseTitle,
}: {
  exerciseSlug: string;
  exerciseTitle: string;
}) {
  const [inPlan, setInPlan] = useState(false);
  const [wanted, setWanted] = useState(false);
  const user = useAccountUser();

  useEffect(() => {
    setInPlan(getPlan().includes(exerciseSlug));
    return onPlanChange((slugs) => setInPlan(slugs.includes(exerciseSlug)));
  }, [exerciseSlug]);

  function toggle() {
    if (inPlan) {
      setInPlan(removeFromPlan(exerciseSlug).includes(exerciseSlug));
      return;
    }
    setWanted(true);
  }

  // Saving needs an account: the click waits here until the visitor has one.
  useEffect(() => {
    if (!wanted || !user) return;
    setWanted(false);
    const nextPlan = addToPlan(exerciseSlug);
    setInPlan(nextPlan.includes(exerciseSlug));
    trackLibraryEvent("library_add_to_plan", exerciseSlug);
    trackGrowthEvent("exercise_plan_saved", {
      source: "exercise_detail",
      exercise_slug: exerciseSlug,
      exercise_title: exerciseTitle,
      saved_count: nextPlan.length,
    });
  }, [wanted, user, exerciseSlug, exerciseTitle]);

  return (
    <>
    <button
      type="button"
      className="exlib-add-btn"
      data-in-plan={inPlan ? "true" : "false"}
      aria-pressed={inPlan}
      onClick={toggle}
    >
      <span aria-hidden="true" className="exlib-add-btn__icon">
        {inPlan ? "✓" : "+"}
      </span>
      {inPlan ? "In your plan" : "Add to my plan"}
      <span className="sr-only">: {exerciseTitle}</span>
    </button>
    {wanted && user === null ? (
      <AccountPrompt reason="Create an account to save exercises." onClose={() => setWanted(false)} />
    ) : null}
    </>
  );
}
