// components/admin-payment-link.tsx
// One "Payment link" button on a patient record: pick what is unpaid (or add a
// new charge), then send the link by WhatsApp, copy or email.
"use client";

import { useCallback, useEffect, useState } from "react";
import { Copy, Link2, Mail, MessageCircle } from "lucide-react";
import { adminFetch } from "@/lib/admin-fetch";
import { formatPounds } from "@/lib/home-visit-pricing";
import { paymentMessage, whatsappShareUrl } from "@/lib/payment-share";
import { todayKey } from "@/lib/recovery";
import { PAYMENT_STATUS_LABEL, type TreatmentPackage } from "@/lib/treatment-packages";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { SkeletonRow } from "@/components/skeleton";
import { useToast } from "@/components/toast-provider";

interface Props {
  patientUid: string;
  personId: string;
  patientName: string;
  holderName: string;
  holderPhone?: string;
  /** Called after a charge, link, email or payment changes. */
  onChanged?: () => void;
}

export function AdminPaymentLink({ patientUid, personId, patientName, holderName, holderPhone, onChanged }: Props) {
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [packages, setPackages] = useState<TreatmentPackage[] | null>(null);
  const [adding, setAdding] = useState(false);
  const [title, setTitle] = useState("Home visit");
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(todayKey());
  const [visitType, setVisitType] = useState<"home" | "video">("home");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [emailTarget, setEmailTarget] = useState<TreatmentPackage | null>(null);
  const [paidMethod, setPaidMethod] = useState("");

  const load = useCallback(async () => {
    const json = await adminFetch(
      `/api/admin/packages?uid=${encodeURIComponent(patientUid)}&person=${encodeURIComponent(personId)}`,
    );
    setPackages((json.packages as TreatmentPackage[]) ?? []);
  }, [patientUid, personId]);

  // A different person: close, so one person's link is never shown for another.
  useEffect(() => {
    setOpen(false);
    setPackages(null);
    setAdding(false);
    setError(null);
  }, [patientUid, personId]);

  async function run(fn: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await fn();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }

  async function reload() {
    await load();
    onChanged?.();
  }

  function toggle() {
    const next = !open;
    setOpen(next);
    if (next) {
      setPackages(null);
      setAdding(false);
      void run(load);
    }
  }

  const act = (id: string, body: Record<string, unknown>) =>
    adminFetch(`/api/admin/packages/${id}/payment`, { method: "POST", body: JSON.stringify(body) });

  function createCharge(e: React.FormEvent) {
    e.preventDefault();
    const pounds = Number(amount);
    if (!Number.isFinite(pounds) || pounds <= 0) {
      setError("Enter the amount to charge.");
      return;
    }
    void run(async () => {
      const json = await adminFetch("/api/admin/packages", {
        method: "POST",
        body: JSON.stringify({
          uid: patientUid,
          personId,
          title,
          visitType,
          totalSessions: 1,
          includesAssessment: false,
          startDate: date,
          endDate: date,
          pricePence: Math.round(pounds * 100),
          notes: "",
          chargeOnly: true,
        }),
      });
      setAdding(false);
      setAmount("");
      try {
        await act(String(json.id), { action: "create-link" });
      } finally {
        // The charge exists even if the link failed: list it so it isn't added twice.
        await reload();
      }
    });
  }

  function sendEmail(p: TreatmentPackage) {
    void run(async () => {
      const json = await act(p.id, { action: "send-link" });
      const sent = (json.sent as string[]) ?? [];
      const failed = (json.failed as string[]) ?? [];
      toast.show(
        failed.length ? `Couldn't email ${failed.join(", ")}.` : `Payment link emailed to ${sent.join(", ")}.`,
        failed.length ? "error" : "success",
      );
      await reload();
    });
  }

  const unpaid = (packages ?? []).filter((p) => p.paymentStatus !== "paid" && p.pricePence > 0);
  const showForm = adding || unpaid.length === 0;

  return (
    <div className="admin-pay">
      <button type="button" className="button small primary admin-pay__toggle" aria-expanded={open} onClick={toggle}>
        <Link2 aria-hidden="true" /> Payment link
      </button>

      {open && (
        <section className="panel stack admin-pay__panel" aria-label="Payment link">
          {error && <p className="field-error" role="alert">{error}</p>}
          {packages === null ? (
            error ? null : <SkeletonRow count={2} />
          ) : (
            <>
              {unpaid.map((p) => (
                <div key={p.id} className="admin-pay__item">
                  <p>
                    <strong>{p.title}</strong> · {formatPounds(p.pricePence)} ·{" "}
                    <span className="muted">{PAYMENT_STATUS_LABEL[p.paymentStatus]}</span>
                  </p>
                  {p.paymentUrl ? (
                    <>
                      <code>{p.paymentUrl}</code>
                      <div className="admin-package-card__actions">
                        <a
                          className="button small primary"
                          target="_blank"
                          rel="noopener noreferrer"
                          href={whatsappShareUrl(
                            holderPhone,
                            paymentMessage({ holderName, patientName, title: p.title, amountPence: p.pricePence, url: p.paymentUrl }),
                          )}
                        >
                          <MessageCircle aria-hidden="true" /> Send on WhatsApp
                        </a>
                        <button
                          type="button"
                          className="button small secondary"
                          onClick={() =>
                            void navigator.clipboard
                              ?.writeText(p.paymentUrl)
                              .then(() => toast.show("Link copied.", "success"))
                              .catch(() => toast.show("Couldn't copy. Select the link and copy it.", "error"))
                          }
                        >
                          <Copy aria-hidden="true" /> Copy link
                        </button>
                        <button type="button" className="button small secondary" disabled={busy} onClick={() => setEmailTarget(p)}>
                          <Mail aria-hidden="true" /> {p.paymentStatus === "link-sent" ? "Email again" : "Email"}
                        </button>
                      </div>
                    </>
                  ) : (
                    <button
                      type="button"
                      className="button small secondary"
                      disabled={busy}
                      onClick={() => void run(async () => { await act(p.id, { action: "create-link" }); await reload(); })}
                    >
                      Get link
                    </button>
                  )}
                  <label className="admin-pay__paid">
                    Paid another way?
                    <select
                      className="input"
                      value={paidMethod}
                      disabled={busy}
                      onChange={(e) => setPaidMethod(e.target.value)}
                    >
                      <option value="">Choose how</option>
                      <option value="bank-transfer">Bank transfer</option>
                      <option value="cash">Cash</option>
                      <option value="card-in-person">Card in person</option>
                      <option value="other">Other</option>
                    </select>
                    <button
                      type="button"
                      className="text-button"
                      disabled={busy || !paidMethod}
                      onClick={() =>
                        void run(async () => {
                          await act(p.id, { action: "mark-paid", method: paidMethod });
                          setPaidMethod("");
                          toast.show("Marked as paid.", "success");
                          await reload();
                        })
                      }
                    >
                      Mark as paid
                    </button>
                  </label>
                </div>
              ))}

              {showForm ? (
                <form className="admin-package-form stack" noValidate onSubmit={createCharge}>
                  <div className="admin-package-form__grid">
                    <label>
                      What is it for?
                      <input className="input" maxLength={100} value={title} onChange={(e) => setTitle(e.target.value)} />
                    </label>
                    <label>
                      Amount (£)
                      <input className="input" type="number" min="1" step="0.01" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} />
                    </label>
                    <label>
                      Visit date
                      <input className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
                    </label>
                    <label>
                      Visit type
                      <select className="input" value={visitType} onChange={(e) => setVisitType(e.target.value as "home" | "video")}>
                        <option value="home">Home visit</option>
                        <option value="video">Video</option>
                      </select>
                    </label>
                  </div>
                  <div className="admin-package-card__actions">
                    <button type="submit" className="button small primary" disabled={busy}>
                      {busy ? "Creating…" : "Create link"}
                    </button>
                  </div>
                </form>
              ) : (
                <button type="button" className="text-button" onClick={() => setAdding(true)}>
                  Charge something else
                </button>
              )}

              {(packages ?? [])
                .filter((p) => p.paymentStatus === "paid" && p.pricePence > 0)
                .slice(0, 3)
                .map((p) => (
                  <p key={p.id} className="muted admin-pay__done">
                    Paid: {p.title} · {formatPounds(p.pricePence)}
                  </p>
                ))}
            </>
          )}
        </section>
      )}

      <ConfirmDialog
        isOpen={emailTarget !== null}
        title="Email the payment link?"
        body={
          emailTarget
            ? `Emails ${holderName || "the patient"} and any carers on their record a link to pay ${formatPounds(emailTarget.pricePence)} for "${emailTarget.title}".`
            : ""
        }
        confirmLabel="Send email"
        onCancel={() => setEmailTarget(null)}
        onConfirm={() => {
          const target = emailTarget;
          setEmailTarget(null);
          if (target) sendEmail(target);
        }}
      />
    </div>
  );
}
