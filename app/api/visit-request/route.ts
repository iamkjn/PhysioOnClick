import { formatPounds, sessionPricePence } from "@/lib/home-visit-pricing";
import { NextResponse } from "next/server";

import { FieldValue, getAdminDb } from "@/lib/firebase-admin";
import { cleanPartialId, partialDocId } from "@/lib/partial-lead";
import { clientIp, isRateLimited } from "@/lib/rate-limit";
import { scoreSubmission } from "@/lib/spam-check";
import { isBlockedSender } from "@/lib/spam-blocklist";
import { PRACTICE_PHONE } from "@/lib/practice-contact";
import { channelLabel, cleanChannel } from "@/lib/traffic-source";
import {
  DAY_PARTS,
  GENDERS,
  URGENCY_OPTIONS,
  VISIT_CONCERNS,
  dateLabel,
  optionLabel,
  parseVisitRequest,
  type VisitRequest,
} from "@/lib/visit-request";

function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function telHref(phone: string) {
  const digits = phone.replace(/[^\d+]/g, "");
  return digits.startsWith("0") ? `+44${digits.slice(1)}` : digits;
}

async function sendRequestEmail(request: VisitRequest, channel: string, suspect: boolean, byVoice = false) {
  // The DEV site (built against the dev Firebase project) is for testing: it saves the request but never emails the practice.
  if (process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID === "physioonclick-dev") {
    console.info("[visit-request] dev site: request saved, alert email skipped");
    return { sent: false, reason: "dev-site" };
  }
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    console.info("[visit-request] RESEND_API_KEY not set; request saved but not emailed", request.postcode);
    return { sent: false, reason: "missing-api-key" };
  }

  const to = process.env.ENQUIRY_EMAIL_TO || "hello@physioonclick.co.uk";
  const from = process.env.ENQUIRY_EMAIL_FROM || "PhysioOnClick <onboarding@resend.dev>";
  const video = request.visitType === "video";
  const when = [dateLabel(request.preferredDate), optionLabel(DAY_PARTS, request.preferredTime).toLowerCase()]
    .filter(Boolean)
    .join(" ");
  const kind = request.quick ? "Quick query" : video ? "Video request" : "Home visit request";
  const viaLine = byVoice
    ? `<p style="margin: 0 0 12px; color: #0a77a8;"><strong>Made with the voice assistant.</strong> The patient spoke their answers, heard each one read back, and agreed aloud. Check the spelling of the name when you call.</p>`
    : "";
  const rows: Array<[string, string]> = request.quick
    ? [["Email", request.email]]
    : [
        ["Help with", optionLabel(VISIT_CONCERNS, request.concern) || "Not provided"],
        ["How soon", optionLabel(URGENCY_OPTIONS, request.urgency)],
        ["Preferred", when ? `${when} (not booked yet)` : "Not given, agree it on the call"],
        ["Address", [request.address, request.town, request.postcode].filter(Boolean).join(", ")],
        ["Area", video ? "" : request.covered ? "Inside the home-visit area" : "OUTSIDE the home-visit area"],
        [
          "Price to quote",
          video || !request.covered
            ? ""
            : `${formatPounds(sessionPricePence("initial-assessment", "home", request.postcode))} first visit, ${formatPounds(sessionPricePence("follow-up", "home", request.postcode))} follow-up`,
        ],
        ["Email", request.email],
        ["Gender", optionLabel(GENDERS, request.gender)],
        ["Date of birth", request.dateOfBirth],
        ["Emergency contact", [request.emergencyName, request.emergencyPhone].filter(Boolean).join(", ")],
      ];

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from,
      to: [to],
      ...(request.email ? { reply_to: request.email } : {}),
      subject: `${suspect ? "[Possible spam] " : ""}${kind}: ${request.name}${request.postcode ? `, ${request.postcode}` : ""}${when ? `, ${when}` : ""}`,
      html: `
        <div style="font-family: Arial, Helvetica, sans-serif; color: #10233a; line-height: 1.6;">
          <h2 style="margin: 0 0 12px;">Please call back: ${kind.toLowerCase()}</h2>
          <p style="font-size: 18px; margin: 0 0 12px;"><strong>${escapeHtml(request.name)}</strong> ·
            <a href="tel:${escapeHtml(telHref(request.phone))}">${escapeHtml(request.phone)}</a></p>
          ${viaLine}
          ${rows
            .filter(([, value]) => value)
            .map(([label, value]) => `<p style="margin: 4px 0;"><strong>${label}:</strong> ${escapeHtml(value)}</p>`)
            .join("")}
          <p><strong>Notes:</strong><br />${request.note ? escapeHtml(request.note).replaceAll("\n", "<br />") : "None"}</p>
          <p style="color: #5b6b7a; font-size: 13px;">Came from: ${escapeHtml(channelLabel(channel))}. Also in the admin Enquiries tab.
          After the call: Admin → Patients → Add patient, then add the session. Payment is due after the session.</p>
        </div>
      `,
    }),
  });

  if (!response.ok) throw new Error(`Visit request email failed: ${await response.text()}`);
  return { sent: true };
}

export async function POST(request: Request) {
  if (await isRateLimited("FORM_RATE_LIMITER", clientIp(request))) {
    return NextResponse.json({ error: "Too many requests sent. Please wait a minute and try again." }, { status: 429 });
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  // Honeypot. It used to drop the request silently, and browser autofill filled
  // it for a real person (2026-11-25), who was told "Thanks" while nothing was
  // saved or sent. Never lose a request: keep it and say it may be spam.
  const honeypotFilled = [body.hp_ref, body.website].some((v) => typeof v === "string" && v.trim() !== "");

  const parsed = parseVisitRequest(body);
  if ("error" in parsed) return NextResponse.json({ error: parsed.error }, { status: 400 });
  const visit = parsed.value;
  const channel = cleanChannel(body.channel) || "direct";
  const byVoice = body.via === "voice";

  const db = getAdminDb();

  // Cold sales pitches typed into the note (and senders the owner marked as spam)
  // are kept in `heldEnquiries` with no alert email. The visitor still sees the
  // normal confirmation. If holding fails, the request is delivered normally.
  const verdict = scoreSubmission({ name: visit.name, email: visit.email, phone: visit.phone, message: visit.note });
  const blocked = db ? await isBlockedSender(db, visit) : false;
  const shouldHold = Boolean(db) && (blocked || verdict.level === "held");
  const suspect = honeypotFilled || verdict.level !== "ok";

  const { times, note, quick, ...details } = visit;
  const record = {
    ...details,
    visitTimes: times,
    service: quick ? "Quick query" : `${visit.visitType === "video" ? "Video" : "Home visit"}: booking request`,
    message: note,
    kind: "visit-request",
    source: byVoice ? "voice-assistant" : "visit-request-form",
    ...(byVoice ? { viaVoice: true } : {}),
    channel,
    createdAt: FieldValue.serverTimestamp(),
  };

  let saved = false;
  let held = false;
  if (db) {
    if (shouldHold) {
      try {
        await db.collection("heldEnquiries").add({
          ...record,
          status: "held",
          spamHeld: true,
          possibleSpam: true,
          heldBy: blocked ? "blocked-sender" : "auto",
          spamScore: verdict.score,
          spamReasons: blocked ? ["this sender was marked as spam before", ...verdict.reasons] : verdict.reasons,
        });
        saved = true;
        held = true;
      } catch (error) {
        console.error("[visit-request] could not hold a suspected pitch; delivering it normally", error);
      }
    }
    if (!held) {
      try {
        await db.collection("enquiries").add({
          ...record,
          status: "new",
          possibleSpam: suspect,
          ...(verdict.level !== "ok" ? { spamScore: verdict.score, spamReasons: verdict.reasons } : {}),
        });
        saved = true;
      } catch (error) {
        console.error("[visit-request] save failed", error);
      }
    }
    // The unfinished copy of this same request is no longer needed.
    const partialId = cleanPartialId(body.partialId);
    if (partialId) {
      try {
        await db.collection("enquiries").doc(partialDocId(partialId)).set(
          { status: "completed", unfinished: false, completedAt: FieldValue.serverTimestamp() },
          { merge: true },
        );
      } catch {
        // Only tidies the unfinished copy; the request itself is saved.
      }
    }
  }

  let emailSent = false;
  if (held) {
    // Held as a suspected pitch: no alert email, but the visitor sees the normal confirmation.
    emailSent = true;
  } else {
    try {
      emailSent = (await sendRequestEmail(visit, channel, suspect, byVoice)).sent;
    } catch (error) {
      console.error("[visit-request] email failed", error);
    }
  }

  if (!saved && !emailSent) {
    return NextResponse.json(
      { error: `Sorry, your request didn't go through. Please call or text ${PRACTICE_PHONE}.` },
      { status: 503 },
    );
  }
  return NextResponse.json({ ok: true, saved, emailSent, covered: visit.covered });
}
