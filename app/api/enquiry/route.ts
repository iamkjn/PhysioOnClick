import { NextResponse } from "next/server";

import { FieldValue, getAdminDb } from "@/lib/firebase-admin";
import { clientIp, isRateLimited } from "@/lib/rate-limit";
import { scoreSubmission } from "@/lib/spam-check";
import { isBlockedSender } from "@/lib/spam-blocklist";
import { LIMITS, validateEmail, validateName, validateRequiredText, validateUKPhone } from "@/lib/validation";

type EnquiryPayload = {
  name: string;
  email: string;
  phone: string;
  service: string;
  message: string;
};

function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

async function sendNotificationEmail(payload: EnquiryPayload, suspect: boolean) {
  const apiKey = process.env.RESEND_API_KEY;

  if (!apiKey) {
    return { sent: false, reason: "missing-api-key" };
  }

  const to = process.env.ENQUIRY_EMAIL_TO || "hello@physioonclick.co.uk";
  const from = process.env.ENQUIRY_EMAIL_FROM || "PhysioOnClick <onboarding@resend.dev>";
  const safeMessage = escapeHtml(payload.message).replaceAll("\n", "<br />");

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      from,
      to: [to],
      reply_to: payload.email,
      subject: `${suspect ? "[Possible spam] " : ""}New PhysioOnClick enquiry: ${payload.service}`,
      html: `
        <div style="font-family: Arial, Helvetica, sans-serif; color: #10233a; line-height: 1.6;">
          <h2 style="margin-bottom: 16px;">New enquiry received</h2>
          <p><strong>Name:</strong> ${escapeHtml(payload.name)}</p>
          <p><strong>Email:</strong> ${escapeHtml(payload.email)}</p>
          <p><strong>Phone:</strong> ${escapeHtml(payload.phone || "Not provided")}</p>
          <p><strong>Service:</strong> ${escapeHtml(payload.service)}</p>
          <p><strong>Message:</strong><br />${safeMessage}</p>
        </div>
      `
    })
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Email notification failed: ${errorText}`);
  }

  return { sent: true };
}

export async function POST(request: Request) {
  if (await isRateLimited("FORM_RATE_LIMITER", clientIp(request))) {
    return NextResponse.json(
      { error: "Too many enquiries sent. Please wait a minute and try again." },
      { status: 429 }
    );
  }

  const body = (await request.json()) as Partial<EnquiryPayload> & { website?: unknown; hp_ref?: unknown };

  // Honeypot. Browser autofill can fill a hidden field for a real person, so a
  // filled one never drops the message: it is kept and marked possible spam.
  const honeypotFilled = [body.hp_ref, body.website].some((v) => typeof v === "string" && v.trim() !== "");

  const payload: EnquiryPayload = {
    name: String(body.name || "").trim(),
    email: String(body.email || "").trim(),
    phone: String(body.phone || "").trim(),
    service: String(body.service || "").trim(),
    message: String(body.message || "").trim()
  };

  if (!payload.name || !payload.email || !payload.service || payload.service.length > LIMITS.service || !payload.message) {
    return NextResponse.json({ error: "Missing required enquiry fields." }, { status: 400 });
  }

  // Same rules as components/contact-form.tsx — client checks are advisory only.
  const invalid =
    validateName(payload.name) ||
    validateEmail(payload.email) ||
    validateUKPhone(payload.phone) ||
    validateRequiredText(payload.message, {
      min: 20,
      max: LIMITS.message,
      message: "Add a little more detail so the enquiry can be triaged properly.",
    });
  if (invalid) {
    return NextResponse.json({ error: invalid }, { status: 400 });
  }

  const db = getAdminDb();

  // Cold sales pitches (and senders the owner already marked as spam) are kept in
  // `heldEnquiries` with no alert email; the owner reviews them in Admin → Enquiries.
  // The sender still sees the normal "sent" reply so a pitch tool learns nothing.
  // If holding fails for any reason the message is delivered normally instead.
  const verdict = scoreSubmission(payload);
  const blocked = db ? await isBlockedSender(db, payload) : false;
  if (db && (blocked || verdict.level === "held")) {
    try {
      const held = await db.collection("heldEnquiries").add({
        ...payload,
        emailLower: payload.email.toLowerCase(),
        status: "held",
        spamHeld: true,
        possibleSpam: true,
        heldBy: blocked ? "blocked-sender" : "auto",
        spamScore: verdict.score,
        spamReasons: blocked ? ["this sender was marked as spam before", ...verdict.reasons] : verdict.reasons,
        source: "website-contact-form",
        createdAt: FieldValue.serverTimestamp()
      });
      return NextResponse.json({ ok: true, id: held.id, saved: true, saveReason: "", emailSent: true, emailReason: "" });
    } catch (error) {
      console.error("[enquiry] could not hold a suspected pitch; delivering it normally", error);
    }
  }

  // A filled hidden field or a middling spam score never drops the message: it is
  // delivered with a "[Possible spam]" label so the owner can judge it.
  const suspect = honeypotFilled || verdict.level !== "ok";

  try {
    let saved = false;
    let id = "";
    let saveReason = "";

    if (db) {
      const docRef = await db.collection("enquiries").add({
        ...payload,
        emailLower: payload.email.toLowerCase(),
        status: "new",
        possibleSpam: suspect,
        ...(verdict.level !== "ok" ? { spamScore: verdict.score, spamReasons: verdict.reasons } : {}),
        source: "website-contact-form",
        createdAt: FieldValue.serverTimestamp()
      });
      saved = true;
      id = docRef.id;
    } else {
      saveReason = "missing-admin-db";
    }

    let emailSent = false;
    let emailReason = "";

    try {
      const result = await sendNotificationEmail(payload, suspect);
      emailSent = result.sent;
      emailReason = result.sent ? "" : result.reason ?? "unknown";
    } catch (error) {
      emailReason = "provider-error";
      console.error("Enquiry notification email failed", error);
      emailSent = false;
    }

    return NextResponse.json({ ok: true, id, saved, saveReason, emailSent, emailReason });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to save enquiry.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
