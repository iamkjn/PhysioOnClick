"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { forgetGrowthVisitor } from "@/lib/growth-tracking";

// ponytail: localStorage + Google Consent Mode, no cookie library. The banner
// gates the analytics_storage consent set as "denied" by default in
// components/analytics.tsx, and "Reject analytics" also switches off our own
// visit statistics (lib/growth-tracking.ts). Essential/auth cookies never need consent.
const STORAGE_KEY = "poc-cookie-consent";

type Gtag = (command: string, action: string, params?: Record<string, unknown>) => void;

function updateConsent(granted: boolean) {
  const gtag = (window as unknown as { gtag?: Gtag }).gtag;
  gtag?.("consent", "update", { analytics_storage: granted ? "granted" : "denied" });
}

export function CookieConsent() {
  const pathname = usePathname();
  // Start hidden; only reveal after we've confirmed no prior choice on the client,
  // to avoid a flash and SSR mismatch.
  const [visible, setVisible] = useState(false);
  const isAdminRoute = pathname?.startsWith("/admin");
  const bannerRef = useRef<HTMLDivElement>(null);

  // Publishes the banner's height so the free-chat card can sit above it.
  useEffect(() => {
    const banner = bannerRef.current;
    if (!banner || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => {
      document.documentElement.style.setProperty("--cookie-consent-h", `${banner.offsetHeight}px`);
    });
    observer.observe(banner);
    return () => observer.disconnect();
  }, [visible, isAdminRoute]);

  useEffect(() => {
    if (isAdminRoute) {
      setVisible(false);
      return;
    }

    let stored: string | null = null;
    try {
      stored = localStorage.getItem(STORAGE_KEY);
    } catch {
      // localStorage blocked (private mode): show the banner, decision won't persist.
    }
    if (stored !== "granted" && stored !== "denied") {
      setVisible(true);
    }
  }, [isAdminRoute]);

  // "Cookie settings" in the footer asks to see the choice again.
  useEffect(() => {
    const reopen = () => setVisible(true);
    window.addEventListener("poc-cookie-reopen", reopen);
    return () => window.removeEventListener("poc-cookie-reopen", reopen);
  }, []);

  function choose(granted: boolean) {
    try {
      localStorage.setItem(STORAGE_KEY, granted ? "granted" : "denied");
    } catch {
      // ignore persistence failure
    }
    updateConsent(granted);
    if (!granted) forgetGrowthVisitor();
    setVisible(false);
  }

  if (!visible || isAdminRoute) {
    return null;
  }

  return (
    <div ref={bannerRef} className="cookie-consent" role="dialog" aria-live="polite" aria-label="Cookie consent">
      <p className="cookie-consent-text">
        <span className="cookie-consent-long">We keep visit statistics, plus Google cookies if you accept. </span>
        <span className="cookie-consent-short">Cookies for visit stats. </span>
        <Link href="/privacy-policy">Privacy</Link>
      </p>
      <div className="cookie-consent-actions">
        <button type="button" className="cookie-consent-btn secondary" aria-label="Reject analytics" onClick={() => choose(false)}>
          Reject<span className="cookie-consent-extra"> analytics</span>
        </button>
        <button type="button" className="cookie-consent-btn primary" aria-label="Accept all" onClick={() => choose(true)}>
          Accept<span className="cookie-consent-extra"> all</span>
        </button>
      </div>
    </div>
  );
}
