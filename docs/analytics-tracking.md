# Analytics tracking registry

This is the map of every Firebase Analytics / GA4 event fired anywhere in the
app, organized by screen (`app/**/page.tsx`). It is **not** related to Google
Search Console or organic-search rankings — this is user-behavior analytics
(navigation, clicks, conversions), visible in the Firebase / GA4 console. It
has zero effect on SEO.

All events go through `lib/analytics.ts`'s `track()` (or the typed
`trackLibraryEvent()` wrapper). Every call is consent-gated: nothing is sent
until the visitor has granted cookie consent (`poc-cookie-consent === "granted"`
in `localStorage`, the UK PECR gate — see `components/cookie-consent.tsx`), and
the wrapper is SSR-safe and fire-and-forget (it never throws).

## Why this file won't silently go stale

A markdown file nobody is forced to touch rots the moment someone adds,
renames, or deletes a page. There is no filesystem watcher that keeps a
document like this honest on its own — so instead this repo has
`tests/app/analytics-tracking-registry.test.ts`, a structural Vitest test
that:

1. Globs every `page.tsx` file under `app/` (recursively) at test time — the
   same way this file's list was produced: `find app -name "page.tsx" | sort`.
2. Parses this file for every real page path mentioned in backticks below
   (e.g. `app/exercises/area/[bodyArea]/page.tsx`).
3. Fails the suite if a real `page.tsx` has no entry here, or if an entry here
   points at a `page.tsx` that no longer exists.

`npm run test:run` already runs before every commit in this project's normal
workflow, so adding, removing, or moving a page fails CI until this file is
updated to match. That is the realistic, durable version of "keeps itself up
to date" for a static document — **do not delete that test as an annoyance;
it is the entire mechanism that keeps this file trustworthy.** The test only
checks that a page has *an* entry, not that the entry's event list is still
accurate — keeping the event list itself correct when you add/remove a
`track()` call is still on the person making that change.

## Sitewide events (not repeated per page below)

Two events fire from components mounted once in the root layout
(`app/layout.tsx`) and so can in principle fire from *any* page, in addition
to whatever is listed for that page below:

- **`page_view`** — fired automatically on every App Router navigation by
  `components/analytics-tracker.tsx` (`AnalyticsTracker`, mounted in
  `app/layout.tsx`). Params: `page_path`, `page_location`, `page_title`. This
  is the baseline "did anyone visit this screen" signal and is listed
  explicitly for every page below since it is the one event guaranteed to
  fire everywhere.
- **`book_now_click`** with `{ source: "header" }` — the header's own "Book
  Now" button (`components/site-header.tsx`), present in the primary nav on
  every route via the root layout.
- **`chat_open`** with `{ source: "widget" }` — opening the floating chat
  widget (`components/chat-widget.tsx`), also mounted in the root layout.

Below, "custom events" means events beyond these three sitewide ones.

- **`contact_click`** with `{ method: "whatsapp" | "email", source, topic }`,
  plus Growth events **`whatsapp_click`** / **`email_click`** `{ source, topic }`
  — a tap on "WhatsApp us" or "Email us" (`components/contact-options.tsx`).
  `source` is where the buttons sit: `contact_bar` (the phone-only bottom bar,
  `components/contact-bar.tsx`, on `/`, `/about`, `/pricing`, `/contact`,
  `/services`, `/services/*` and the three Glasgow pages), `home_visits_page`,
  `glasgow_page`, `manual_therapy_page`, `service_detail_page`, `contact_page`,
  `home_cta_band` or `pricing_cta_band`. `topic` is the prefilled message
  (`general`, `home-visit`, `neuro`, `manual-therapy`; see `lib/practice-contact.ts`).
  Shown in admin Growth as "WhatsApp & email taps" (`/admin/growth/contact-taps`).
  A tap opens the visitor's app; it doesn't prove a message was sent.
  Two more `source` values sit in the booking flow: `booking_details` (under the
  "Time & your details" form, `components/booking-step-time.tsx`) and
  `booking_assessment` (top of the pre-payment questionnaire,
  `components/assessment-wizard.tsx` via its `contactTopic` prop).
- **Visitor source** (Growth events only, not GA). Every Growth event carries
  top-level `channel` (`facebook`, `instagram`, `google`, `google-ads`, `bing`,
  `chatgpt`, `email`, `whatsapp`, `other`, `direct`, or a cleaned `utm_source`)
  and `referrerHost` (bare host name or ""). `lib/growth-tracking.ts` works the
  source out once per browser tab from the first page's `utm_source`, click ids
  (`fbclid`, `gclid`, `msclkid`), the in-app browser's user agent (Facebook's
  app often sends no referrer) and `document.referrer`
  (`lib/traffic-source.ts`); the track route re-validates it and falls back to
  the user agent for older cached pages. Shown in admin Growth as "Where
  visitors came from" (`/admin/growth/sources`). Events before 21 Nov 2026 have
  no `channel`; the dashboard infers Facebook from their stored user agent.

## Public marketing

| Page | Events |
|---|---|
| `app/page.tsx` | `page_view`. Hero CTA: `book_now_click` `{ source: "homepage_hero" }` (`components/home-hero-section.tsx`, signed-out hero only). Signed-in visitors instead render `HomeDashboard`, which pulls in the exercise events below. |
| `app/about/page.tsx` | `page_view` only. |
| `app/services/page.tsx` | `page_view`. Per-service card CTA: `service_book_click` `{ service_slug, source: "service_card" }` (`components/tracked-book-link.tsx`, one per listed service). Bottom CTA band: `service_book_click` `{ service_slug: "cta_band", source: "services_cta_band" }` **and** `book_now_click` `{ source: "service_list" }` (same click, two events — see `extraEvent` on `TrackedBookLink`). |
| `app/services/[slug]/page.tsx` | `page_view`. Primary CTA: `service_book_click` `{ service_slug, source: "service_detail_page" }`. Bottom CTA band: `service_book_click` `{ service_slug: "cta_band", source: "service_detail_cta_band" }` **and** `book_now_click` `{ source: "service_detail" }` (same click). |
| `app/pricing/page.tsx` | `page_view`. Bottom CTA band: `book_now_click` `{ source: "pricing_page" }`. (Per-plan "Book Now"/"Get Started" cards are plain `/book?service=` links, not separately tracked — see "Confirmed gap on public marketing pages" note in the project brief; only the one primary CTA is instrumented here.) |
| `app/glasgow-physiotherapist/page.tsx` | `page_view`. Hero CTA: `book_now_click` `{ source: "glasgow_page" }`. |
| `app/physiotherapy-home-visits-glasgow/page.tsx` | `page_view`. Hero CTA: `book_now_click` `{ source: "home_visits_page" }`. |
| `app/physiotherapy-home-visits/[town]/page.tsx` | `page_view`. One statically generated page per town in `lib/home-visit-towns.ts`. Hero CTAs: `book_now_click` `{ source: "home_visits_town_<slug>" }` (request a visit) and `{ source: "home_visits_town_<slug>_online" }` (book and pay online), with `-` in the slug written as `_`. Contact buttons: `contact_click` with the same `source`. |
| `app/locations/page.tsx` | `page_view`. Closing CTAs are plain links. The area search runs in the browser and records nothing. |
| `app/locations/[area]/page.tsx` | `page_view`. One statically generated page per area in `lib/locations.ts`. Hero CTAs: `book_now_click` `{ source: "locations_<slug>" }` (request a visit) and `{ source: "locations_<slug>_online" }` (book and pay online), with `-` in the slug written as `_`. Contact buttons: `contact_click` with the same `source`. |
| `app/manual-therapy-glasgow/page.tsx` | `page_view`. Hero CTA: `book_now_click` `{ source: "manual_therapy_page" }`. |
| `app/falls-prevention-physiotherapy-glasgow/page.tsx` | `page_view`. Hero CTA: `book_now_click` `{ source: "falls_prevention_physiotherapy_glasgow_page" }`. Contact options use topic `condition`. |
| `app/elderly-physiotherapy-glasgow/page.tsx` | `page_view`. Hero CTA: `book_now_click` `{ source: "elderly_physiotherapy_glasgow_page" }`. Contact options use topic `condition`. |
| `app/sports-injury-physiotherapy-glasgow/page.tsx` | `page_view`. Hero CTA: `book_now_click` `{ source: "sports_injury_physiotherapy_glasgow_page" }`. Contact options use topic `condition`. |
| `app/chronic-pain-physiotherapy-glasgow/page.tsx` | `page_view`. Hero CTA: `book_now_click` `{ source: "chronic_pain_physiotherapy_glasgow_page" }`. Contact options use topic `condition`. |
| `app/fnd-physiotherapy-glasgow/page.tsx` | `page_view`. Hero CTA: `book_now_click` `{ source: "fnd_physiotherapy_glasgow_page" }`. Contact options use topic `condition`. |
| `app/parkinsons-physiotherapy-glasgow/page.tsx` | `page_view`. Hero CTA: `book_now_click` `{ source: "parkinsons_physiotherapy_glasgow_page" }`. Contact options use topic `condition`. |
| `app/stroke-physiotherapy-glasgow/page.tsx` | `page_view`. Hero CTA: `book_now_click` `{ source: "stroke_physiotherapy_glasgow_page" }`. Contact options use topic `condition`. |
| `app/post-operative-physiotherapy-glasgow/page.tsx` | `page_view`. Hero CTA: `book_now_click` `{ source: "post_operative_physiotherapy_glasgow_page" }`. Contact options use topic `condition`. |
| `app/request-visit/page.tsx` | `page_view`. The "Request a home visit" call-back form (`components/visit-request-form.tsx`): on a successful send, Growth `visit_request_sent` and GA `visit_request_sent` `{ source: "request_visit_page", covered }`. The request itself (name, phone, postcode, times, note, `channel`) is stored in `enquiries` with `kind: "visit-request"` and emailed to hello@ by `app/api/visit-request/route.ts`. Shown in admin Growth as "Call-back requests" (`/admin/growth/visit-requests`). The Glasgow pages' primary home-visit CTAs, the homepage hero and the phone contact bar's "Call me back" button all lead here. |
| `app/plan/page.tsx` | `page_view` (fridge-magnet QR target, so scans arrive with `utm_source=fridge_magnet`). Book links: `book_now_click` `{ source: "fridge_magnet_plan" }` (patient's next visit) and `{ source: "fridge_magnet_new" }` (someone new). |
| `app/online-physiotherapy-scotland/page.tsx` | `page_view`. Hero CTA: `book_now_click` `{ source: "scotland_page" }`. |
| `app/how-online-physiotherapy-works/page.tsx` | `page_view`. Bottom CTA band: `book_now_click` `{ source: "how_it_works_page" }`. |
| `app/contact/page.tsx` | `page_view`. "Book an appointment" CTA: `book_now_click` `{ source: "contact_page" }`. The contact form itself (`components/contact-form.tsx`) is not separately tracked. |
| `app/search/page.tsx` | `page_view` only. |
| `app/medical-disclaimer/page.tsx` | `page_view` only. |
| `app/count-me-out/page.tsx` | No events, and never counted. The owner's "don't count this device" switch (`components/count-me-out.tsx`): sets `poc-internal-device` in that browser's local storage (`lib/internal-device.ts`), after which Growth (`trackGrowthEvent`), Firebase Analytics and the gtag.js guard script all skip that device. Noindex; not linked from the site. |
| `app/privacy-policy/page.tsx` | `page_view` only. |
| `app/professional-standards/page.tsx` | `page_view` only. |
| `app/cancellation-policy/page.tsx` | `page_view` only. |
| `app/terms/page.tsx` | `page_view` only. |

## Blog

| Page | Events |
|---|---|
| `app/blog/page.tsx` | `page_view` only (index/listing). |
| `app/blog/[slug]/page.tsx` | `page_view`. `blog_read_complete` `{ slug }` (`components/blog-detail-actions.tsx`, fires once the reader reaches the end of the article). |
| `app/guides/page.tsx` | `page_view` only (index/listing). |
| `app/guides/[slug]/page.tsx` | `page_view`. CTA band: `service_book_click` `{ service_slug: "initial-assessment", source: "guide-cta-band" }` **and** `book_now_click` `{ source: "guide-cta-band" }` (same click). |
| `app/online-physiotherapy-for/[slug]/page.tsx` | `page_view`. Primary and CTA-band booking links: `service_book_click` `{ service_slug: "initial-assessment", source: "online-physio-landing" \| "online-physio-cta-band", slug }` **and** `book_now_click` `{ source }` (same click). |

## Exercise library

All `library_*` events go through the typed `trackLibraryEvent()` wrapper
(`lib/analytics.ts`), each with a single `slug` param.

| Page | Events |
|---|---|
| `app/exercises/page.tsx` | `page_view`. `library_hub_view` `{ slug: "exercises" }` on mount (`<TrackView>`, the library's own top-level index — reuses the same event condition-hub pages use, distinguished by the constant slug `"exercises"`). |
| `app/exercises/[slug]/page.tsx` | `page_view`. `library_exercise_view` `{ slug: exercise.slug }` on mount. `library_add_to_plan` `{ slug: exerciseSlug }` from `components/exercise-library/add-to-plan-button.tsx`. `library_embed_copy` `{ slug }` from `components/exercise-library/embed-exercise-button.tsx`. `library_3d_view` `{ slug }` from `components/exercise-library/exercise-hero-media.tsx` each time the 3D view opens. |
| `app/exercises/area/[bodyArea]/page.tsx` | `page_view`. `library_area_view` `{ slug: area.key }` on mount (new event — body-area filter pages are a distinct page type from a condition hub or the top-level index). |
| `app/exercises/for/[condition]/page.tsx` | `page_view`. `library_hub_view` `{ slug: condition.slug }` on mount. `library_pdf_request` `{ slug: conditionSlug }` from `components/exercise-library/condition-pdf-form.tsx`. |
| `app/exercises/how-we-make-this/page.tsx` | `page_view` only. |
| `app/exercises/tests/page.tsx` | `page_view`. `library_selftest_view` `{ slug: "self-test-index" }` on mount (reuses the self-check detail page's event, distinguished by the constant slug `"self-test-index"` vs a real test slug). |
| `app/exercises/tests/[slug]/page.tsx` | `page_view`. `library_selftest_view` `{ slug: test.slug }` on mount. `library_selftest_cta_click` `{ slug: test.slug }` from the in-page CTA (`TrackedBookLink` with an `event` override). |

## Booking flow

| Page | Events |
|---|---|
| `app/book/page.tsx` | `page_view`. `booking_step_service_done` `{ service_id, focus_areas }` and `booking_confirmed` `{ service_id, for_dependent }` from `components/booking-flow.tsx`, the custom 3-step service → time → confirmation flow. |
| `app/book/success/page.tsx` | `page_view` only (post-payment landing page). |
| `app/book/receipt/[session]/page.tsx` | `page_view` only (printable receipt, reachable by the unguessable Stripe session id). |
| `app/pay/[token]/page.tsx` | `page_view` only (package payment page for physio-arranged plans, reachable by the unguessable payment-request token). |
| `app/auth/verify/page.tsx` | `page_view`. `login` `{ method: "magic_link", role: "patient" }` on successful magic-link verification — the passwordless sign-in used both standalone and to link guest bookings to an account. |
| `app/auth/verify-email/page.tsx` | `page_view` only. Confirms a password account's email (link from `/api/auth/verify-email`) so carer access can unlock; no custom events. |

## Patient portal

| Page | Events |
|---|---|
| `app/patient/page.tsx` | `page_view`. Signed-out: `sign_up` `{ method: "password" }`, `login` `{ method: "password", role: "admin" \| "patient" }`, `login` `{ method: "google", role: "patient" }`, `magic_link_requested` — all from `components/auth-panel.tsx` (via `components/patient-home.tsx`). Signed-in: renders `HomeDashboard`, which pulls in `exercise_video_play` / `exercises_marked_all_done` below. |
| `app/patient/account/page.tsx` | `page_view` only. |
| `app/patient/appointments/page.tsx` | `page_view` only. |
| `app/patient/appointments/[id]/page.tsx` | `page_view` only. |
| `app/patient/assessment/page.tsx` | `page_view` only. |
| `app/patient/exercises/page.tsx` | `page_view`. `exercise_video_play` `{ exercise_id }` and `exercises_marked_all_done` `{ count }` from `components/assigned-exercises.tsx` (also embeds `components/patient-self-tests.tsx`, not separately tracked). |
| `app/patient/invoices/page.tsx` | `page_view` only. |
| `app/patient/notifications/page.tsx` | `page_view` only. |
| `app/patient/people/page.tsx` | `page_view` only (dependents management). |
| `app/patient/recovery/page.tsx` | `page_view`. `exercise_video_play` / `exercises_marked_all_done` (`components/assigned-exercises.tsx`). `components/download-report-button.tsx` on this page is not separately tracked. |

## Admin

| Page | Events |
|---|---|
| `app/admin/page.tsx` | `page_view`. `appointment_cancel` `{ source: "admin" }` and `appointment_reschedule` `{ source: "admin" }` from `components/admin-bookings-table.tsx` (via `AdminAuthGate` → `AdminDashboard`, the admin landing dashboard). |
| `app/admin/assistant/page.tsx` | `page_view` only (AI assistant workspace). |
| `app/admin/chat-logs/page.tsx` | `page_view` only. |
| `app/admin/chat-logs/[threadId]/page.tsx` | `page_view` only (single chat transcript). |
| `app/admin/growth/[metric]/page.tsx` | `page_view` only (growth metric records). |
| `app/admin/appointments/page.tsx` | `page_view` only. |
| `app/admin/invoices/page.tsx` | `page_view` only. |
| `app/admin/price-checker/page.tsx` | `page_view` only. |
| `app/admin/team-demo/page.tsx` | `page_view` only (team workspace demo, fictional data, admin sign-in). |
| `app/admin/library/page.tsx` | `page_view` only (exercise-library content manager). |
| `app/admin/patients/page.tsx` | `page_view` only. |
| `app/admin/patients/[id]/page.tsx` | `page_view`. `exercise_video_play` / `exercises_marked_all_done` (`components/assigned-exercises.tsx`, via `AdminPatientDetail` → `AdminAssessmentReview`). |
| `app/admin/recovery/page.tsx` | `page_view`. `follow_up_scheduled` `{ for_dependent }` (`components/admin-follow-up.tsx`). `exercise_video_play` / `exercises_marked_all_done` (`components/assigned-exercises.tsx`, via `AdminExerciseAssigner` / `AdminRecoverySummary`). |
| `app/admin/reset-password/page.tsx` | `page_view` only. |
| `app/admin/session/[bookingId]/page.tsx` | `page_view`. `exercise_video_play` / `exercises_marked_all_done` (via `AdminSessionView` → `AdminAssessmentReview`). |
| `app/admin/session/[bookingId]/start/page.tsx` | `page_view`. `exercise_video_play` / `exercises_marked_all_done` (via `StartSessionFlow` → `AdminAssessmentReview`). |
| `app/admin/calendar/page.tsx` | `page_view` only (month calendar of bookings). |
| `app/admin/sessions/page.tsx` | `page_view` only (upcoming-sessions list). |

## Adding a new page

1. Add the `track()` / `trackLibraryEvent()` call(s) at the call site, following
   the existing naming conventions (snake_case event names; a `source` param
   for click-origin tracking; reuse an existing event with a distinguishing
   param value where one already fits, add a new `LibraryEvent` variant in
   `lib/analytics.ts` when the page type is genuinely new).
2. Add a row for the new `page.tsx` to the relevant section table above,
   including `page_view` and every custom event it fires.
3. Run `npm run test:run` — `tests/app/analytics-tracking-registry.test.ts`
   will fail until step 2 is done, which is the point.
