import { NextRequest, NextResponse } from "next/server";

import { isBookServiceId } from "@/lib/cal-services";
import { availableSlots, googleBookingConfig, MAX_DAYS_AHEAD } from "@/lib/native-booking";

/** Same request and response shape as /api/cal/slots, from Google Calendar. */
export async function GET(request: NextRequest) {
  const config = googleBookingConfig();
  if (!config) return NextResponse.json({ error: "Not found." }, { status: 404 });

  const params = request.nextUrl.searchParams;
  const service = params.get("service");
  if (!isBookServiceId(service)) return NextResponse.json({ error: "Invalid or missing service." }, { status: 400 });

  const start = params.get("start") ?? "";
  const end = params.get("end") ?? "";
  const days = (Date.parse(`${end}T00:00:00Z`) - Date.parse(`${start}T00:00:00Z`)) / 86_400_000;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(start) || !/^\d{4}-\d{2}-\d{2}$/.test(end) || !(days >= 0 && days <= MAX_DAYS_AHEAD)) {
    return NextResponse.json({ error: "start and end must be a valid date range." }, { status: 400 });
  }

  const visitType = params.get("visit") === "home" ? "home" : "video";
  const result = await availableSlots({ service, visitType, start, end }, config);
  if (!result.ok) return NextResponse.json({ error: "Unable to load available times." }, { status: 502 });
  return NextResponse.json({ slots: result.value });
}
