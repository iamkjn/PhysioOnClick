import type { Metadata } from "next";
import { UkServiceLinks } from "@/components/uk-service-links";
import Link from "next/link";
import { AccountCta } from "@/components/exercise-library/account-cta";
import { notFound } from "next/navigation";

import {
  allBodyAreaKeys,
  getBodyArea,
  conditionsByBodyArea,
  exercisesByBodyArea,
  programForCondition,
  selfTestsByBodyArea,
  type BodyArea,
} from "@/lib/exercise-library";
import { ConditionCard } from "@/components/exercise-library/condition-card";
import { ExerciseCard } from "@/components/exercise-library/exercise-card";
import { ExerciseSafetyNote } from "@/components/exercise-library/exercise-safety-note";
import { TrackedBookLink } from "@/components/tracked-book-link";
import { TrackView } from "@/components/track-view";
import { shareDefaults } from "@/lib/share-meta";

// One statically-exported page per curated body area. Same reasoning as the
// exercise and condition detail routes: without force-static the Worker re-runs
// the (static) catalogue lookup on every request. Deliberately no
// `dynamicParams = false` - on OpenNext that 404s every path on deploy (known
// repo hazard).
export const dynamic = "force-static";

export function generateStaticParams() {
  return allBodyAreaKeys().map((bodyArea) => ({ bodyArea }));
}

/** The curated area for `params`, or `null` when the key is not known. */
function resolveArea(bodyArea: string): BodyArea | null {
  let decoded: string;
  try {
    decoded = decodeURIComponent(bodyArea);
  } catch {
    return null;
  }
  return getBodyArea(decoded);
}

function countExercises(slug: string): number {
  return programForCondition(slug).reduce(
    (total, stage) => total + stage.exercises.length,
    0,
  );
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ bodyArea: string }>;
}): Promise<Metadata> {
  const { bodyArea } = await params;
  const area = resolveArea(bodyArea);

  if (!area) {
    return {};
  }

  const title = `${area.label} exercises | PhysioOnClick`;
  const description = area.blurb;
  const path = `/exercises/area/${area.key}`;

  return {
    title,
    description,
    // Self-canonical: each area page has its own exercises, conditions and
    // self-checks, and is listed in the sitemap. Canonicalising to /exercises
    // contradicted the sitemap and got every area page dropped from Google as
    // "Alternative page with proper canonical tag".
    alternates: { canonical: path },
    openGraph: {
      ...shareDefaults,
      type: "website",
      title,
      description,
      url: path,
    },
  };
}

export default async function ExerciseAreaPage({
  params,
}: {
  params: Promise<{ bodyArea: string }>;
}) {
  const { bodyArea } = await params;
  const area = resolveArea(bodyArea);

  if (!area) {
    notFound();
  }

  const areaExercises = exercisesByBodyArea(area.key);
  const areaConditions = conditionsByBodyArea(area.key);
  // `selfTestsByBodyArea` matches on `SelfTest.bodyArea`, which uses the
  // condition body-area vocabulary ("Shoulder", "Back & neck", ...), not the
  // curated kebab key - so map through `conditionArea`. Areas without one
  // (e.g. `neuro`, `after-surgery`) simply get no self-checks.
  const areaSelfTests = area.conditionArea
    ? selfTestsByBodyArea(area.conditionArea)
    : [];

  return (
    <div className="site-shell">
      <TrackView event="library_area_view" slug={area.key} />
      <nav aria-label="Breadcrumb">
        <Link href="/">Home</Link>
        <span className="muted" aria-hidden="true">
          {" "}
          /{" "}
        </span>
        <Link href="/exercises">Exercise library</Link>
        <span className="muted" aria-hidden="true">
          {" "}
          /{" "}
        </span>
        <span className="muted" aria-current="page">
          {area.label}
        </span>
      </nav>

      <section className="simple-page-hero">
        <span className="eyebrow">Exercise library</span>
        <h1>{area.label} exercises</h1>
        <p>{area.blurb}</p>
        <p>
          Single-exercise guides and staged recovery programmes, each drafted to
          a shared house style and clinically reviewed by an HCPC-registered
          physiotherapist.
        </p>
        {area.key === "neuro" ? (
          <p data-neuro-local>
            Near Glasgow?{" "}
            <Link className="inline-link" href="/services/neurological-rehabilitation">
              Neurological physiotherapy at home in Glasgow
            </Link>{" "}
            runs 7 days a week, 9am to 9pm, so family can join.
          </p>
        ) : null}
      </section>

      <AccountCta about={`${area.label} exercises`} />

      <section className="exlib-index-section">
        <div className="section-heading">
          <h2>Individual exercises</h2>
        </div>
        {areaExercises.length ? (
          <div className="exlib-ex-grid">
            {areaExercises.map((exercise) => (
              <ExerciseCard key={exercise.slug} exercise={exercise} />
            ))}
          </div>
        ) : (
          <p className="muted">
            We are adding illustrated guides for this area - the staged
            programmes below cover it in the meantime.
          </p>
        )}
      </section>

      {areaConditions.length ? (
        <section className="exlib-index-section">
          <div className="section-heading">
            <h2>Recovery programmes</h2>
            <p>Staged home-exercise programmes for conditions in this area.</p>
          </div>
          <div className="exlib-cond-grid">
            {areaConditions.map((condition) => (
              <ConditionCard
                key={condition.slug}
                condition={condition}
                exerciseCount={countExercises(condition.slug)}
              />
            ))}
          </div>
        </section>
      ) : null}

      {areaSelfTests.length ? (
        <section
          className="exlib-index-section exlib-selfcheck"
          data-self-checks
        >
          <div className="section-heading">
            <h2>Self-checks for this area</h2>
            <p>
              Quick movement tests you can try at home to see what your symptoms
              might point towards. A guide, not a diagnosis.
            </p>
          </div>
          <ul className="exlib-selfcheck__list">
            {areaSelfTests.map((test) => (
              <li key={test.slug}>
                <Link href={`/exercises/tests/${test.slug}`}>{test.name}</Link>
                <span className="exlib-selfcheck__hint">{test.assesses}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className="exlib-index-section exlib-index-section--links">
        <p className="muted">
          <Link href="/exercises">Back to the full exercise library</Link>
        </p>
      </section>

      <section className="exlib-index-section">
        <ExerciseSafetyNote variant="full" />
      </section>

      <section className="simple-cta-band">
        <div className="site-shell simple-cta-inner">
          <span className="eyebrow">Not sure which exercises are right?</span>
          <h2>Get a plan built for you</h2>
          <p>
            Ask for a home visit around Glasgow, or a video assessment with an HCPC-registered physiotherapist and
            get a rehab plan matched to your condition and stage.
          </p>
          <TrackedBookLink
            className="button secondary cta-white"
            href="/book"
            serviceSlug="musculoskeletal-physiotherapy"
            source="exercise-library-area"
          >
            Reserve your time
          </TrackedBookLink>
          <UkServiceLinks />
        </div>
      </section>
    </div>
  );
}
