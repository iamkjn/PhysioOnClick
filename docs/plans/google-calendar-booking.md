# Google Calendar + Meet booking route (alternative to Cal.com)

Status: phases 1 to 3 built (2026-12-19), off unless BOOKING_PROVIDER=google. Booking screen (pay after or now), pay-now via Stripe webhook, admin and chat cancel. Pay-after and cancel tested end to end on dev; pay-now not tested live. Still to do: reschedule, owner email alert, travel-time buffers, checking Cal.com bookings are on the calendar, Cloudflare secrets, then switch-over.

## Goal
Let patients reserve a time with no Cal.com, using the owner's Google Calendar for availability and Google Meet for video. Payment is the patient's choice: pay after the visit (cash or secure link) or pay now through the existing Stripe checkout. Nothing about the current Cal.com route changes while this is built.

## How booking works today (what must keep working)
| Piece | Where | What it does with Cal.com |
|---|---|---|
| Availability | `app/api/cal/slots/route.ts` | Reads Cal.com public slots (schedule, buffers, 24h notice, existing bookings). |
| Create booking | `lib/cal-booking.ts` (`createCalBooking`), `app/api/cal/book/route.ts` | POSTs to Cal.com, gets a booking `uid`. |
| Paid route | `app/api/checkout/create`, `app/api/payments/webhook/route.ts` | Stripe Checkout first; on payment the webhook calls `createCalBooking`, stores `calBookingUid` on the payment. |
| Booking record | `app/api/cal-webhook/route.ts` | On `BOOKING_CREATED/CANCELLED/RESCHEDULED` writes/updates the Firestore `bookings` doc (keyed by `calBookingUid`), links the patient, assessment form and payment, stores `meetingUrl`. |
| Cancel | `app/admin/actions.ts` (`cancelCalBooking`), `app/api/admin/cancel-booking` | Calls Cal.com cancel with `CAL_API_KEY`. |
| Everything downstream | reminders (`lib/appointment-reminder.ts`, Cloud Function `sendAssessmentReminders`), receipts/invoices, patient portal, admin tables, package sessions | Read the Firestore `bookings` doc, never Cal.com directly. |

Key point: everything after the booking is created reads the Firestore `bookings` document. So a new route that writes the same document shape reuses all of it.

## Design: a second provider behind a switch
- Env switch `BOOKING_PROVIDER` = `cal` (default, today's behaviour) or `google`. Per-request override `?provider=google` for testing only.
- New files only, no edits to the Cal.com code path except one `if` at each of the three entry points (slots, create, cancel).
- A Google booking gets `calBookingUid = "gcal_<eventId>"` and `provider: "google"` on the `bookings` doc, so existing queries, admin screens and reminders keep working unchanged.

### New pieces
1. `lib/google-calendar.ts` (REST over `fetch`, Workers-safe, no `googleapis` package): refresh-token exchange, `freeBusy`, `createEvent` (with `conferenceData.createRequest` for Meet when video, `location` = address for home visits, `sendUpdates=all`), `deleteEvent`, `patchEvent` (reschedule).
2. `lib/native-slots.ts` (pure, unit-tested): builds slots from `lib/appointment-hours.ts` (9am to 9pm every day), service length (`lib/cal-services.ts`), 24h notice for home visits, buffer between visits, minus busy times from Google.
3. `app/api/gcal/slots`, `app/api/gcal/book`: same request/response shapes as the Cal.com routes so the booking UI needs no change.
4. A slot lock (Firestore doc per start time, created only if absent) so two patients cannot take the same slot.
5. Booking doc written directly by `gcal/book` (the Cal webhook is not involved). Fields: same as webhook output plus `paid: false`, `paymentDue: "after_session"` for pay-later.
6. Pay-now: reuse `checkout/create`; the Stripe webhook calls the provider-neutral `createBooking()` (wrapper choosing Cal or Google) instead of `createCalBooking` directly.
7. Pay-later: `gcal/book` creates the event and booking straight away with no Stripe step; the existing owner payment-link and cash tools take payment after the visit.
8. Cancel and reschedule: provider-aware wrappers in `cancelCalBooking` and the admin cancel route; the patient portal gets the same.

## What the owner must do (I cannot do these)
1. Choose the Google account that owns the calendar (hello@ currently lands in `physioonclick@gmail.com`; a personal Gmail works for Calendar and Meet links).
2. In Google Cloud: enable the Calendar API, create an OAuth client (Web), add the redirect URL I give you, then approve access once (scopes: calendar events and free/busy). I will give exact click-by-click steps.
3. Put the resulting `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REFRESH_TOKEN`, `GOOGLE_CALENDAR_ID` in the Cloudflare secrets (and `.env.development` for dev). I never type secrets for you.
4. Resolve the GCP billing "past due" notice from 2026-11-04 if it applies to this project. The Calendar API itself is free but a suspended project stops API calls.

## Risks to decide on
- Cal.com does a lot invisibly: buffers, date overrides, minimum notice, timezone maths, reschedule links, confirmation and reminder emails. Each must be rebuilt or dropped on purpose. Google sends the calendar invite, and our Resend emails cover the rest.
- Double booking: Firestore has no transactions in our REST shim, so the slot lock (point 4) is essential. It needs one new helper (create-if-absent) in `lib/firebase-admin.ts` with tests.
- Home visits take travel time. Buffers should come from the postcode price band (`lib/home-visit-area.ts`), not a flat number.
- Existing Cal bookings stay on Cal.com until they pass. Both calendars must be checked for busy time during the switch-over, or a slot could be double booked across systems. The Google route should also read the Cal.com busy times, or the old route should be turned off at cut-over.
- Meet links on a personal Gmail are created through the Calendar API and work for guests without a Google account.

## Build phases (each shippable, default OFF)
0. Owner sets up Google credentials (above).
1. `lib/google-calendar.ts` + `lib/native-slots.ts` with unit tests (mocked fetch). No UI change.
2. `gcal/slots` + `gcal/book` + slot lock + booking doc, tested on the dev Firebase project with a test calendar.
3. Pay-later and pay-now wiring; provider-neutral `createBooking()`; cancel/reschedule.
4. Switch the "Reserve your time" button to the new flow on dev only; a week of test bookings.
5. Production switch per service (video first, home visits second), keep Cal.com as the fallback for a month.

## Not changing
Stripe, invoices, receipts, patient portal, assessments, reminders, admin tools, and the existing Cal.com route (until phase 5).

## Go-live checklist (prepared 2026-12-19)

1. Owner adds every upcoming Cal.com appointment to the physioonclick@gmail.com calendar (not verified by script).
2. Owner runs `sh scripts/set-google-booking-secrets.sh` (keys only; stays off).
3. Deploy this branch with /deploy-prod; confirm the live commit first. Behaviour is unchanged while the flag is unset.
4. Set `BOOKING_PROVIDER=google` as a Worker secret. `/book` reads it at request time. Check `PAYMENT_NOTIFY_EMAIL` is set in production (new-booking alerts use it).
5. Make one real test booking and cancel it from admin. Test pay-now once.
6. Turn off the public cal.com booking page, or it can still double-book.

Rollback: delete the `BOOKING_PROVIDER` secret.
Not built: self-service reschedule, travel time by postcode distance.
