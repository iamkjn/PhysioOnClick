/**
 * Slot maths for the Google Calendar booking route (phase 1: pure, no network).
 *
 * Mirrors what the Cal.com schedule does for us today: standing hours
 * (lib/appointment-hours.ts, Europe/London), a minimum notice, a gap around
 * other appointments, and "busy" times taken from a calendar. Output has the
 * same shape as /api/cal/slots: { "YYYY-MM-DD": ["2026-12-21T09:00:00.000Z", ...] }.
 *
 * Nothing here talks to Google or Firestore, so it can be tested exhaustively.
 */
import { APPOINTMENT_HOURS } from "@/lib/appointment-hours";

export const PRACTICE_TIME_ZONE = "Europe/London";

export type BusyInterval = { start: string; end: string };

export type SlotOptions = {
  /** First and last day to offer, "YYYY-MM-DD" (practice-local dates), inclusive. */
  start: string;
  end: string;
  /** Length of the appointment in minutes. */
  minutes: number;
  /** Times already taken (from Google Calendar freebusy). */
  busy: BusyInterval[];
  /** Now, injectable for tests. */
  now?: Date;
  /** Earliest bookable time after now, in hours. Home visits use 24. */
  noticeHours?: number;
  /** Free gap kept before and after every busy interval, in minutes. */
  bufferMinutes?: number;
  /** Gap between offered start times, in minutes. */
  stepMinutes?: number;
  /** Override standing hours ("HH:mm"); defaults to APPOINTMENT_HOURS. */
  opens?: string;
  closes?: string;
};

const MINUTE = 60_000;
/** No appointment starts in the last hour, however short it is (last start 8pm). */
const LAST_START_BEFORE_CLOSE = 60 * MINUTE;

/** Offset (ms) of `timeZone` from UTC at the given instant. */
function zoneOffsetMs(instant: Date, timeZone: string): number {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(instant);
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  const asUtc = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"), get("second"));
  return asUtc - Math.floor(instant.getTime() / 1000) * 1000;
}

/** Wall-clock time in `timeZone` (e.g. 2026-07-01 09:00 London) as a UTC Date. */
export function zonedTimeToUtc(date: string, time: string, timeZone = PRACTICE_TIME_ZONE): Date {
  const [y, mo, d] = date.split("-").map(Number);
  const [h, mi] = time.split(":").map(Number);
  const guess = Date.UTC(y, mo - 1, d, h, mi);
  // Two passes settle the offset across a daylight-saving change.
  let utc = guess - zoneOffsetMs(new Date(guess), timeZone);
  utc = guess - zoneOffsetMs(new Date(utc), timeZone);
  return new Date(utc);
}

function addDays(date: string, days: number): string {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

function overlaps(startMs: number, endMs: number, busy: { s: number; e: number }[], bufferMs: number): boolean {
  return busy.some((b) => startMs < b.e + bufferMs && endMs > b.s - bufferMs);
}

function parseBusy(busy: BusyInterval[]): { s: number; e: number }[] {
  return busy
    .map((b) => ({ s: Date.parse(b.start), e: Date.parse(b.end) }))
    .filter((b) => Number.isFinite(b.s) && Number.isFinite(b.e) && b.e > b.s);
}

export function buildSlots(options: SlotOptions): Record<string, string[]> {
  const {
    start,
    end,
    minutes,
    busy,
    now = new Date(),
    noticeHours = 0,
    bufferMinutes = 0,
    stepMinutes = 30,
    opens = APPOINTMENT_HOURS.opens,
    closes = APPOINTMENT_HOURS.closes,
  } = options;

  if (!(minutes > 0) || !(stepMinutes > 0)) return {};
  const earliest = now.getTime() + noticeHours * 60 * MINUTE;
  const busyMs = parseBusy(busy);
  const bufferMs = bufferMinutes * MINUTE;
  const slots: Record<string, string[]> = {};

  for (let day = start; day <= end; day = addDays(day, 1)) {
    const open = zonedTimeToUtc(day, opens).getTime();
    const close = zonedTimeToUtc(day, closes).getTime();
    const starts: string[] = [];
    for (let t = open; t + minutes * MINUTE <= close && t <= close - LAST_START_BEFORE_CLOSE; t += stepMinutes * MINUTE) {
      if (t < earliest) continue;
      if (overlaps(t, t + minutes * MINUTE, busyMs, bufferMs)) continue;
      starts.push(new Date(t).toISOString());
    }
    if (starts.length > 0) slots[day] = starts;
  }
  return slots;
}

/**
 * Last check before a booking is written: is this exact start still free,
 * inside opening hours and past the notice period? Used to reject a slot that
 * was taken between "show times" and "confirm".
 */
export function isSlotBookable(
  startISO: string,
  options: Pick<SlotOptions, "minutes" | "busy" | "now" | "noticeHours" | "bufferMinutes" | "opens" | "closes">,
): boolean {
  const startMs = Date.parse(startISO);
  if (!Number.isFinite(startMs)) return false;
  const {
    minutes,
    busy,
    now = new Date(),
    noticeHours = 0,
    bufferMinutes = 0,
    opens = APPOINTMENT_HOURS.opens,
    closes = APPOINTMENT_HOURS.closes,
  } = options;
  const endMs = startMs + minutes * MINUTE;
  if (startMs < now.getTime() + noticeHours * 60 * MINUTE) return false;
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: PRACTICE_TIME_ZONE }).format(new Date(startMs));
  const close = zonedTimeToUtc(day, closes).getTime();
  if (startMs < zonedTimeToUtc(day, opens).getTime() || endMs > close || startMs > close - LAST_START_BEFORE_CLOSE) return false;
  return !overlaps(startMs, endMs, parseBusy(busy), bufferMinutes * MINUTE);
}
