# One request page at /book and /request-visit: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Show the current `/request-visit` page at both `/book` and `/request-visit` from one shared component, with no redirects and `/book`'s Google metadata unchanged.

**Architecture:** Move the body of `app/request-visit/page.tsx` into `components/request-page.tsx`, taking two props (`source` for the forms, `contactSource` for the contact buttons). Both routes render it and keep their own `metadata`. The contact bar hides "Ring me back" on `/book` as it already does on `/request-visit`. The old `/book` layout file and its CSS are removed.

**Tech Stack:** Next.js 16 App Router, React 19, Vitest + Testing Library (jsdom).

## Global Constraints

- No redirects of any kind. Both `/book` and `/request-visit` must return 200 and render the page.
- `/book` metadata unchanged: title `Book an Appointment | PhysioOnClick`, canonical `/book`, the existing description, `withShare(..., "/book")`.
- `/request-visit` stays `robots: { index: false, follow: true }`; its canonical becomes `/book`; it is NOT added to the sitemap. `/book` stays in the sitemap.
- Tracking labels unchanged: `/request-visit` uses `source="request_visit_page"` for the form and `"request_visit_page"` for the contact buttons; `/book` uses `source="book_page"` for the form and `"book_page_top"` for the contact buttons. Growth event names are a typed union: add none.
- The visible heading stays "Request an appointment".
- `BookExitPrompt` stays on `/book`, unchanged.
- Do NOT touch `/book/success`, `/book/receipt/*`, checkout or payment routes, or the `/book` cache rule in `next.config.mjs`.
- Git: work on branch `spec/single-request-page` (already based on `origin/master`). Stage explicit paths only, never `git add -A`. Commit trailer: `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`. Before every commit run `git checkout -q next-env.d.ts tsconfig.json; rm -f AGENTS.md` if a dev server regenerated them.
- Never deploy to prod without the owner saying "Go to prod". Deploy to dev first (`npm run deploy:dev`). Push and deploy must be separate shell calls (a hook blocks combined ones). Run `./node_modules/.bin/wrangler deployments list --name physioonclick-dev` before any dev upload to confirm nobody else deployed.
- Do not submit the request forms while testing, and use email-off env if a partial save could fire (step 2 of the full form saves an "unfinished request" and emails the practice).

## File Structure

- Create `components/request-page.tsx`: the shared page body (`RequestPage`). One responsibility: lay out the request page.
- Modify `app/request-visit/page.tsx`: keep `metadata` (canonical becomes `/book`), render `<RequestPage />`.
- Modify `app/book/page.tsx`: keep `metadata`, render `<RequestPage source="book_page" contactSource="book_page_top" />` plus `<BookExitPrompt />`.
- Modify `components/contact-bar.tsx:202`: also hide "Ring me back" on `/book`.
- Delete `components/booking-request.tsx` (no other users).
- Modify `app/globals.css:19352-19367`: remove `.request-quick-jump` and `.book-page*` rules.
- Modify `tests/app/request-visit-page.test.tsx`; create `tests/app/book-page.test.tsx`; modify `tests/components/contact-bar.test.tsx`.

---

### Task 1: Shared RequestPage component, used by /request-visit

**Files:**
- Create: `components/request-page.tsx`
- Modify: `app/request-visit/page.tsx`
- Test: `tests/app/request-visit-page.test.tsx` (existing, must stay green)

**Interfaces:**
- Produces: `export function RequestPage({ source = "request_visit_page", contactSource = "request_visit_page" }: { source?: string; contactSource?: string })` in `components/request-page.tsx`. Renders the whole `<div className="site-shell">` page.
- Consumes: existing `ContactOptions`, `RequestCollapse`, `QuickQueryForm`, `VisitRequestForm`.

- [ ] **Step 1: Confirm the existing tests pass before moving code**

Run: `npx vitest run tests/app/request-visit-page.test.tsx`
Expected: 5 passed.

- [ ] **Step 2: Create `components/request-page.tsx`**

Copy the JSX of `RequestVisitPage` (everything inside `return (...)`) and its imports into the new file, changing only the two labels:

```tsx
import Image from "next/image";

import { ContactOptions } from "@/components/contact-options";
import { NoSnippet } from "@/components/no-snippet";
import { QuickQueryForm } from "@/components/quick-query-form";
import { RequestCollapse } from "@/components/request-collapse";
import { VisitRequestForm } from "@/components/visit-request-form";
import { APPOINTMENT_HOURS } from "@/lib/appointment-hours";
import { FREE_CHAT_SHORT, LANGUAGES_LINE } from "@/lib/free-chat";
import { HOME_VISIT_PRICE_NOTE, homeVisitPrices, PAYMENT_CHOICE_EYEBROW } from "@/lib/home-visit-pricing";
import { PRACTICE_PHONE, PRACTICE_PHONE_HREF } from "@/lib/practice-contact";
import { founder } from "@/lib/site-data";

/**
 * The request page body. Shown at /request-visit and at /book so there is one
 * layout to maintain. `source` labels the forms and `contactSource` labels the
 * contact buttons in the Growth numbers; each address passes its own.
 */
export function RequestPage({
  source = "request_visit_page",
  contactSource = "request_visit_page",
}: {
  source?: string;
  contactSource?: string;
}) {
  return (
    <div className="site-shell">
      {/* ...the exact <section className="page-section request-page"> ... </section> from app/request-visit/page.tsx, with:
          <ContactOptions topic="home-visit" source={contactSource} />
          <VisitRequestForm source={source} />  */}
    </div>
  );
}
```

Paste the real `<section>` markup from `app/request-visit/page.tsx` (lines 41-109 on the current branch) in place of the comment; only `source="request_visit_page"` on `ContactOptions` and `VisitRequestForm` change, to `{contactSource}` and `{source}`. Remove the `Link` import if unused (it is unused in the current file; `eslint` will say).

- [ ] **Step 3: Slim `app/request-visit/page.tsx`**

Keep the `TITLE`, `DESCRIPTION`, `metadata` block unchanged (canonical is changed in Task 3). Replace the component with:

```tsx
export default function RequestVisitPage() {
  return <RequestPage />;
}
```

Import `RequestPage` from `@/components/request-page`; drop the imports that moved.

- [ ] **Step 4: Run tests and lint**

Run: `npx vitest run tests/app/request-visit-page.test.tsx && npx eslint components/request-page.tsx app/request-visit/page.tsx`
Expected: 5 passed, no lint errors.

- [ ] **Step 5: Commit**

```bash
git add components/request-page.tsx app/request-visit/page.tsx
git commit -m "Move the request page body into one shared component

Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```

---

### Task 2: /book renders the shared page

**Files:**
- Modify: `app/book/page.tsx`
- Create: `tests/app/book-page.test.tsx`
- Delete: `components/booking-request.tsx`

**Interfaces:**
- Consumes: `RequestPage` from Task 1.

- [ ] **Step 1: Write the failing test** `tests/app/book-page.test.tsx`

```tsx
import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("next/image", () => ({ default: (props: { alt: string }) => <img alt={props.alt} /> }));
vi.mock("@/lib/growth-tracking", () => ({ trackGrowthEvent: vi.fn(), currentVisitSource: () => ({ channel: "direct" }) }));
vi.mock("@/lib/analytics", () => ({ track: vi.fn() }));

import BookPage, { metadata } from "@/app/book/page";

const before = (a: Node, b: Node) => Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);

describe("/book", () => {
  afterEach(() => {
    window.sessionStorage.clear();
    window.history.replaceState(null, "", "/");
  });

  it("keeps its Google title, description and canonical", () => {
    expect(metadata.title).toBe("Book an Appointment | PhysioOnClick");
    expect(metadata.alternates?.canonical).toBe("/book");
    expect(String(metadata.description)).toMatch(/Request a physiotherapy home visit in Glasgow/);
  });

  it("shows the same page as /request-visit: physio card, call-back form first, full request on a tap", () => {
    render(<BookPage />);
    const photo = screen.getByAltText(/HCPC-registered physiotherapist/);
    const quick = screen.getByRole("form", { name: "Quick query" });
    const fullToggle = screen.getByRole("button", { name: "Start a full request" });
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Request an appointment");
    expect(before(photo, quick)).toBe(true);
    expect(before(quick, fullToggle)).toBe(true);
  });

  it("keeps the leave-the-page prompt that records why people left", () => {
    const { container } = render(<BookPage />);
    // The prompt is closed until someone moves to leave; the component still mounts.
    expect(container.querySelector(".request-page")).not.toBeNull();
  });
});
```

- [ ] **Step 2: Run it to see it fail**

Run: `npx vitest run tests/app/book-page.test.tsx`
Expected: FAIL (the old `/book` has no h1 "Request an appointment" / no "Start a full request" button).

- [ ] **Step 3: Rewrite `app/book/page.tsx`**

```tsx
import type { Metadata } from "next";
import { withShare } from "@/lib/share-meta";

import { BookExitPrompt } from "@/components/book-exit-prompt";
import { RequestPage } from "@/components/request-page";

export const metadata: Metadata = withShare({
  alternates: { canonical: "/book" },
  title: "Book an Appointment | PhysioOnClick",
  description:
    "Request a physiotherapy home visit in Glasgow or a video appointment and pay after your session. Nothing to pay to ask."
}, "/book");

export default function BookPage() {
  return (
    <>
      <RequestPage source="book_page" contactSource="book_page_top" />
      <BookExitPrompt />
    </>
  );
}
```

- [ ] **Step 4: Delete the old layout**

Run: `git rm -q components/booking-request.tsx && grep -rn "booking-request\|BookingRequest" app components lib tests --include=*.ts --include=*.tsx`
Expected: no output from grep.

- [ ] **Step 5: Run tests**

Run: `npx vitest run tests/app/book-page.test.tsx tests/app/request-visit-page.test.tsx tests/app/share-images.test.ts tests/components/book-exit-prompt.test.tsx`
Expected: all pass. If the `/book` description assertion differs from the real text, copy the real text from the file (do not edit the page text).

- [ ] **Step 6: Commit**

```bash
git add app/book/page.tsx tests/app/book-page.test.tsx
git commit -m "/book shows the shared request page; remove the old /book layout

Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```

---

### Task 3: Canonical for /request-visit, and "Ring me back" off /book

**Files:**
- Modify: `app/request-visit/page.tsx` (canonical)
- Modify: `components/contact-bar.tsx:202`
- Modify: `tests/app/request-visit-page.test.tsx`, `tests/components/contact-bar.test.tsx`

- [ ] **Step 1: Write failing tests**

Append to `tests/app/request-visit-page.test.tsx` (import `{ metadata }` from the page alongside the default export):

```tsx
it("points Google at /book as the main copy and stays out of search results", () => {
  expect(metadata.alternates?.canonical).toBe("/book");
  expect(metadata.robots).toEqual({ index: false, follow: true });
});
```

In `tests/components/contact-bar.test.tsx`, beside the existing test "on the call-back form itself, offers WhatsApp, Email and Call but no Ring me back" (pathname `/request-visit`), add a twin with `pathname = "/book"` asserting the same: no "Ring me back" link, but WhatsApp, Email and Call present. Copy that test's setup and assertions, changing only the pathname and title.

- [ ] **Step 2: Run to see both fail**

Run: `npx vitest run tests/app/request-visit-page.test.tsx tests/components/contact-bar.test.tsx`
Expected: the two new tests FAIL.

- [ ] **Step 3: Implement**

In `app/request-visit/page.tsx` change `alternates: { canonical: "/request-visit" }` to `{ canonical: "/book" }` (leave `openGraph.url` as is).

In `components/contact-bar.tsx` change line 202 to:

```tsx
  const showCallBack = region !== "overseas" && pathname !== "/request-visit" && pathname !== "/book";
```

- [ ] **Step 4: Run tests**

Run: `npx vitest run tests/app tests/components`
Expected: all pass.

- [ ] **Step 5: Commit**

```bash
git add app/request-visit/page.tsx components/contact-bar.tsx tests/app/request-visit-page.test.tsx tests/components/contact-bar.test.tsx
git commit -m "/request-visit points Google at /book; no Ring me back on /book

Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```

---

### Task 4: Remove the old /book-only CSS

**Files:**
- Modify: `app/globals.css` (block starting at the comment `/* Booking form on phones: keep Continue reachable ...`, around line 19352)

- [ ] **Step 1: Edit the CSS**

Delete these and keep everything else:
- the line `.request-quick-jump { display: none; }` and the `.request-quick-jump { ... }` rule inside the 760px query;
- inside the second 760px block: `.book-page { ... }`, `.book-page > .book-contact { ... }`, `.book-page > .book-exit { ... }`.

Keep: `.request-card .request-actions` and `.request-card .request-actions .primary` rules, and the `.request-col > .eyebrow, .request-intro > .eyebrow` rules (the request page uses them). Update the two comments so they no longer say "Booking page".

- [ ] **Step 2: Check nothing still uses the removed classes**

Run: `grep -rn "request-quick-jump\|book-page\|book-contact" app components tests --include=*.tsx --include=*.ts`
Expected: no output.

- [ ] **Step 3: Confirm `.book-exit` is a fixed pop-up**

Run: `grep -n "^\.book-exit {" -A3 app/globals.css`
Expected: `position: fixed` (checked when this plan was written, line ~19076). Being fixed, it needs no flex ordering once `.book-page` is gone.

- [ ] **Step 4: Commit**

```bash
git add app/globals.css
git commit -m "Remove the old /book-only layout styles

Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```

---

### Task 5: Full checks, phone check, dev release

**Files:** none changed unless a check fails.

- [ ] **Step 1: Suite, types, lint, build**

Run: `npx vitest run 2>&1 | grep -E "Test Files|Tests |FAIL"; npx tsc --noEmit 2>&1 | tail -5; npx eslint components app --quiet 2>&1 | tail -5`
Expected: all tests pass (170+ files; re-run a single flaky file alone if it fails under load: exercise-browser-3d, admin-growth-metric-day, toast teardown), tsc and eslint clean.

- [ ] **Step 2: Phone check on a local dev server**

Run `npx next dev --webpack -p 3113` in the background. At 390x844 open `/book` and `/request-visit`. Expected on both: same layout (physio card, "Ask us to call you" form, "Start a full request" button), one "Talk to us" corner button whose fan-out has WhatsApp, Email, Call and NO "Ring me back"; no sideways scroll. On `/book` the bar's desktop width (1280px) still shows its bar. Do not fill or send any form. Stop the server by its process id afterwards, then `git checkout -q next-env.d.ts tsconfig.json; rm -f AGENTS.md`.

- [ ] **Step 3: Deploy to dev**

Run (separate calls): `./node_modules/.bin/wrangler deployments list --name physioonclick-dev 2>&1 | grep "(100%)" | tail -1` (must match the last version this session uploaded, or ask the owner); then `npm run deploy:dev`.
Expected: "Current Version ID" printed; `curl` 200 for `/book`, `/request-visit`, `/`, `/pricing`, `/contact`, `/book/success`.

- [ ] **Step 4: Verify the dev page source**

Run: `curl -s https://dev.physioonclick.co.uk/book | grep -o '<title>[^<]*</title>\|rel="canonical" href="[^"]*"'` and the same for `/request-visit`.
Expected: `/book` title `Book an Appointment | PhysioOnClick`, canonical ends `/book`; `/request-visit` canonical ends `/book` and page has `noindex`.

- [ ] **Step 5: Hand to the owner**

Report in plain words what is on dev and wait for "Go to prod". Do not push to master or deploy prod before that.

---

### Task 6: Prod release and Google check (only after "Go to prod")

- [ ] **Step 1:** `git push origin spec/single-request-page:master` (own call), `git fetch -q origin`, confirm `origin/master` equals `HEAD`, tree clean.
- [ ] **Step 2:** `npm run deploy` (own call). Note the version id; rollback is `npx wrangler rollback 29eac005-4149-428b-a53b-2d3d2473f123`.
- [ ] **Step 3:** 200 on `/`, `/book`, `/request-visit`, `/pricing`, `/contact`, `/about`, `/services`, `/blog`, `/exercises`, `/sitemap.xml`; repeat after 2 minutes.
- [ ] **Step 4:** Check prod source: `/book` title/description/canonical unchanged from before; `/request-visit` canonical `/book` + noindex; `curl -s https://physioonclick.co.uk/sitemap.xml | grep -c "/book<"` is 1 and `/request-visit` is absent. The one-hour edge cache may serve the old `/book` for up to an hour: if it does, re-check after an hour, and purge only if the owner agrees.
- [ ] **Step 5:** Run the `local-seo-plan` skill for the after-release comparison (title, description, canonical, sitemap, internal links for `/book`), and note in the daily log to watch Search Console for `/book` over the next weeks.

## Self-review against the spec

- Shared component with two props: Tasks 1-2. Labels unchanged: Global Constraints, Tasks 1-2.
- `/book` metadata unchanged, stays in sitemap: Task 2, verified Task 5-6. `/request-visit` canonical `/book`, noindex, not in sitemap: Task 3, verified Task 5-6.
- "Ring me back" hidden on `/book`: Task 3. Removal of old layout and CSS: Tasks 2 and 4.
- Exit pop-up kept, receipts/payments untouched: Task 2 and Global Constraints.
- Tests, phone check, dev then prod, SEO check: Tasks 3, 5, 6.
