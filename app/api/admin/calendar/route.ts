import { NextResponse } from "next/server";

import { DecodedIdToken, getAdminAuth, getAdminDb } from "@/lib/firebase-admin";
import { googleCalendarConfig, listEvents } from "@/lib/google-calendar";
import { PRACTICE_TIME_ZONE, zonedTimeToUtc } from "@/lib/native-slots";

export type AdminCalendarItem = {
  date: string;
  time: string;
  title: string;
  where?: string;
  /** "booking" = on the website; "google" = only on the Google Calendar. */
  source: "booking" | "google";
  bookingId?: string;
};

// Same rule as app/api/admin/invoice.
function isAdmin(decoded: DecodedIdToken): boolean {
  const adminEmail = process.env.ADMIN_EMAIL || "hello@physioonclick.co.uk";
  return decoded.admin === true || (!!decoded.email && decoded.email === adminEmail);
}

export async function GET(request: Request) {
  const token = (request.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  const auth = getAdminAuth();
  const db = getAdminDb();
  if (!auth || !db) return NextResponse.json({ error: "Unavailable" }, { status: 500 });
  let decoded: DecodedIdToken;
  try {
    decoded = await auth.verifyIdToken(token);
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!isAdmin(decoded)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const month = new URL(request.url).searchParams.get("month") ?? "";
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) return NextResponse.json({ error: "Invalid month." }, { status: 400 });
  const [year, m] = month.split("-").map(Number);
  const first = `${month}-01`;
  const next = new Date(Date.UTC(year, m, 1)).toISOString().slice(0, 10);

  const snap = await db.collection("bookings").where("appointmentDate", ">=", first).where("appointmentDate", "<", next).get();
  const items: AdminCalendarItem[] = [];
  const known = new Set<string>();
  for (const doc of snap.docs) {
    const b = doc.data() as Record<string, unknown>;
    if (b.status === "cancelled") continue;
    const date = String(b.appointmentDate ?? "");
    const time = String(b.appointmentTime ?? "");
    known.add(`${date} ${time}`);
    items.push({
      date,
      time,
      title: `${String(b.fullName ?? "Patient")}: ${String(b.service ?? "Appointment")}`,
      ...(b.homeVisitAddress ? { where: String(b.homeVisitAddress) } : {}),
      source: "booking",
      bookingId: doc.id,
    });
  }

  // Manual entries made straight into Google Calendar.
  let googleConnected = false;
  const config = googleCalendarConfig();
  if (config) {
    const events = await listEvents(zonedTimeToUtc(first, "00:00").toISOString(), zonedTimeToUtc(next, "00:00").toISOString(), config);
    if (events.ok) {
      googleConnected = true;
      for (const event of events.value) {
        const allDay = !event.start.includes("T");
        const start = new Date(event.start);
        const date = allDay ? event.start : new Intl.DateTimeFormat("en-CA", { timeZone: PRACTICE_TIME_ZONE }).format(start);
        const time = allDay ? "" : start.toLocaleTimeString("en-GB", { timeZone: PRACTICE_TIME_ZONE, hour: "2-digit", minute: "2-digit" });
        if (known.has(`${date} ${time}`)) continue;
        items.push({ date, time, title: event.title, ...(event.where ? { where: event.where } : {}), source: "google" });
      }
    }
  }

  items.sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`));
  return NextResponse.json({ items, googleConnected });
}
