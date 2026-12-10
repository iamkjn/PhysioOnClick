import { getAdminDb } from "@/lib/firebase-admin";
import { isBookServiceId, serviceLabelFor } from "@/lib/cal-services";
import { formatPersonName } from "@/lib/name-format";

export type ReceiptData = {
  invoiceNumber: string;
  paidAt: string;
  /** The whole amount paid. A home visit is one price; payments made under the
   *  old separately-charged travel fee already include it here. */
  amountPence: number;
  /** Standard price when a discount was given, else absent. */
  listPricePence?: number;
  service: string;
  serviceLabel: string;
  patientName: string;
  patientEmail: string;
  sessionDate: string | null;
  /** A package payment's plan dates ("15–21 November 2026"), shown instead of sessionDate. */
  sessionDateText: string | null;
  status: string;
};

export async function getReceiptBySession(sessionId: string): Promise<ReceiptData | null> {
  if (!sessionId) return null;
  const db = getAdminDb();
  if (!db) return null;

  const paySnap = await db
    .collection("payments")
    .where("stripeSessionId", "==", sessionId)
    .limit(1)
    .get();
  if (paySnap.empty) return null;

  const pay = paySnap.docs[0].data() as {
    status?: string;
    invoiceNumber?: string;
    paidAt?: string;
    amountPence?: number;
    service?: string;
    email?: string;
    calBookingUid?: string;
    visitType?: string;
    /** Package payments (lib/package-payment-webhook) have no booking to read a name from. */
    patientName?: string;
    sessionDateText?: string;
    listPricePence?: number;
  };
  if (pay.status !== "paid" || !pay.invoiceNumber) return null;

  const service = pay.service ?? "";
  const serviceLabel = isBookServiceId(service) ? serviceLabelFor(service, pay.visitType) : service;

  let patientName = formatPersonName(pay.patientName, "");
  let sessionDate: string | null = null;
  if (pay.calBookingUid) {
    const bookSnap = await db
      .collection("bookings")
      .where("calBookingUid", "==", pay.calBookingUid)
      .limit(1)
      .get();
    if (!bookSnap.empty) {
      const b = bookSnap.docs[0].data() as { fullName?: string; sessionDate?: unknown };
      patientName = formatPersonName(b.fullName, "");
      const sd = b.sessionDate;
      if (typeof sd === "string") sessionDate = sd;
      else if (sd && typeof sd === "object" && "toDate" in sd && typeof (sd as { toDate: unknown }).toDate === "function") {
        sessionDate = (sd as { toDate: () => Date }).toDate().toISOString();
      } else if (sd instanceof Date) sessionDate = sd.toISOString();
    }
  }

  return {
    invoiceNumber: pay.invoiceNumber,
    paidAt: pay.paidAt ?? "",
    amountPence: pay.amountPence ?? 0,
    ...(pay.listPricePence ? { listPricePence: pay.listPricePence } : {}),
    service,
    serviceLabel,
    patientName,
    patientEmail: pay.email ?? "",
    sessionDate,
    sessionDateText: pay.sessionDateText?.trim() || null,
    status: pay.status,
  };
}
