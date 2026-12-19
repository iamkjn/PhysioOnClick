import { NextResponse } from "next/server";

import { isBookServiceId, isOnSale } from "@/lib/cal-services";
import { DEFAULT_VISIT_TYPE, isVisitType, validateHomeVisit, type VisitType } from "@/lib/home-visit";
import { isCoveredPostcode } from "@/lib/home-visit-area";
import { createNativeBooking, googleBookingConfig, MAX_DAYS_AHEAD } from "@/lib/native-booking";
import { clientIp, isRateLimited } from "@/lib/rate-limit";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const fail = (error: string, status = 400) => NextResponse.json({ ok: false, error }, { status });
const text = (value: unknown) => (typeof value === "string" ? value.trim() : "");

/**
 * "Reserve now, pay after": creates the appointment without payment. Because
 * no money is taken, it is rate limited and asks for a phone number.
 */
export async function POST(request: Request) {
  const config = googleBookingConfig();
  if (!config) return fail("Not found.", 404);
  if (await isRateLimited("FORM_RATE_LIMITER", `gcal-book:${clientIp(request)}`)) {
    return fail("Too many attempts. Please try again shortly.", 429);
  }

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return fail("Invalid request body.");

  const { service } = body;
  if (!isBookServiceId(service) || !isOnSale(service)) return fail("Invalid or missing service.");

  const start = new Date(text(body.start));
  const ahead = start.getTime() - Date.now();
  if (!(ahead > 0 && ahead <= MAX_DAYS_AHEAD * 86_400_000)) return fail("Invalid start time.");

  const name = text(body.name);
  if (!name || name.length > 100) return fail("Invalid or missing name.");
  const email = text(body.email).toLowerCase();
  if (email.length > 200 || !EMAIL_PATTERN.test(email)) return fail("Invalid or missing email.");
  const phone = text(body.phone);
  if (phone.replace(/\D/g, "").length < 10 || phone.length > 30) return fail("Please add a phone number we can reach you on.");

  let visitType: VisitType = DEFAULT_VISIT_TYPE;
  if (body.visitType !== undefined) {
    if (!isVisitType(body.visitType)) return fail("Invalid visit type.");
    visitType = body.visitType;
  }
  let homeVisitAddress: string | undefined;
  if (visitType === "home") {
    const home = validateHomeVisit(body.homeAddressLine, body.homePostcode);
    if (!home.ok) return fail(home.error);
    if (!isCoveredPostcode(home.postcode)) return fail("Please contact us so we can talk about a home visit at that postcode.");
    homeVisitAddress = home.homeVisitAddress;
  }

  const id = (value: unknown) => (/^[A-Za-z0-9_-]{1,64}$/.test(text(value)) ? text(value) : undefined);
  const result = await createNativeBooking(
    {
      service,
      visitType,
      startISO: start.toISOString(),
      name,
      email,
      phone,
      homeVisitAddress,
      assessmentUid: id(body.assessmentUid),
      assessmentPersonId: id(body.assessmentPersonId),
      assessmentFormId: id(body.assessmentFormId),
    },
    config,
  );
  if (!result.ok) return fail(result.error, result.status);
  return NextResponse.json({ ok: true, uid: result.uid, meetingUrl: result.meetingUrl });
}
