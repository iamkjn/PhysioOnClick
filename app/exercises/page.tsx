import type { Metadata } from "next";
import Link from "next/link";

import {
  BODY_AREAS,
  allConditionSlugs,
  allExerciseSlugs,
  allSelfTestSlugs,
  conditionsForExercise,
  exercisesByBodyArea,
  getCondition,
  getExerciseBySlug,
  getSelfTest,
  programForCondition,
} from "@/lib/exercise-library";
import { canShow3D, startView, visibleAnatomy } from "@/lib/exercise-anatomy";
import { breadcrumbs } from "@/lib/structured-data";
import { BodyMap } from "@/components/exercise-library/body-map";
import { ConditionCard } from "@/components/exercise-library/condition-card";
import {
  ExerciseBrowser,
  type BrowserAnatomy,
} from "@/components/exercise-library/exercise-browser";
import { ExerciseCard } from "@/components/exercise-library/exercise-card";
import { ExerciseSafetyNote } from "@/components/exercise-library/exercise-safety-note";
import { QuickChatCard } from "@/components/exercise-library/quick-chat-card";
import { SavedPlanList } from "@/components/exercise-library/saved-plan-list";
import { TrackedBookLink } from "@/components/tracked-book-link";
import { TrackView } from "@/components/track-view";
import { shareDefaults } from "@/lib/share-meta";

// The library index is one static page: it reads only the static catalogue, so
// without force-static the Worker would re-run every lookup per request.
// Deliberately no `dynamicParams = false` - on OpenNext that 404s every path on
// deploy (known repo hazard). No generateStaticParams: this route has no params.
export const dynamic = "force-static";

const DESCRIPTION =
  "Staged home-exercise programmes and single-exercise guides, drafted and clinically reviewed by an HCPC-registered physiotherapist. Browse by condition or body area.";

export function generateMetadata(): Metadata {
  const title = "Exercise library | PhysioOnClick";
  return {
    title,
    description: DESCRIPTION,
    alternates: { canonical: "/exercises" },
    openGraph: {
      ...shareDefaults,
      type: "website",
      title,
      description: DESCRIPTION,
      url: "/exercises",
    },
  };
}

// Well-known exercises with broad appeal, each verified against lib/exercises.ts.
// A missing slug is dropped rather than rendering a broken card.
const FEATURED_SLUGS = [
  "mckenzie-press-up",
  "bird-dog",
  "dead-bug",
  "hip-bridge",
  "chin-tuck",
];

function countExercises(slug: string): number {
  return programForCondition(slug).reduce(
    (total, stage) => total + stage.exercises.length,
    0,
  );
}

export default function ExerciseLibraryIndexPage() {
  const conditionHubs = allConditionSlugs()
    .map((slug) => getCondition(slug))
    .filter((condition): condition is NonNullable<typeof condition> =>
      condition !== null,
    );
  const featured = FEATURED_SLUGS.map((slug) => getExerciseBySlug(slug)).filter(
    (exercise): exercise is NonNullable<typeof exercise> => exercise !== null,
  );
  const browserExercises = allExerciseSlugs()
    .map((slug) => getExerciseBySlug(slug))
    .filter((exercise): exercise is NonNullable<typeof exercise> => exercise !== null);
  // Condition-hub slugs only, not ranked related-exercise lists: ranking
  // "related" exercises for all 174 up front was an O(n^2) scan over the
  // full catalogue on every request, which is what tipped this page into
  // Cloudflare's Worker CPU-time limit in production. ExerciseBrowser ranks
  // related exercises client-side, once, for whichever one is selected.
  const conditionSlugsBySlug = Object.fromEntries(
    browserExercises.map((exercise) => [
      exercise.slug,
      conditionsForExercise(exercise.slug).map((condition) => condition.slug),
    ]),
  );
  // The 3D muscle view for the browser preview, decided here on the server
  // exactly as the exercise page decides it (visibleAnatomy keeps the
  // drafts gating identical), so the anatomy entries stay out of the client
  // bundle: the browser only gets slug -> muscles + start view.
  const anatomyBySlug: Record<string, BrowserAnatomy> = {};
  for (const exercise of browserExercises) {
    const anatomy = visibleAnatomy(exercise.slug);
    if (anatomy && canShow3D(anatomy)) {
      anatomyBySlug[exercise.slug] = {
        main: anatomy.main,
        helpers: anatomy.helpers,
        view: startView(anatomy),
      };
    }
  }
  // Plain-link index of every exercise, grouped by body area: gives each
  // exercise page a crawl path from this frequently-crawled hub.
  const exercisesByArea = BODY_AREAS.map((area) => ({
    area,
    items: exercisesByBodyArea(area.key),
  })).filter(({ items }) => items.length > 0);
  const selfTests = allSelfTestSlugs()
    .map((slug) => getSelfTest(slug))
    .filter((test): test is NonNullable<typeof test> => test !== null);

  return (
    <div className="site-shell">
      <QuickChatCard />
      <TrackView event="library_hub_view" slug="exercises" />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(
            breadcrumbs([
              { name: "Home", path: "/" },
              { name: "Exercise library", path: "/exercises" },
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
        <span className="muted" aria-current="page">
          Exercise library
        </span>
      </nav>

      <section className="simple-page-hero">
        <span className="eyebrow">Exercise library</span>
        <h1>Exercise library</h1>
        <p>
          Clear, step-by-step physiotherapy exercises and staged recovery
          programmes for common aches, injuries and operations.
        </p>
        <p>
          Every exercise here is drafted to a shared house style and then
          clinically reviewed by an HCPC-registered physiotherapist before we
          publish it. It is a starting point, not a diagnosis. Always worth
          getting assessed if you&apos;re not sure what is going on or what is
          safe for you.{" "}
          <TrackedBookLink
            href="/book"
            serviceSlug="musculoskeletal-physiotherapy"
            source="exercise-library-hero"
          >
            Get a plan personalized to you
          </TrackedBookLink>
          .
        </p>
      </section>

      <section className="exlib-index-section">
        <ExerciseBrowser
          exercises={browserExercises}
          conditionSlugsBySlug={conditionSlugsBySlug}
          anatomyBySlug={anatomyBySlug}
        />
      </section>

      <BodyMap />

      <section className="exlib-index-section" id="my-plan">
        <h2>Your saved exercises</h2>
        <p className="muted">
          Exercises you save while browsing show up here. This list lives in
          this browser - sign in and book to turn it into a plan your
          physiotherapist can see.
        </p>
        <SavedPlanList
          items={browserExercises.map((exercise) => ({
            slug: exercise.slug,
            title: exercise.title,
            bodyPart: exercise.bodyPart,
            stage: exercise.stage,
          }))}
        />
      </section>

      <section className="exlib-index-section">
        <div className="section-heading">
          <h2>Browse by condition</h2>
          <p>
            Staged programmes that take you from the early, sore phase through to
            getting back to full activity.
          </p>
        </div>
        <div className="exlib-cond-grid">
          {conditionHubs.map((condition) => (
            <ConditionCard
              key={condition.slug}
              condition={condition}
              exerciseCount={countExercises(condition.slug)}
            />
          ))}
        </div>
      </section>

      {selfTests.length ? (
        <section className="exlib-index-section">
          <div className="section-heading">
            <h2>Self-check tests</h2>
            <p>
              Quick movement tests you can try at home to see what your symptoms
              might point towards - a guide, not a diagnosis.
            </p>
          </div>
          <ul className="exlib-chip-row">
            {selfTests.map((test) => (
              <li key={test.slug}>
                <Link
                  className="exlib-chip"
                  href={`/exercises/tests/${test.slug}`}
                >
                  {test.name}
                </Link>
              </li>
            ))}
          </ul>
          <p className="exlib-selfcheck__index-link">
            <Link href="/exercises/tests">See all self-check tests</Link>
          </p>
        </section>
      ) : null}

      <section className="exlib-index-section">
        <div className="section-heading">
          <h2>Featured exercises</h2>
          <p>A handful of the exercises physiotherapists prescribe most often.</p>
        </div>
        <div className="exlib-ex-grid">
          {featured.map((exercise) => (
            <ExerciseCard key={exercise.slug} exercise={exercise} />
          ))}
        </div>
      </section>

      <section className="exlib-index-section" aria-labelledby="all-exercises-heading">
        <div className="section-heading">
          <h2 id="all-exercises-heading">All exercises by body area</h2>
          <p>Every exercise in the library, grouped by where in the body it works.</p>
        </div>
        {exercisesByArea.map(({ area, items }) => (
          <div key={area.key} className="exlib-area-index">
            {/* Plain heading, not a link: the body map above is the one
                place each area page is linked from this index. */}
            <h3>{area.label}</h3>
            <ul className="exlib-link-list">
              {items.map((exercise) => (
                <li key={exercise.slug}>
                  <Link href={`/exercises/${exercise.slug}`}>{exercise.title}</Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </section>

      <section className="exlib-index-section exlib-index-section--links">
        <p className="muted">
          Want to know how this library is put together and reviewed? Read{" "}
          <Link href="/exercises/how-we-make-this">how we make this library</Link>.
        </p>
      </section>

      <section className="exlib-index-section">
        <ExerciseSafetyNote variant="full" />
      </section>

      <section className="simple-cta-band">
        <div className="site-shell simple-cta-inner">
          <span className="eyebrow">This library is generic - you&apos;re not</span>
          <h2>Get a plan personalized to you</h2>
          <p>
            Ask for a home visit around Glasgow, or a video assessment with an HCPC-registered physiotherapist and
            get a rehab plan matched to your condition and stage - not a generic
            starting point - wherever you are in the UK.
          </p>
          <TrackedBookLink
            className="button secondary cta-white"
            href="/book"
            serviceSlug="musculoskeletal-physiotherapy"
            source="exercise-library-index"
          >
            Get my personalized plan
          </TrackedBookLink>
        </div>
      </section>
    </div>
  );
}
