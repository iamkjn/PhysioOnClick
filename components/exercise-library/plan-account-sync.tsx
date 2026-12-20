"use client";

import { doc, getDoc, setDoc } from "firebase/firestore";
import { useEffect } from "react";

import { addToPlan, getPlan, onPlanChange } from "@/lib/exercise-plan-store";
import { db } from "@/lib/firebase";
import { useAccountUser } from "@/lib/use-account-user";

/** Keeps the browser's saved exercises on the signed-in account. Renders nothing. */
export function PlanAccountSync() {
  const user = useAccountUser();

  useEffect(() => {
    if (!user || !db) return;
    const ref = doc(db, "patients", user.uid);
    let stop = () => {};
    let cancelled = false;
    const save = (slugs: string[]) =>
      setDoc(ref, { savedExercises: slugs }, { merge: true }).catch((error) =>
        console.error("saving the exercise list failed", error),
      );

    getDoc(ref)
      .then((snap) => {
        if (cancelled) return;
        const remote: unknown = snap.data()?.savedExercises;
        if (Array.isArray(remote)) {
          remote.filter((s): s is string => typeof s === "string").forEach(addToPlan);
        }
        if (getPlan().length > 0) void save(getPlan());
        stop = onPlanChange((slugs) => void save(slugs));
      })
      .catch((error) => console.error("loading the exercise list failed", error));

    return () => {
      cancelled = true;
      stop();
    };
  }, [user]);

  return null;
}
