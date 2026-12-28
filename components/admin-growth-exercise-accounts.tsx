"use client";

// "How many people" tiles: who saved an exercise and who created an account,
// for the chosen day. A person is one browser.

import Link from "next/link";
import { BookmarkCheck, UserPlus } from "lucide-react";

type Row = { event?: string; sessionId?: string; path?: string; params?: Record<string, unknown> };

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
  return (
    <>
      {peopleFor(events, "exercise_plan_saved") > 0 ? (
      <Link className="admin-growth-stat admin-growth-stat-link" href={savedHref}>
        <BookmarkCheck aria-hidden="true" />
        <span>People who added to their plan {phrase}</span>
        <strong>{peopleFor(events, "exercise_plan_saved")}</strong>
        <small>Open saved records</small>
      </Link>
      ) : null}
      {peopleFor(events, "account_created") > 0 ? (
      <Link className="admin-growth-stat admin-growth-stat-link" href={accountsHref}>
        <UserPlus aria-hidden="true" />
        <span>People who signed up {phrase}</span>
        <strong>{peopleFor(events, "account_created")}</strong>
        <small>Open account records</small>
      </Link>
      ) : null}
    </>
  );
}
