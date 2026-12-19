/**
 * Booking on the owner's Google Calendar (no Cal.com). Off unless
 * BOOKING_PROVIDER=google and the Google values are set.
 *
 * The record written to `bookings` has the same shape as the Cal.com webhook's,
 * with calBookingUid "gcal_<eventId>", so portal, admin and reminders read it
 * unchanged.
 */
import { minutesFor, serviceLabelFor } from "@/lib/cal-services";
import { FieldValue, getAdminDb, isAlreadyExistsError } from "@/lib/firebase-admin";
import { createEvent, deleteEvent, getBusy, googleCalendarConfig, type GoogleCalendarConfig } from "@/lib/google-calendar";
import type { VisitType } from "@/lib/home-visit";
import { buildSlots, zonedTimeToUtc, PRACTICE_TIME_ZONE } from "@/lib/native-slots";
import type { BookServiceId } from "@/lib/site-data";

const CELL_MINUTES = 30;
export const MAX_DAYS_AHEAD = 62;

export function googleBookingConfig(): GoogleCalendarConfig | null {
  return process.env.BOOKING_PROVIDER === "google" ? googleCalendarConfig() : null;
}

/** Home visits need a day's notice and travel time; video needs neither much. */
export function slotRules(visitType: VisitType) {
  return visitType === "home" ? { noticeHours: 24, bufferMinutes: 30 } : { noticeHours: 2, bufferMinutes: 0 };
}

const londonDay = (date: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: PRACTICE_TIME_ZONE }).format(date);

export async function availableSlots(
  input: { service: BookServiceId; visitType: VisitType; start: string; end: string },
  config: GoogleCalendarConfig,
) {
  const from = zonedTimeToUtc(input.start, "00:00").toISOString();
  const to = new Date(zonedTimeToUtc(input.end, "00:00").getTime() + 36 * 3_600_000).toISOString();
  const busy = await getBusy(from, to, config);
  if (!busy.ok) return busy;
  return {
    ok: true as const,
    value: buildSlots({
      start: input.start,
      end: input.end,
      minutes: minutesFor(input.service, input.visitType),
      busy: busy.value,
      ...slotRules(input.visitType),
    }),
  };
}

/** One lock per half hour covered, so overlapping bookings collide whatever their length. */
export function lockIds(startISO: string, minutes: number): string[] {
  const start = Date.parse(startISO);
  return Array.from({ length: Math.ceil(minutes / CELL_MINUTES) }, (_, i) =>
    new Date(start + i * CELL_MINUTES * 60_000).toISOString(),
  );
}

export type NativeBookingInput = {
  service: BookServiceId;
  visitType: VisitType;
  startISO: string;
  name: string;
  email: string;
  phone: string;
  homeVisitAddress?: string;
};

export type NativeBookingResult =
  | { ok: true; uid: string; meetingUrl?: string }
  | { ok: false; status: number; error: string };

const TAKEN = { ok: false as const, status: 409, error: "Sorry, that time has just been taken. Please choose another." };

export async function createNativeBooking(input: NativeBookingInput, config: GoogleCalendarConfig): Promise<NativeBookingResult> {
  const db = getAdminDb();
  if (!db) return { ok: false, status: 503, error: "Booking is not available right now." };

  const day = londonDay(new Date(input.startISO));
  const free = await availableSlots({ service: input.service, visitType: input.visitType, start: day, end: day }, config);
  if (!free.ok) return { ok: false, status: 502, error: "Unable to check the calendar." };
  if (!free.value[day]?.includes(input.startISO)) return TAKEN;

  const minutes = minutesFor(input.service, input.visitType);
  const locks = lockIds(input.startISO, minutes).map((id) => db.collection("slotLocks").doc(id));
  const lockBatch = db.batch();
  for (const ref of locks) lockBatch.create(ref, { createdAt: FieldValue.serverTimestamp() });
  try {
    await lockBatch.commit();
  } catch (error) {
    if (isAlreadyExistsError(error)) return TAKEN;
    console.error("gcal slot lock failed", error);
    return { ok: false, status: 502, error: "Unable to create booking." };
  }

  const releaseLocks = async () => {
    const batch = db.batch();
    for (const ref of locks) batch.delete(ref);
    await batch.commit().catch((error) => console.error("gcal slot lock release failed", error));
  };

  const home = input.visitType === "home";
  const label = serviceLabelFor(input.service, input.visitType);
  const event = await createEvent(
    {
      summary: `${label}: ${input.name}`,
      description: `PhysioOnClick appointment. Pay after your session.\nPhone: ${input.phone}`,
      startISO: input.startISO,
      minutes,
      attendeeEmail: input.email,
      attendeeName: input.name,
      ...(home ? { location: input.homeVisitAddress } : { withMeet: true }),
      requestId: crypto.randomUUID(),
      privateProperties: { service: input.service },
    },
    config,
  );
  if (!event.ok) {
    await releaseLocks();
    console.error("gcal event create failed", event.status, event.error);
    return { ok: false, status: 502, error: "Unable to create booking." };
  }

  const uid = `gcal_${event.value.eventId}`;
  const start = new Date(input.startISO);
  const appointmentTime = start.toLocaleTimeString("en-GB", { timeZone: PRACTICE_TIME_ZONE, hour: "2-digit", minute: "2-digit" });
  const longDate = start.toLocaleDateString("en-GB", {
    timeZone: PRACTICE_TIME_ZONE,
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  try {
    let owner: string | null = null;
    for (const collection of ["users", "patients"]) {
      const snap = await db.collection(collection).where("email", "==", input.email).limit(1).get();
      if (!snap.empty) {
        owner = snap.docs[0].id;
        break;
      }
    }
    await db.collection("bookings").add({
      fullName: input.name,
      email: input.email,
      phone: input.phone,
      service: label,
      appointmentDate: day,
      appointmentTime,
      appointmentLabel: `${longDate} at ${appointmentTime}`,
      sessionDate: start,
      notes: "",
      status: "upcoming",
      source: "google-calendar",
      provider: "google",
      calBookingUid: uid,
      paid: false,
      paymentDue: "after_session",
      createdAt: FieldValue.serverTimestamp(),
      ...(event.value.meetUrl ? { meetingUrl: event.value.meetUrl } : {}),
      ...(home ? { visitType: "home", homeVisitAddress: input.homeVisitAddress } : {}),
      ...(owner
        ? { bookedBy: owner, patientType: "self", patientId: owner, patientName: input.name, patientAvatarUrl: "" }
        : {}),
    });
  } catch (error) {
    console.error("gcal booking record failed", error);
    await deleteEvent(event.value.eventId, config);
    await releaseLocks();
    return { ok: false, status: 502, error: "Unable to create booking." };
  }

  return { ok: true, uid, ...(event.value.meetUrl ? { meetingUrl: event.value.meetUrl } : {}) };
}
