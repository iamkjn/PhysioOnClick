"use client";

// "How many people" tiles: who saved an exercise and who created an account,
// for the chosen day and since tracking began. A person is one browser.

import Link from "next/link";
import { useEffect, useState } from "react";
import { collection, getDocs, limit, query, where } from "firebase/firestore";
import { BookmarkCheck, UserPlus } from "lucide-react";

import { db } from "@/lib/firebase";

type Row = { event?: string; sessionId?: string; path?: string; params?: Record<string, unknown> };

const TOTAL_LIMIT = 5000;

export function peopleFor(rows: Row[], event: string) {
  const ids = new Set<string>();
  for (const row of rows) {
    if (row.event !== event || !row.sessionId) continue;
    if (row.path?.startsWith("/admin") || row.path?.startsWith("/codex-") || row.params?.source === "smoke_test") continue;
    ids.add(row.sessionId);
  }
  return ids.size;
}

export function ExerciseAccountStats({
  events,
  phrase,
  savedHref,
  accountsHref,
}: {
  events: Row[];
  phrase: string;
  savedHref: string;
  accountsHref: string;
}) {
  const [all, setAll] = useState<Row[] | null>(null);

  useEffect(() => {
    let live = true;
    (async () => {
      try {
        if (!db) return;
        const snapshot = await getDocs(
          query(collection(db, "growthEvents"), where("event", "in", ["exercise_plan_saved", "account_created"]), limit(TOTAL_LIMIT)),
        );
        if (live) setAll(snapshot.docs.map((doc) => doc.data() as Row));
      } catch {
        // The day's numbers still show without the running total.
      }
    })();
    return () => {
      live = false;
    };
  }, []);

  const total = (event: string) =>
    all === null ? "Total not loaded" : `${peopleFor(all, event)}${all.length >= TOTAL_LIMIT ? "+" : ""} since tracking started`;

  return (
    <>
      <Link className="admin-growth-stat admin-growth-stat-link" href={savedHref}>
        <BookmarkCheck aria-hidden="true" />
        <span>People who added to their plan {phrase}</span>
        <strong>{peopleFor(events, "exercise_plan_saved")}</strong>
        <small>{total("exercise_plan_saved")}</small>
      </Link>
      <Link className="admin-growth-stat admin-growth-stat-link" href={accountsHref}>
        <UserPlus aria-hidden="true" />
        <span>People who signed up {phrase}</span>
        <strong>{peopleFor(events, "account_created")}</strong>
        <small>{total("account_created")}</small>
      </Link>
    </>
  );
}
