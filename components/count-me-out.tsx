"use client";

import { useEffect, useState } from "react";

import { isInternalDevice, setInternalDevice } from "@/lib/internal-device";

/** One switch: stop (or resume) counting visits and taps from this phone or computer. */
export function CountMeOut() {
  // Unknown until the browser's storage has been read, so nothing flashes the wrong answer.
  const [off, setOff] = useState<boolean | null>(null);

  useEffect(() => {
    setOff(isInternalDevice());
  }, []);

  function choose(next: boolean) {
    setInternalDevice(next);
    setOff(next);
  }

  return (
    <div className="request-card">
      <h1>Your own visits</h1>
      <p>
        Growth counts everyone who visits the website, including you. Switch this on for each of your own phones and
        computers, so your checking and testing never shows up in your numbers.
      </p>
      <p aria-live="polite">
        <strong>{off === null ? "Checking…" : off ? "This device is not counted." : "This device is counted."}</strong>
      </p>
      {off === null ? null : off ? (
        <button type="button" className="button secondary" onClick={() => choose(false)}>
          Count this device again
        </button>
      ) : (
        <button type="button" className="button primary" onClick={() => choose(true)}>
          Don&rsquo;t count this device
        </button>
      )}
      <p className="muted">
        It is remembered in this browser only. If you clear the browser&rsquo;s website data, or use another browser,
        open this page again there.
      </p>
    </div>
  );
}
