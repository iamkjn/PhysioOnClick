# One request page for /book and /request-visit

Date: 2027-01-01. Status: awaiting owner review.

## Problem

Patients can reach the same request form through two pages that grew up
separately:

- `/book`: older, in the sitemap, allowed in Google, about 74 links point to it
  (header "Reserve your visit", exercise pages, services). Layout: full 3-step
  request first, quick call-back form beside it, a "what stopped you?" exit
  pop-up.
- `/request-visit`: newer, told not to be listed in Google, about 55 links point
  to it ("Ring me back", contact button). Layout: physio card, quick call-back
  form first, full request behind a tap (phones), contact options below.

Both render the same `VisitRequestForm` and `QuickQueryForm` and send to the same
API. Only the layout, wording and tracking label differ. Two layouts means every
improvement has to be made twice and they drift apart.

## Decision

Show the better (`/request-visit`) page at **both** addresses. **No redirects.**
`/book` keeps its address, its Google title and description, its place in the
sitemap and its header and page links. `/request-visit` keeps working for every
existing link.

## Design

### 1. One shared page
Move the body of `app/request-visit/page.tsx` into one shared component (for
example `components/request-page.tsx`) that takes two props: `source` (the form's
tracking label) and `contactSource` (the contact buttons' tracking label). Both
routes render it.

- `/request-visit` passes `source="request_visit_page"` and
  `contactSource="request_visit_page"` (unchanged from today).
- `/book` passes `source="book_page"` and `contactSource="book_page_top"`
  (unchanged from today), so admin Growth numbers keep meaning the same thing.
- The heading stays honest on both: "Request an appointment. We call you to agree
  a time." The Google title of `/book` stays "Book an Appointment | PhysioOnClick".

### 2. Google settings
- `/book`: metadata (title, description, canonical `/book`, sharing preview)
  unchanged. Stays in the sitemap. Stays allowed in Google.
- `/request-visit`: stays "do not list"; canonical changes from `/request-visit`
  to `/book` so the two are never treated as duplicates. Not added to the sitemap.
- The existing one-hour cache rule for `/book` in `next.config.mjs` is unchanged.

### 3. The contact bar and corner button
- "Ring me back" currently links to `/request-visit`. On `/book` it would link to
  the page the person is already on, so it is hidden on `/book` exactly as it is
  already on `/request-visit`. WhatsApp, Email and Call stay.
- The bar's message on `/book` ("Finding it hard to book? Leave it to us.") is
  unchanged.
- Desktop `/book` keeps its bar; `/request-visit` keeps its phone-only rule.

### 4. What is removed
- `components/booking-request.tsx` (the old `/book` layout), once nothing uses it.
- The `/book`-only layout CSS (`.book-page`, `.book-contact`, `.request-quick-jump`)
  where the shared page no longer uses it. Unused rules that are shared with other
  pages stay.

### 5. What is deliberately not changed
- `/book/success`, `/book/receipt/*`, the checkout and payment routes and their
  cache and privacy rules. They are separate routes and are untouched.
- The "what stopped you?" exit pop-up stays on `/book` exactly as it is. It records
  why people leave (price, not sure you can help, and so on) and that data is
  worth keeping until the owner decides otherwise. Whether to drop it is a
  separate, later decision.
- The `?service=`, `?exercise=` and `?body_part=` parts of some links to `/book`
  are ignored today and stay ignored. The `?about=` topic is still read by both
  forms.
- The header, footer and the ~74 + ~55 existing links.

## Tests
- Update `tests/app/request-visit-page.test.tsx` for the shared component and the
  new canonical.
- New test: `/book` renders the same content (physio card, call-back form first,
  "Start a full request" button) with its own tracking labels and unchanged title.
- Contact bar: no "Ring me back" on `/book`; WhatsApp, Email and Call present.
- Existing `share-images` and `book-exit-prompt` tests keep passing unchanged.

## Rollout and checks
1. Build on a branch from current `origin/master`; run the test suite.
2. Phone-size check of `/book` and `/request-visit` (same layout, each address's
   own labels), plus desktop.
3. Deploy to dev; owner tries it on a phone.
4. Go-ahead, then prod. After prod: both addresses 200, `/book` title and
   description unchanged in the page source, `/request-visit` canonical points to
   `/book`, sitemap still lists `/book` only, a second check two minutes later.
5. Local-SEO check (after build): compare title, description, canonical, sitemap
   and internal links for `/book` before and after; watch Search Console for
   `/book` over the following weeks.

## Risks
- **Tracking comparison:** `/book` visitors now see the quick call-back form first,
  so the mix of "quick" versus "full" requests coming from `/book` will change.
  That is intended, but compare before and after rather than reading it as a fault.
- **Cache:** `/book` is cached for up to an hour at the edge; verify the new page
  appears after release and purge if it does not.
- **Duplicate content:** the canonical to `/book` plus "do not list" on
  `/request-visit` covers it.

## Success criteria
- One layout to maintain, shown at both addresses.
- `/book` address, title, description, sitemap entry and links unchanged.
- No redirects added; every existing link and bookmark still works.
- Receipt and success pages unchanged.
- Admin Growth tracking labels unchanged.
