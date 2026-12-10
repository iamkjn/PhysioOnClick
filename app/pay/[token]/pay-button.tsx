"use client";

import { useState } from "react";

export function PayButton({
  token,
  label,
  needsDetails = false,
  homeVisit = false,
}: {
  token: string;
  label: string;
  needsDetails?: boolean;
  homeVisit?: boolean;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function pay(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const details = Object.fromEntries(new FormData(e.currentTarget));
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/pay/${encodeURIComponent(token)}`, {
        method: "POST",
        ...(needsDetails ? { headers: { "Content-Type": "application/json" }, body: JSON.stringify(details) } : {}),
      });
      const json = (await res.json().catch(() => ({}))) as { url?: string; error?: string };
      if (!res.ok || !json.url) throw new Error(json.error || "Could not start the payment.");
      window.location.assign(json.url);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not start the payment.");
      setBusy(false);
    }
  }

  return (
    <form className="stack" onSubmit={(e) => void pay(e)}>
      {needsDetails && (
        <>
          <label>
            Full name
            <input className="input" name="name" autoComplete="name" required maxLength={120} />
          </label>
          <label>
            Email (for your receipt and invoice)
            <input className="input" name="email" type="email" autoComplete="email" required maxLength={200} />
          </label>
          <label>
            Phone number
            <input className="input" name="phone" type="tel" autoComplete="tel" required maxLength={30} />
          </label>
          {homeVisit && (
            <label>
              Home address and postcode
              <input className="input" name="address" autoComplete="street-address" required maxLength={200} />
            </label>
          )}
        </>
      )}
      <button type="submit" className="button primary pay-page__button" disabled={busy}>
        {busy ? "Opening secure payment…" : label}
      </button>
      {error && <p className="field-error" role="alert">{error}</p>}
    </form>
  );
}
