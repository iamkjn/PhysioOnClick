import { NextResponse } from "next/server";

import { createCalBooking } from "@/lib/cal-booking";
import { sendPaymentNotification } from "@/lib/emails/payment-notification-email";
import { sendReceiptEmail } from "@/lib/emails/receipt-email";
import { FieldValue, getAdminDb } from "@/lib/firebase-admin";
import { guestBookingOwnerFields } from "@/lib/guest-booking";
import { makeInvoiceNumber } from "@/lib/invoice";
import { createNativeBooking, googleBookingConfig } from "@/lib/native-booking";
import { metadataToIntent } from "@/lib/payments";
import { settlePackagePayment } from "@/lib/package-payment-webhook";
import { verifyStripeSignature } from "@/lib/payments/stripe";
import { bookServiceFor, calSlugFor, serviceLabelFor } from "@/lib/cal-services";
import type { BookServiceId } from "@/lib/site-data";

type StripeEvent = {
  id: string;
  type: string;
  data: {
    object: {
      id: string;
      amount_total?: number;
      currency?: string;
      metadata?: Record<string, string>;
    };
  };
};

type SlotState = "free" | "taken" | "unknown";

/**
 * Ask Cal.com whether the exact slot is still offered.
 * - "free":    Cal answered and still offers the slot.
 * - "taken":   Cal answered but the slot is no longer offered.
 * - "unknown": we could NOT verify (network error, 5xx, 429, bad JSON).
 *
 * On "unknown" the caller should still attempt the booking and let Cal.com be
 * the authority — a momentary Cal outage must not charge a customer and then
 * record slot_unavailable for a slot that was actually free.
 */
async function checkSlot(service: BookServiceId, startISO: string, visitType?: string): Promise<SlotState> {
  // Read live (not the module-level constant) so this route reacts to the
  // request-time env, matching how this handler is exercised in tests.
  const calUsername = process.env.NEXT_PUBLIC_CAL_USERNAME ?? "";
  if (!calUsername) return "unknown";
  const day = startISO.slice(0, 10); // YYYY-MM-DD
  const url = new URL("https://api.cal.com/v2/slots");
  url.searchParams.set("eventTypeSlug", calSlugFor(service, visitType));
  url.searchParams.set("username", calUsername);
  url.searchParams.set("start", day);
  url.searchParams.set("end", day);

  let res: Response;
  try {
    // Slots endpoint requires cal-api-version 2024-09-04 (2024-08-13 is the
    // bookings version and returns an error here — see app/api/cal/slots).
    res = await fetch(url.toString(), { headers: { "cal-api-version": "2024-09-04" } });
  } catch {
    return "unknown";
  }
  if (!res.ok) return "unknown";

  let json: { data?: Record<string, Array<{ start?: string }>> };
  try {
    json = (await res.json()) as { data?: Record<string, Array<{ start?: string }>> };
  } catch {
    return "unknown";
  }

  const wanted = new Date(startISO).getTime();
  for (const slots of Object.values(json.data ?? {})) {
    for (const slot of slots ?? []) {
      if (slot.start && new Date(slot.start).getTime() === wanted) return "free";
    }
  }
  return "taken";
}

export async function POST(request: Request) {
  const rawBody = await request.text();
  const signature = request.headers.get("stripe-signature") ?? "";
  const secret = process.env.STRIPE_WEBHOOK_SECRET ?? "";

  if (!verifyStripeSignature(rawBody, signature, secret)) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  let event: StripeEvent;
  try {
    event = JSON.parse(rawBody) as StripeEvent;
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  if (event.type !== "checkout.session.completed") {
    return NextResponse.json({ received: true }, { status: 200 });
  }

  const db = getAdminDb();
  if (!db) return NextResponse.json({ error: "Database unavailable" }, { status: 500 });

  // Idempotency: deterministic doc id per Stripe event.
  const paymentRef = db.collection("payments").doc(event.id);
  const existing = await paymentRef.get();
  if (existing.exists) return NextResponse.json({ received: true }, { status: 200 });

  const session = event.data.object;

  // Physio-arranged package paid from a /pay/{token} link: no Cal booking.
  if (session.metadata?.kind === "package-payment") {
    await settlePackagePayment(db, paymentRef, session);
    return NextResponse.json({ received: true }, { status: 200 });
  }

  const intent = metadataToIntent(session.metadata);
  if (!intent) {
    console.error("Stripe webhook missing booking metadata", session.id);
    return NextResponse.json({ error: "Missing metadata" }, { status: 400 });
  }

  // Reserve the idempotency doc BEFORE the slot check / booking. Any Stripe
  // retry after this point will see this doc at the read above and no-op —
  // it will never re-run the slot check or re-book. A doc stuck at
  // status:"processing" is an intentional signal for admin follow-up.
  await paymentRef.set({
    provider: "stripe",
    stripeSessionId: session.id,
    calBookingUid: "",
    amountPence: session.amount_total ?? 0,
    currency: session.currency ?? "gbp",
    status: "processing",
    email: intent.email,
    service: intent.service,
    createdAt: FieldValue.serverTimestamp(),
  });

  const ownerAlert = {
    amountPence: session.amount_total ?? 0,
    patientName: intent.name,
    patientEmail: intent.email,
    paidAtISO: new Date().toISOString(),
    stripeSessionId: session.id,
    appointmentISO: intent.startISO,
  };

  // Check the same event type createCalBooking will book (home only with an address).
  const slotVisitType = intent.visitType === "home" && intent.homeVisitAddress ? "home" : undefined;
  // Google route: createNativeBooking checks the calendar itself; Cal.com has no say.
  if (!googleBookingConfig() && (await checkSlot(intent.service, intent.startISO, slotVisitType)) === "taken") {
    // Cal confirmed the slot is gone between checkout and webhook. Record for
    // admin follow-up/refund. ("unknown" falls through to the booking attempt
    // below so a transient Cal error can't charge-without-booking.)
    await paymentRef.set({
      provider: "stripe",
      stripeSessionId: session.id,
      calBookingUid: "",
      amountPence: session.amount_total ?? 0,
      currency: session.currency ?? "gbp",
      status: "slot_unavailable",
      email: intent.email,
      service: intent.service,
      createdAt: FieldValue.serverTimestamp(),
    });
    console.error("Paid but slot unavailable — refund required", session.id);
    await sendPaymentNotification({
      ...ownerAlert,
      serviceLabel: serviceLabelFor(intent.service, slotVisitType),
      ...(slotVisitType ? { visitType: slotVisitType, homeVisitAddress: intent.homeVisitAddress } : {}),
      problem: "slot_unavailable",
    });
    return NextResponse.json({ received: true, warning: "slot_unavailable" }, { status: 200 });
  }

  // Home visits (Glasgow area) share the calendar with video calls; the visit
  // type + address ride along in metadata, and the amount paid is the whole
  // home-visit price. Video bookings add nothing here.
  const homeVisit =
    intent.visitType === "home" && intent.homeVisitAddress
      ? { visitType: "home" as const, homeVisitAddress: intent.homeVisitAddress }
      : null;

  const google = googleBookingConfig();
  const booking = google
    ? await createNativeBooking(
        {
          service: intent.service,
          visitType: homeVisit ? "home" : "video",
          startISO: intent.startISO,
          name: intent.name,
          email: intent.email,
          homeVisitAddress: homeVisit?.homeVisitAddress,
          prepaid: true,
          assessmentUid: intent.assessmentUid,
          assessmentPersonId: intent.assessmentPersonId,
          assessmentFormId: intent.assessmentFormId,
        },
        google,
      )
    : await createCalBooking({
    service: intent.service,
    startISO: intent.startISO,
    name: intent.name,
    email: intent.email,
    timeZone: intent.timeZone,
    focusAreas: intent.focusAreas,
    ...(homeVisit ?? {}),
  });

  if (!booking.ok) {
    await paymentRef.set({
      provider: "stripe",
      stripeSessionId: session.id,
      calBookingUid: "",
      amountPence: session.amount_total ?? 0,
      currency: session.currency ?? "gbp",
      status: "booking_failed",
      email: intent.email,
      service: intent.service,
      createdAt: FieldValue.serverTimestamp(),
    });
    console.error("Paid but Cal booking failed — refund required", session.id);
    await sendPaymentNotification({
      ...ownerAlert,
      serviceLabel: serviceLabelFor(intent.service, slotVisitType),
      ...(slotVisitType ? { visitType: slotVisitType, homeVisitAddress: intent.homeVisitAddress } : {}),
      problem: "booking_failed",
    });
    return NextResponse.json({ received: true, warning: "booking_failed" }, { status: 200 });
  }

  const invoiceNumber = makeInvoiceNumber(session.id);
  const purchasedService = bookServiceFor(intent.service);
  const isPackage = purchasedService.sessions > 1;
  const packageId = isPackage ? session.id : "";

  await paymentRef.set({
    provider: "stripe",
    stripeSessionId: session.id,
    calBookingUid: booking.uid,
    amountPence: session.amount_total ?? 0,
    currency: session.currency ?? "gbp",
    status: "paid",
    email: intent.email,
    service: intent.service,
    createdAt: FieldValue.serverTimestamp(),
    invoiceNumber,
    paidAt: new Date().toISOString(),
    // cal-webhook copies these onto the bookings doc if it is created after this.
    ...(homeVisit ?? {}),
    ...(isPackage
      ? {
          packageId,
          packageTotalSessions: purchasedService.sessions,
          packageUsedSessions: 1,
          packageRemainingSessions: purchasedService.sessions - 1,
        }
      : {}),
  });

  if (isPackage) {
    await db.collection("sessionPackages").doc(packageId).set({
      ownerUid: intent.assessmentUid ?? "",
      patientId: intent.assessmentPersonId ?? intent.assessmentUid ?? "",
      patientName: intent.name,
      email: intent.email,
      serviceId: intent.service,
      title: purchasedService.title,
      totalSessions: purchasedService.sessions,
      usedSessions: 1,
      remainingSessions: purchasedService.sessions - 1,
      status: "active",
      firstCalBookingUid: booking.uid,
      bookingUids: [booking.uid],
      stripeSessionId: session.id,
      // Server-only (no client rule on sessionPackages): later bundle
      // sessions are booked from this doc and must stay home visits.
      ...(homeVisit ?? {}),
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });
  }

  // Reconcile: if cal-webhook already created the bookings doc, stamp it paid.
  // If it hasn't yet, cal-webhook will find this payment doc (Task 6).
  try {
    const bookingSnap = await db
      .collection("bookings")
      .where("calBookingUid", "==", booking.uid)
      .limit(1)
      .get();
    if (!bookingSnap.empty) {
      await bookingSnap.docs[0].ref.update({
        paid: true,
        amountPaidPence: session.amount_total ?? 0,
        paymentProvider: "stripe",
        ...(homeVisit ?? {}),
        ...(isPackage
          ? {
              packageId,
              packageSessionNumber: 1,
              packageTotalSessions: purchasedService.sessions,
            }
          : {}),
      });
    }
  } catch (error) {
    console.error("Payment recorded but booking paid-flag update failed", error);
  }

  // The self-assessment is now filled in BEFORE payment (see
  // components/booking-step-time.tsx), so by the time we're here the form
  // already exists at patients/{assessmentUid}/people/{assessmentPersonId}/
  // assessmentForms/{assessmentFormId} with an empty bookingId (the real
  // booking didn't exist yet when it was submitted). Link the two together
  // now and mark the booking's assessment complete immediately — no
  // post-payment email/reminder needed.
  if (intent.assessmentUid && intent.assessmentPersonId && intent.assessmentFormId) {
    try {
      const assessmentRef = db
        .collection("patients")
        .doc(intent.assessmentUid)
        .collection("people")
        .doc(intent.assessmentPersonId)
        .collection("assessmentForms")
        .doc(intent.assessmentFormId);
      await assessmentRef.update({ bookingId: booking.uid });

      const bookingSnap = await db
        .collection("bookings")
        .where("calBookingUid", "==", booking.uid)
        .limit(1)
        .get();
      if (!bookingSnap.empty) {
        await bookingSnap.docs[0].ref.update({
          assessmentFormId: intent.assessmentFormId,
          assessmentCompletedAt: FieldValue.serverTimestamp(),
        });
        // Guest checkout (lib/guest-booking.ts): cal-webhook only sets
        // bookedBy when an account matches the attendee email, so an
        // unclaimed guest booking has none and every admin screen would show
        // its assessment as "Not submitted". Attach it to the uid whose
        // assessment form the update above just proved exists.
        if (!bookingSnap.docs[0].data().bookedBy) {
          await bookingSnap.docs[0].ref.update(
            guestBookingOwnerFields({
              assessmentUid: intent.assessmentUid,
              assessmentPersonId: intent.assessmentPersonId,
              patientName: intent.name,
            })
          );
        }
      }
      // If cal-webhook hasn't created the bookings doc yet, it reconciles
      // this from the payments doc itself — see app/api/cal-webhook/route.ts.
      await paymentRef.set(
        { assessmentUid: intent.assessmentUid, assessmentPersonId: intent.assessmentPersonId, assessmentFormId: intent.assessmentFormId },
        { merge: true }
      );
    } catch (error) {
      console.error("Assessment-to-booking linking failed (non-blocking)", error);
    }
  }

  // Invoice PDF and receipt email are two independent best-effort steps that
  // must never break the 200 response to Stripe — but they used to share one
  // try/catch, so a PDF/upload failure silently skipped the email too even
  // though it doesn't depend on the PDF succeeding. Each step now has its own
  // try/catch so one failure can't take the other down with it.
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
  const serviceLabel = serviceLabelFor(intent.service, homeVisit?.visitType);

  let pdfBytes: Uint8Array | undefined;
  try {
    const { generateInvoicePdf } = await import("@/lib/invoice-pdf");
    const { uploadObject } = await import("@/lib/firebase-admin");
    pdfBytes = await generateInvoicePdf({
      invoiceNumber,
      paidAtISO: new Date().toISOString(),
      amountPence: session.amount_total ?? 0,
      serviceLabel,
      patientName: intent.name,
      patientEmail: intent.email,
      sessionDateISO: intent.startISO,
      // Visit type only (prints the delivery line) — the address stays off the invoice.
      ...(homeVisit ? { visitType: "home" as const } : {}),
    });
    const pdfPath = `invoices/${invoiceNumber}.pdf`;
    const up = await uploadObject(pdfPath, pdfBytes, "application/pdf");
    if (up.ok) {
      await paymentRef.set({ invoicePdfPath: pdfPath }, { merge: true });
    }
  } catch (error) {
    console.error("Invoice PDF generation/upload failed (non-blocking)", error);
  }

  try {
    await sendReceiptEmail({
      to: intent.email,
      patientName: intent.name,
      invoiceNumber,
      serviceLabel,
      amountPence: session.amount_total ?? 0,
      receiptUrl: `${siteUrl}/book/receipt/${session.id}`,
      ...(homeVisit ?? {}),
      ...(pdfBytes
        ? { pdf: { filename: `invoice-${invoiceNumber}.pdf`, base64: Buffer.from(pdfBytes).toString("base64") } }
        : {}),
    });
  } catch (error) {
    console.error("Receipt email failed (non-blocking)", error);
  }

  // Never throws; see lib/emails/payment-notification-email.ts.
  await sendPaymentNotification({
    ...ownerAlert,
    serviceLabel,
    invoiceNumber,
    ...(homeVisit ?? {}),
    ...(pdfBytes
      ? { pdf: { filename: `invoice-${invoiceNumber}.pdf`, base64: Buffer.from(pdfBytes).toString("base64") } }
      : {}),
  });

  return NextResponse.json({ received: true }, { status: 200 });
}
