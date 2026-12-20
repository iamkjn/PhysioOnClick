import { NoSnippet } from "@/components/no-snippet";
import type { Metadata } from "next";
import { UkServiceLinks } from "@/components/uk-service-links";
import Link from "next/link";
import { notFound } from "next/navigation";

import {
  allConditionSlugs,
  getCondition,
  programForCondition,
  selfTestsForCondition,
} from "@/lib/exercise-library";
import { onlinePhysioPageForHub } from "@/lib/online-physio-pages";
import { pricing } from "@/lib/site-data";
import { breadcrumbs, conditionWebPage } from "@/lib/structured-data";
import { ByLine } from "@/components/exercise-library/by-line";
import { ConditionCard } from "@/components/exercise-library/condition-card";
import { AccountCta } from "@/components/exercise-library/account-cta";
import { DownloadPlanButton } from "@/components/exercise-library/download-plan-button";
import { ExerciseSafetyNote } from "@/components/exercise-library/exercise-safety-note";
import { FaqAccordion } from "@/components/exercise-library/faq-accordion";
import { StagedProgram } from "@/components/exercise-library/staged-program";
import { TrackedBookLink } from "@/components/tracked-book-link";
import { TrackView } from "@/components/track-view";

// One statically-exported page per condition record. Same reasoning as the
// exercise/service/blog detail routes: without force-static the route re-runs
// the (static) catalogue lookup inside the Worker on every request.
// Deliberately no `dynamicParams = false` - on OpenNext that 404s every path
// on deploy (known repo hazard).
export const dynamic = "force-static";

export function generateStaticParams() {
  return allConditionSlugs().map((condition) => ({ condition }));
}

// Same derivation as app/services/[slug]/page.tsx: the online "from" price is
// the cheapest Online pricing item (currently the £30 follow-up).
const ONLINE_FROM_PRICE = Math.min(
  ...pricing.filter((item) => item.mode === "Online").map((item) => item.price),
);

function brandedTitle(seoTitle: string): string {
  return seoTitle.includes("| PhysioOnClick")
    ? seoTitle
    : `${seoTitle} | PhysioOnClick`;
}

function paragraphsOf(text: string): string[] {
  return text
    .split(/\n\n+/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean);
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ condition: string }>;
}): Promise<Metadata> {
  const { condition: slug } = await params;
  const condition = getCondition(slug);

  if (!condition) {
    return {};
  }

  const title = brandedTitle(condition.seoTitle);

  return {
    title,
    description: condition.seoDescription,
    alternates: { canonical: `/exercises/for/${slug}` },
    openGraph: {
      type: "article",
      title,
      description: condition.seoDescription,
      url: `/exercises/for/${slug}`,
      images: [`/condition-og/${slug}`],
    },
    twitter: {
      card: "summary_large_image",
      images: [`/condition-og/${slug}`],
    },
  };
}

export default async function ConditionHubPage({
  params,
}: {
  params: Promise<{ condition: string }>;
}) {
  const { condition: slug } = await params;
  const condition = getCondition(slug);

  if (!condition) {
    notFound();
  }

  const path = `/exercises/for/${slug}`;
  const program = programForCondition(slug);
  const selfChecks = selfTestsForCondition(slug);
  const related = (condition.relatedConditionSlugs ?? [])
    .map((relatedSlug) => getCondition(relatedSlug))
    .filter((item): item is NonNullable<typeof item> => item !== null);
  const priceLabel = `starting from £${ONLINE_FROM_PRICE}`;
  const onlinePhysio = onlinePhysioPageForHub(condition.slug);

  return (
    <div className="site-shell">
      <TrackView event="library_hub_view" slug={condition.slug} />
      {/* Google retired HowTo and FAQPage rich results, so the FAQ rides along
          inside MedicalWebPage as bare Question/Answer nodes and renders as
          plain <details> HTML below. Practitioner node is shared sitewide by
          @id. */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(conditionWebPage(condition, path)),
        }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(
            breadcrumbs([
              { name: "Home", path: "/" },
              { name: "Exercises", path: "/exercises" },
              { name: `${condition.name} exercises`, path },
            ]),
          ),
        }}
      />

      <nav aria-label="Breadcrumb">
        <Link href="/">Home</Link>
        <span className="muted" aria-hidden="true">
          {" "}
          /{" "}
        </span>
        <Link href="/exercises">Exercises</Link>
        <span className="muted" aria-hidden="true">
          {" "}
          /{" "}
        </span>
        <span className="muted" aria-current="page">
          {condition.name} exercises
        </span>
      </nav>

      <div className="exlib-hub">
        {/* Main column first in source order so the heading outline is a strict
            h1 -> h2 -> h3 and, on mobile (single column), the title/intro/
            programme come before the CTA card + PDF form. On desktop the grid
            rules below pin main into column 1 and the rail into a sticky
            column 2 regardless of source order. Pure CSS, no JS. */}
        {/* A plain <div>, not <main>: app/layout.tsx already wraps every page
            in the single <main id="main-content"> landmark. */}
        <div className="exlib-hub__main">
          <ByLine reviewedOn={condition.reviewedOn} />

          <h1 className="exlib-hub__title">{condition.name} exercises</h1>

          <div className="exlib-hub__prose">
            {paragraphsOf(condition.intro).map((paragraph, i) => (
              <p key={i}>{paragraph}</p>
            ))}
          </div>

          <div className="exlib-hub__prose">
            <h2>Who this programme is for</h2>
            {paragraphsOf(condition.whoItHelps).map((paragraph, i) => (
              <p key={i}>{paragraph}</p>
            ))}
          </div>

          {/* Coral/danger tint. Must sit in the DOM before the programme so a
              screen-reader or a skim reader meets the safety net first.
              Urgent signs (each with its own route) get their own box, ahead of the
              non-urgent list, so nothing urgent sits under "first". */}
          {condition.urgentFlags?.length ? (
            <div className="exlib-redflags exlib-redflags--urgent" data-urgent-flags>
              <h2 className="exlib-redflags__title">Get urgent help now if</h2>
              <ul className="exlib-redflags__list">
                {condition.urgentFlags.map((flag, i) => (
                  <li key={i}>{flag}</li>
                ))}
              </ul>
            </div>
          ) : null}
          <div className="exlib-redflags" data-red-flags>
            <h2 className="exlib-redflags__title">
              Get checked by a clinician first if
            </h2>
            <ul className="exlib-redflags__list">
              {condition.redFlags.map((flag, i) => (
                <li key={i}>{flag}</li>
              ))}
            </ul>
          </div>

          {/* Informational triage, above the programme: someone unsure of the
              diagnosis meets a self-check before committing to the exercises.
              Rendered only when a test actually maps to this hub. */}
          {selfChecks.length ? (
            <section className="exlib-hub__section exlib-selfcheck" data-self-checks>
              <h2>Not sure it&apos;s this? Try a self-check</h2>
              <p className="exlib-selfcheck__lead">
                Quick movement tests you can try at home to see what your
                symptoms might point towards. A guide, not a diagnosis.
              </p>
              <ul className="exlib-selfcheck__list">
                {selfChecks.map((test) => (
                  <li key={test.slug}>
                    <Link href={`/exercises/tests/${test.slug}`}>{test.name}</Link>
                    <span className="exlib-selfcheck__hint">{test.assesses}</span>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          <section className="exlib-hub__section">
            <h2>The staged programme</h2>
            <StagedProgram program={program} />
          </section>

          <ExerciseSafetyNote variant="compact" />

          <div className="exlib-guidance">
            <div className="exlib-guidance__card">
              <h2 className="exlib-guidance__heading">How long recovery takes</h2>
              <p>{condition.recoveryTimeline}</p>
            </div>
            <div className="exlib-guidance__card">
              <h2 className="exlib-guidance__heading">Knowing when to progress</h2>
              <p>{condition.progressGuidance}</p>
            </div>
          </div>

          <section className="exlib-hub__section">
            <h2>Common questions</h2>
            <FaqAccordion faqs={condition.faqs} />
          </section>

          {related.length || condition.serviceSlug ? (
            <section className="exlib-hub__section">
              <h2>Related</h2>
              {related.length ? (
                <div className="exlib-ex-grid">
                  {related.map((item) => (
                    <ConditionCard
                      key={item.slug}
                      condition={item}
                      exerciseCount={programForCondition(item.slug).reduce(
                        (total, stage) => total + stage.exercises.length,
                        0,
                      )}
                    />
                  ))}
                </div>
              ) : null}
              {condition.serviceSlug ? (
                <p className="exlib-hub__service-link">
                  <Link href={`/services/${condition.serviceSlug}`} prefetch>
                    See the physiotherapy service for this condition
                  </Link>
                </p>
              ) : null}
            </section>
          ) : null}
        </div>

        {/* Rail second in source order: it sits after the programme on mobile
            and is pinned into the sticky right column on desktop. */}
        <aside className="exlib-hub__rail">
          <div className="exlib-cta-card">
            <h2 className="exlib-cta-card__title">
              This programme is generic - you&apos;re not
            </h2>
            <p className="exlib-cta-card__body">
              Ask for a home visit around Glasgow, or a video assessment with an HCPC-registered physiotherapist
              and get a plan personalized to your shoulder, knee or back, your
              stage of recovery, and your goals - wherever you are in the UK.
            </p>
            <TrackedBookLink
              className="button primary"
              href="/book"
              serviceSlug={condition.serviceSlug ?? "musculoskeletal-physiotherapy"}
              source="condition-hub"
              event="library_cta_click"
              params={{ slug: condition.slug }}
            >
              Get a plan personalized to you
            </TrackedBookLink>
            <p className="exlib-cta-card__price">
              Video physiotherapy <NoSnippet>{priceLabel}</NoSnippet> a session. Home visits around Glasgow too.
            </p>
            {onlinePhysio ? (
              <p className="exlib-cta-card__body">
                Want a physio to guide you?{" "}
                <Link href={`/online-physiotherapy-for/${onlinePhysio.slug}`}>
                  {onlinePhysio.h1}
                </Link>
              </p>
            ) : null}
            <DownloadPlanButton conditionSlug={condition.slug} label="Download this plan to print" />
            <AccountCta about={`${condition.name} (exercises)`} />
          </div>
        </aside>
      </div>

      <section className="simple-cta-band">
        <div className="site-shell simple-cta-inner">
          <span className="eyebrow">This programme is generic - you&apos;re not</span>
          <h2>Get a plan personalized to you</h2>
          <p>
            Ask for a home visit around Glasgow, or a video assessment with an HCPC-registered physiotherapist and
            get a rehab plan matched to your condition and stage - not a generic
            starting point.
          </p>
          <TrackedBookLink
            className="button secondary cta-white"
            href="/book"
            serviceSlug="cta_band"
            source="condition-hub-cta-band"
          >
            Get my personalized plan
          </TrackedBookLink>
          <UkServiceLinks />
        </div>
      </section>
    </div>
  );
}
