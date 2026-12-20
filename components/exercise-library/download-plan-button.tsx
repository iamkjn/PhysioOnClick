"use client";

import { useEffect, useState } from "react";

import { AccountPrompt } from "@/components/exercise-library/account-prompt";
import { useAccountUser } from "@/lib/use-account-user";

type Props = { slugs?: string[]; conditionSlug?: string; label?: string };

/** Builds the illustrated plan PDF for a signed-in visitor and downloads it. */
export function DownloadPlanButton({ slugs, conditionSlug, label = "Download PDF to print" }: Props) {
  const user = useAccountUser();
  const [wanted, setWanted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!wanted || !user) return;
    setWanted(false);
    setBusy(true);
    setError("");
    (async () => {
      const response = await fetch("/api/exercise-plan/my-plan-pdf", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${await user.getIdToken()}`,
        },
        body: JSON.stringify({ slugs, conditionSlug }),
      });
      if (!response.ok) throw new Error(String(response.status));
      const url = URL.createObjectURL(await response.blob());
      const link = document.createElement("a");
      link.href = url;
      link.download = `${conditionSlug ?? (slugs?.length === 1 ? slugs[0] : "my")}-exercise-plan.pdf`;
      link.click();
      URL.revokeObjectURL(url);
    })()
      .catch(() => setError("Sorry, the PDF didn't download. Please try again."))
      .finally(() => setBusy(false));
  }, [wanted, user, slugs, conditionSlug]);

  return (
    <>
      <button type="button" className="button secondary" disabled={busy} onClick={() => setWanted(true)}>
        {busy ? "Preparing..." : label}
      </button>
      {error ? <p role="alert">{error}</p> : null}
      {wanted && user === null ? (
        <AccountPrompt reason="Create an account to download and print." onClose={() => setWanted(false)} />
      ) : null}
    </>
  );
}
