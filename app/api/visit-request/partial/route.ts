import { NextResponse } from "next/server";

import { FieldValue, getAdminDb } from "@/lib/firebase-admin";
import { cleanPartialId, partialDocId } from "@/lib/partial-lead";
import { clientIp, isRateLimited } from "@/lib/rate-limit";
import { cleanChannel } from "@/lib/traffic-source";
import { VISIT_CONCERNS, optionLabel, visitRequestErrors } from "@/lib/visit-request";

function escapeHtml(value: string) {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

function telHref(phone: string) {
  const digits = phone.replace(/[^\d+]/g, "");
  return digits.startsWith("0") ? `+44${digits.slice(1)}` : digits;
}

async function emailOwner(name: string, phone: string, concern: string, visitType: string) {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) return;
  const to = process.env.ENQUIRY_EMAIL_TO || "hello@physioonclick.co.uk";
  const from = process.env.ENQUIRY_EMAIL_FROM || "PhysioOnClick <onboarding@resend.dev>";
  await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from,
      to: [to],
      subject: `Unfinished request: ${name}, ${phone}`,
      html: `<div style="font-family: Arial, Helvetica, sans-serif; color: #10233a; line-height: 1.6;">
        <h2 style="margin: 0 0 12px;">Started a request but has not finished it yet</h2>
        <p style="font-size: 18px; margin: 0 0 12px;"><strong>${escapeHtml(name)}</strong> ·
          <a href="tel:${escapeHtml(telHref(phone))}">${escapeHtml(phone)}</a></p>
        <p style="margin: 4px 0;"><strong>Help with:</strong> ${concern ? escapeHtml(concern) : "Not provided"}</p>
        <p style="margin: 4px 0;"><strong>Type:</strong> ${visitType === "video" ? "Video" : "Home visit"}</p>
        <p>They may still finish it. If no full request arrives soon, ring or WhatsApp them (a ready message is in
        Admin → Enquiries, marked Unfinished).</p>
      </div>`,
    }),
  });
}

/** Saves (or updates) an unfinished request once there is a valid name and number. */
export async function POST(request: Request) {
  if (await isRateLimited("FORM_RATE_LIMITER", clientIp(request))) {
    return NextResponse.json({ ok: false }, { status: 429 });
  }
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
  if ([body.hp_ref, body.website].some((v) => typeof v === "string" && v.trim() !== "")) {
    return NextResponse.json({ ok: true, saved: false });
  }
  const id = cleanPartialId(body.partialId);
  if (!id) return NextResponse.json({ ok: false }, { status: 400 });

  const text = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
  const name = text(body.name, 80);
  const phone = text(body.phone, 20);
  const errors = visitRequestErrors({ name, phone, email: "", quick: true });
  if (errors.name || errors.phone) return NextResponse.json({ ok: false, error: "Name and number needed." }, { status: 400 });

  const db = getAdminDb();
  if (!db) return NextResponse.json({ ok: true, saved: false });

  const ref = db.collection("enquiries").doc(partialDocId(id));
  const concern = text(body.concern, 40);
  const visitType = text(body.visitType, 10) === "video" ? "video" : "home";
  const existing = await ref.get();
  // Once the full request has arrived there is nothing more to keep.
  if (existing.exists && existing.data()?.status === "completed") return NextResponse.json({ ok: true, saved: false });

  await ref.set(
    {
      name,
      phone,
      email: "",
      concern,
      visitType,
      postcode: text(body.postcode, 10),
      town: text(body.town, 60),
      preferredDate: text(body.preferredDate, 10),
      lastStep: text(body.step, 20),
      service: "Unfinished request",
      message: `Started a ${visitType === "video" ? "video" : "home visit"} request${concern ? ` (${optionLabel(VISIT_CONCERNS, concern) || concern})` : ""} and did not finish it.`,
      kind: "visit-request-partial",
      source: "visit-request-form",
      channel: cleanChannel(body.channel) || "direct",
      unfinished: true,
      possibleSpam: false,
      updatedAt: FieldValue.serverTimestamp(),
      ...(existing.exists ? {} : { status: "unfinished", createdAt: FieldValue.serverTimestamp() }),
    },
    { merge: true },
  );
  if (!existing.exists) {
    try {
      await emailOwner(name, phone, optionLabel(VISIT_CONCERNS, concern), visitType);
    } catch (error) {
      console.error("[visit-request/partial] email failed", error);
    }
  }
  return NextResponse.json({ ok: true, saved: true });
}
