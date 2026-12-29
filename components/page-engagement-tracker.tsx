"use client";

import { useEffect } from "react";

import { trackGrowthEvent } from "@/lib/growth-tracking";

/** Links that count as "went on to book or get in touch". */
const ACTION_HREF = /(^|\/)(book|request-visit)(\/|\?|$)|^tel:|^mailto:|wa\.me|whatsapp/i;

/**
 * Says what a visitor did on a page where people decide: how far they read,
 * how long they stayed, whether they saw the prices, and whether they took a
 * next step. One `page_engagement` event is sent when they leave, so the Growth
 * tab can tell "looked and left" from "looked and booked". Renders nothing.
 */
export function PageEngagementTracker({ page }: { page: "pricing" | "services" }) {
  useEffect(() => {
    const startPath = window.location.pathname;
    let maxScroll = 0;
    let activeMs = 0;
    let lastTick = document.visibilityState === "visible" ? Date.now() : 0;
    let priceSeen = false;
    let acted = false;
    let sent = false;

    const readScroll = () => {
      const doc = document.documentElement;
      const total = doc.scrollHeight;
      if (total <= 0) return;
      maxScroll = Math.max(maxScroll, Math.min(100, Math.round(((window.scrollY + window.innerHeight) / total) * 100)));
    };
    const tick = () => {
      if (lastTick) activeMs += Date.now() - lastTick;
      lastTick = document.visibilityState === "visible" ? Date.now() : 0;
    };
    const onClick = (event: MouseEvent) => {
      const link = (event.target as Element | null)?.closest?.("a");
      const href = link?.getAttribute("href") ?? "";
      if (ACTION_HREF.test(href)) acted = true;
    };
    const send = () => {
      if (sent) return;
      tick();
      readScroll();
      const seconds = Math.round(activeMs / 1000);
      if (seconds < 1) return;
      sent = true;
      trackGrowthEvent("page_engagement", {
        page,
        scroll_pct: maxScroll,
        seconds,
        price_seen: priceSeen,
        clicked: acted,
      }, { path: startPath });
    };
    const onVisibility = () => {
      if (document.visibilityState === "hidden") send();
      else tick();
    };

    let observer: IntersectionObserver | undefined;
    const prices = document.querySelector("[data-track-prices]");
    if (prices && "IntersectionObserver" in window) {
      observer = new IntersectionObserver(
        (entries) => {
          if (entries.some((entry) => entry.isIntersecting)) priceSeen = true;
        },
        { threshold: 0.4 },
      );
      observer.observe(prices);
    }

    readScroll();
    window.addEventListener("scroll", readScroll, { passive: true });
    document.addEventListener("click", onClick, true);
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", send);
    return () => {
      // Client-side navigation away from the page also counts as leaving it.
      send();
      observer?.disconnect();
      window.removeEventListener("scroll", readScroll);
      document.removeEventListener("click", onClick, true);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", send);
    };
  }, [page]);

  return null;
}
