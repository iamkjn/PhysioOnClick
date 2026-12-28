"use client";

import { useEffect, useRef } from "react";

import { trackGrowthEvent, type GrowthEventName, type GrowthEventParams } from "@/lib/growth-tracking";
import { outwardCode } from "@/lib/home-visit-area";

/**
 * The first half of a postcode ("G1", "G72"), which names an area, not a
 * home. Anything that isn't a complete postcode gives "". The full postcode
 * is never sent to analytics.
 */
export function postcodeDistrict(postcode: string): string {
  return outwardCode(postcode);
}

/** Names of the fields that have something in them, never what was typed. */
export function filledFieldNames(values: Record<string, unknown>): string {
  return Object.entries(values)
    .filter(([, v]) => typeof v === "string" && v.trim() !== "")
    .map(([k]) => k)
    .join(",");
}

/**
 * Logs one event when the visitor leaves the page (tab closed or hidden,
 * browser back, app switched away) while `active` is true, so the Growth tab
 * can show where a form or booking was left unfinished.
 *
 * `build` is read at the moment of leaving, so it always sees the latest
 * state. The same payload is not sent twice in a row (a tab that is hidden
 * and shown again), but a different step or field set is a new event.
 */
export function useAbandonTracking(
  event: GrowthEventName,
  active: boolean,
  build: () => GrowthEventParams,
) {
  const buildRef = useRef(build);
  const activeRef = useRef(active);
  const lastRef = useRef("");

  useEffect(() => {
    buildRef.current = build;
    activeRef.current = active;
  });

  const leave = useRef(() => {
    if (!activeRef.current) return;
    const params = buildRef.current();
    const key = JSON.stringify(params);
    if (key === lastRef.current) return;
    lastRef.current = key;
    trackGrowthEvent(event, params);
  }).current;

  useEffect(() => {
    function onVisibility() {
      if (document.visibilityState === "hidden") leave();
    }
    window.addEventListener("pagehide", leave);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("pagehide", leave);
      document.removeEventListener("visibilitychange", onVisibility);
      // Leaving through an in-app link unmounts the form without a pagehide.
      // Finishing (active -> false) does not unmount, so it never lands here.
      leave();
    };
  }, [leave]);
}
