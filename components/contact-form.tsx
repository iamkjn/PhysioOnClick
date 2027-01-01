"use client";

import { useState } from "react";

import { auth } from "@/lib/firebase";
import { ensurePatientRecord, mergePatientProfileDetails } from "@/lib/patient-account";
import { validateEmail, validateName, validateUKPhone, validateRequiredText, LIMITS } from "@/lib/validation";

export function ContactForm() {
  const [status, setStatus] = useState("We'll respond within 24 hours. Your data is handled in accordance with our privacy policy.");
  const [statusTone, setStatusTone] = useState<"default" | "success" | "error">("default");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [consent, setConsent] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const form = event.currentTarget;
    const formData = new FormData(form);
    const payload = {
      name: String(formData.get("name") || "").trim(),
      email: String(formData.get("email") || "").trim(),
      phone: String(formData.get("phone") || "").trim(),
      service: String(formData.get("service") || "").trim(),
      message: String(formData.get("message") || "").trim()
    };
    const currentUser = auth?.currentUser || null;

    const nextErrors: Record<string, string> = {};
    const nameErr = validateName(payload.name);
    if (nameErr) nextErrors.name = nameErr;
    const emailErr = validateEmail(payload.email);
    if (emailErr) nextErrors.email = emailErr;
    const phoneErr = validateUKPhone(payload.phone);
    if (phoneErr) nextErrors.phone = phoneErr;
    if (!payload.service) nextErrors.service = "Choose the service you want to enquire about.";
    const messageErr = validateRequiredText(payload.message, {
      min: 20, max: LIMITS.message,
      message: "Add a little more detail so the enquiry can be triaged properly.",
    });
    if (messageErr) nextErrors.message = messageErr;
    if (!consent) nextErrors.consent = "Please confirm you have read the Privacy Policy before sending.";

    setErrors(nextErrors);

    if (Object.keys(nextErrors).length > 0) {
      setStatus("Please fix the highlighted fields before sending your enquiry.");
      setStatusTone("error");
      return;
    }

    setIsSubmitting(true);

    try {
      if (currentUser) {
        await ensurePatientRecord(currentUser);
        await mergePatientProfileDetails(currentUser, {
          fullName: payload.name,
          phone: payload.phone,
          email: payload.email
        });
      }

      const enquiryPayload = {
        ...payload,
        userId: currentUser?.uid || "",
        patientRef: currentUser ? `patients/${currentUser.uid}` : ""
      };

      // Every enquiry goes through the server, which rate-limits, checks and files it.
      // There is deliberately no fallback that writes to the database from the browser:
      // it would skip those checks (the database rules no longer allow it either).
      const response = await fetch("/api/enquiry", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ ...enquiryPayload, hp_ref: String(formData.get("hp_ref") || "") })
      });

      const result = (await response.json()) as {
        error?: string;
        saved?: boolean;
        saveReason?: string;
        emailSent?: boolean;
        emailReason?: string;
      };

      if (response.status === 429) {
        setStatus(result.error || "Too many enquiries sent. Please wait a minute and try again.");
        setStatusTone("error");
        return;
      }

      if (!response.ok) {
        throw new Error(result.error || "Unable to send enquiry.");
      }

      const emailSent = Boolean(result.emailSent);

      // Neither stored nor emailed: nothing reached us, so say so rather than claim success.
      if (result.saved === false && !emailSent) {
        throw new Error("Enquiry was not saved.");
      }

      setStatus(
        emailSent
          ? "Enquiry sent successfully. A notification has also been emailed and we will be in touch soon."
          : "Enquiry saved successfully, but the email notification is not configured. Please email hello@physioonclick.co.uk if this is urgent."
      );
      setStatusTone("success");
      setErrors({});
      setConsent(false);
      form.reset();
    } catch {
      setStatus("We could not save your enquiry right now. Please try again in a moment or email hello@physioonclick.co.uk.");
      setStatusTone("error");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="contact-form-card">
      <h2>Send an Enquiry</h2>
      <form className="contact-form-grid" noValidate onSubmit={handleSubmit}>
        {/* Honeypot for bots — hidden from people and screen readers. */}
        <div className="contact-form-honeypot" aria-hidden="true">
          <input name="hp_ref" type="text" tabIndex={-1} autoComplete="off" data-1p-ignore data-lpignore="true" />
        </div>
        <label>
          <span>
            Full Name <span aria-hidden="true">*</span>
          </span>
          <input
            name="name"
            placeholder="Your name"
            required
            maxLength={LIMITS.name}
            aria-invalid={errors.name ? true : undefined}
            aria-describedby={errors.name ? "err-name" : undefined}
          />
          {errors.name ? <span className="field-error" id="err-name">{errors.name}</span> : null}
        </label>
        <label>
          <span>
            Email <span aria-hidden="true">*</span>
          </span>
          <input
            name="email"
            placeholder="your@email.com"
            required
            type="email"
            maxLength={LIMITS.email}
            aria-invalid={errors.email ? true : undefined}
            aria-describedby={errors.email ? "err-email" : undefined}
          />
          {errors.email ? <span className="field-error" id="err-email">{errors.email}</span> : null}
        </label>
        <label>
          Phone
          <input
            name="phone"
            placeholder="07xxx xxxxxx"
            type="tel"
            inputMode="tel"
            maxLength={LIMITS.phone}
            aria-invalid={errors.phone ? true : undefined}
            aria-describedby={errors.phone ? "err-phone" : undefined}
          />
          {errors.phone ? <span className="field-error" id="err-phone">{errors.phone}</span> : null}
        </label>
        <label>
          <span>
            Service <span aria-hidden="true">*</span>
          </span>
          <select
            name="service"
            required
            defaultValue=""
            aria-invalid={errors.service ? true : undefined}
            aria-describedby={errors.service ? "err-service" : undefined}
          >
            <option value="" disabled>Select service</option>
            <option>Initial Assessment</option>
            <option>Follow-Up Session</option>
            <option>Online Consultation</option>
            <option>Post-Surgical Rehabilitation</option>
          </select>
          {errors.service ? <span className="field-error" id="err-service">{errors.service}</span> : null}
        </label>
        <label className="full-span">
          <span>
            Message <span aria-hidden="true">*</span>
          </span>
          <textarea
            name="message"
            placeholder="Tell us about your condition or question..."
            required
            rows={6}
            maxLength={LIMITS.message}
            aria-invalid={errors.message ? true : undefined}
            aria-describedby={errors.message ? "err-message" : undefined}
          />
          {errors.message ? <span className="field-error" id="err-message">{errors.message}</span> : null}
        </label>
        <label className="full-span" style={{ display: "flex", alignItems: "flex-start", gap: "10px", fontSize: "0.85rem", lineHeight: 1.5, cursor: "pointer" }}>
          <input
            name="consent"
            type="checkbox"
            required
            checked={consent}
            onChange={(e) => setConsent(e.target.checked)}
            style={{ marginTop: "3px", flexShrink: 0, width: "16px", height: "16px" }}
            aria-invalid={errors.consent ? true : undefined}
            aria-describedby={errors.consent ? "err-consent" : undefined}
          />
          <span>
            I consent to PhysioOnClick storing and using the details above to respond to my enquiry, as
            described in the{" "}
            <a href="/privacy-policy" style={{ color: "var(--primary)", textDecoration: "underline", fontWeight: 600 }}>Privacy Policy</a>.
            {errors.consent ? <span className="field-error" id="err-consent" style={{ display: "block" }}>{errors.consent}</span> : null}
          </span>
        </label>
        <div className="full-span">
          <button className="button primary full-width" disabled={isSubmitting} aria-busy={isSubmitting} type="submit">
            {isSubmitting ? "Sending…" : "Send Enquiry"}
          </button>
        </div>
      </form>
      <div
        className={`form-note ${statusTone === "error" ? "error" : statusTone === "success" ? "success" : ""}`}
        role="status"
        aria-live="polite"
      >
        <p className="muted">{status}</p>
        {statusTone === "error" ? (
          <a className="form-note-link" href="mailto:hello@physioonclick.co.uk?subject=PhysioOnClick%20Enquiry">
            Email instead
          </a>
        ) : null}
      </div>
    </div>
  );
}
