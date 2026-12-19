import { afterEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";

// The after-steps prompt depends on the visitor's region (from the browser's
// time zone). Pin it so the test machine's own time zone doesn't decide.
const regionState = vi.hoisted(() => ({ region: "unknown" as "uk" | "overseas" | "unknown" }));
vi.mock("@/lib/visitor-region", () => ({ browserRegion: () => regionState.region }));

// Next.js <Link> renders as a plain <a> in tests - no mock needed.
import ExercisePage, {
  generateMetadata,
  generateStaticParams,
} from "@/app/exercises/[slug]/page";
import {
  allExerciseSlugs,
  conditionsForExercise,
  getExerciseBySlug,
  programmesForExercise,
  relatedExercises,
} from "@/lib/exercise-library";
import { formatDosage, resolveDosage } from "@/lib/exercises";

// clam-shell is a real catalogue slug with setup / steps / cues / mistakes and
// a caution as its final `mistakes` entry, so it exercises the safety callout.
const SLUG = "clam-shell";
const exercise = getExerciseBySlug(SLUG)!;

async function renderPage(slug: string) {
  const ui = await ExercisePage({ params: Promise.resolve({ slug }) });
  return render(ui);
}

describe("app/exercises/[slug] generateStaticParams", () => {
  it("emits one { slug } object per catalogue exercise", () => {
    const params = generateStaticParams();
    expect(params).toHaveLength(allExerciseSlugs().length);
    expect(params).toEqual(allExerciseSlugs().map((slug) => ({ slug })));
  });
});

describe("app/exercises/[slug] page", () => {
  it("renders the exercise title as the h1", async () => {
    await renderPage(SLUG);
    expect(
      screen.getByRole("heading", { level: 1, name: /Clam Shell/i }),
    ).toBeInTheDocument();
  });

  it("opens with a quick-answer box: description, dose and what it's used for", async () => {
    const { container } = await renderPage(SLUG);
    const box = container.querySelector(".exlib-quick-answer")!;
    expect(box).not.toBeNull();
    expect(box).toHaveTextContent(exercise.description);
    expect(box).toHaveTextContent(formatDosage(resolveDosage(exercise)));
    expect(box).toHaveTextContent(/Often used for/);
    // sits directly after the H1 block, before the long-form content
    const h1 = container.querySelector("h1")!;
    expect(h1.compareDocumentPosition(box) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("prompts a booking straight after the steps, priced from site data", async () => {
    const { initialAssessmentPrice } = await import("@/lib/site-data");
    const { container } = await renderPage(SLUG);
    const prompt = container.querySelector(".exlib-next-step")!;
    expect(prompt).not.toBeNull();
    const link = prompt.querySelector("a")!;
    expect(link).toHaveTextContent(`Reserve your £${initialAssessmentPrice} assessment`);
    expect(link.getAttribute("href")).toContain("service=initial-assessment");
    const steps = container.querySelector("[data-steps]")!;
    expect(steps.compareDocumentPosition(prompt) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  describe("region-aware prompt after the steps", () => {
    afterEach(() => {
      regionState.region = "unknown";
    });

    it("offers UK readers a video assessment and a home-visit call back, with prices", async () => {
      regionState.region = "uk";
      const { initialAssessmentPrice } = await import("@/lib/site-data");
      const { homeVisitPrices } = await import("@/lib/home-visit-pricing");
      const { container } = await renderPage(SLUG);
      const offer = container.querySelector('[data-region-offer="uk"]')!;
      expect(offer).toHaveTextContent("In the UK?");
      expect(offer).toHaveTextContent(`£${initialAssessmentPrice}`);
      expect(offer).toHaveTextContent(homeVisitPrices.initial);
      expect(screen.getByRole("link", { name: "Reserve a video assessment" }).getAttribute("href")).toContain(
        "service=initial-assessment",
      );
      expect(screen.getByRole("link", { name: "Ring me back" }).getAttribute("href")).toMatch(
        /^\/request-visit\?about=/,
      );
    });

    it("gives overseas readers honest advice instead of booking buttons", async () => {
      regionState.region = "overseas";
      const { container } = await renderPage(SLUG);
      const note = container.querySelector('[data-region-offer="overseas"]')!;
      expect(note).toHaveTextContent(/physiotherapist near you/i);
      expect(note.querySelector('a[href^="/book"]')).toBeNull();
      expect(screen.queryByRole("link", { name: "Get my personalised plan" })).toBeNull();
    });

    it("keeps the neuro Glasgow link in every version", async () => {
      const { allExerciseSlugs: slugs, getExerciseBySlug: get } = await import("@/lib/exercise-library");
      const neuroSlug = slugs().find((s) => get(s)?.clinicalArea === "neuro")!;
      for (const region of ["unknown", "uk", "overseas"] as const) {
        regionState.region = region;
        const { container, unmount } = await renderPage(neuroSlug);
        expect(container.querySelector("[data-neuro-local]")).not.toBeNull();
        unmount();
      }
    });
  });

  it("renders the setup text, an <ol> of every step, and every cue", async () => {
    const { container } = await renderPage(SLUG);

    expect(container).toHaveTextContent(exercise.setup!);

    // The anatomy section's recovery-stages strip is the page's other <ol>.
    const orderedLists = container.querySelectorAll("ol:not(.exlib-anatomy__stages)");
    expect(orderedLists).toHaveLength(1);
    for (const step of exercise.steps!) {
      expect(orderedLists[0]).toHaveTextContent(step);
    }

    for (const cue of exercise.cues!) {
      expect(container).toHaveTextContent(cue);
    }
  });

  it("shows the ordinary mistakes but lifts the safety line into a [data-safety] callout", async () => {
    const { container } = await renderPage(SLUG);

    const mistakes = exercise.mistakes!;
    const safetyLine = mistakes[mistakes.length - 1];
    const ordinary = mistakes.slice(0, -1);

    const callout = container.querySelector("[data-safety]");
    expect(callout).not.toBeNull();
    expect(callout).toHaveTextContent(safetyLine);

    const mistakeList = container.querySelector("[data-mistakes]");
    expect(mistakeList).not.toBeNull();
    for (const mistake of ordinary) {
      expect(mistakeList).toHaveTextContent(mistake);
    }
    // the safety caution is pulled out, not repeated in the ordinary list
    expect(mistakeList).not.toHaveTextContent(safetyLine);
  });

  it("links to every condition hub the exercise belongs to", async () => {
    const { container } = await renderPage(SLUG);

    const hubs = conditionsForExercise(SLUG);
    expect(hubs.length).toBeGreaterThan(0);
    for (const hub of hubs) {
      expect(
        container.querySelector(`a[href="/exercises/for/${hub.slug}"]`),
        `missing condition-hub link for ${hub.slug}`,
      ).not.toBeNull();
    }
  });

  it("renders the dose string, a TrackedBookLink and an AddToPlanButton", async () => {
    const { container } = await renderPage(SLUG);

    expect(container).toHaveTextContent(formatDosage(resolveDosage(exercise)));
    expect(container.querySelector('a[href^="/book"]')).not.toBeNull();
    expect(
      screen.getByRole("button", { name: /add to my plan/i }),
    ).toBeInTheDocument();
  });

  it("renders a related-exercise card per relatedExercises(slug, 4) result", async () => {
    const { container } = await renderPage(SLUG);

    const related = relatedExercises(SLUG, 4);
    expect(related.length).toBeGreaterThan(0);
    for (const rel of related) {
      expect(
        container.querySelector(`a[href="/exercises/${rel.slug}"]`),
        `missing related-exercise card for ${rel.slug}`,
      ).not.toBeNull();
    }
  });

  it("renders the shared [data-safety-note] block in its compact variant", async () => {
    const { container } = await renderPage(SLUG);
    const note = container.querySelector("[data-safety-note]");
    expect(note).not.toBeNull();
    expect(note?.getAttribute("data-variant")).toBe("compact");
    expect(note?.textContent).toContain("Using these exercises safely");
  });

  it("has no video slot in Phase 1 (exerciseVideoObject is always null)", async () => {
    const { container } = await renderPage(SLUG);
    expect(container.querySelector("[data-exercise-video]")).toBeNull();
  });

  it("emits MedicalWebPage + BreadcrumbList JSON-LD", async () => {
    const { container } = await renderPage(SLUG);

    const blocks = [
      ...container.querySelectorAll('script[type="application/ld+json"]'),
    ].map((node) => JSON.parse(node.textContent || "{}"));

    expect(blocks.some((json) => json["@type"] === "MedicalWebPage")).toBe(true);
    expect(blocks.some((json) => json["@type"] === "BreadcrumbList")).toBe(true);
  });

  it("renders the [data-helps-with] chips for an exercise that has helpsWith goals", async () => {
    // one of the competitive-pass records - it carries plain-language helpsWith
    const withGoals = "hip-hitch";
    const ex = getExerciseBySlug(withGoals)!;
    expect(ex.helpsWith?.length).toBeGreaterThan(0);

    const { container } = await renderPage(withGoals);
    const block = container.querySelector("[data-helps-with]");
    expect(block).not.toBeNull();
    expect(block).toHaveTextContent(ex.helpsWith![0]);
  });

  it("omits the [data-helps-with] block for an exercise with no helpsWith", async () => {
    // clam-shell has no helpsWith - the slot should be empty, not a duplicate
    // of the condition pill links below it.
    expect(exercise.helpsWith?.length ?? 0).toBe(0);
    const { container } = await renderPage(SLUG);
    expect(container.querySelector("[data-helps-with]")).toBeNull();
  });

  it("shows a [data-equipment] line with the exercise's kit", async () => {
    const { container } = await renderPage(SLUG);

    const line = container.querySelector("[data-equipment]");
    expect(line).not.toBeNull();
    // clam-shell carries equipment ["Exercise mat"]
    expect(exercise.equipment?.length).toBeGreaterThan(0);
    expect(line).toHaveTextContent("Exercise mat");
  });

  it("lists every programmesForExercise() hub in a [data-programmes] section", async () => {
    const { container } = await renderPage(SLUG);

    const programmes = programmesForExercise(SLUG);
    expect(programmes.length).toBeGreaterThan(0);

    const section = container.querySelector("[data-programmes]");
    expect(section).not.toBeNull();
    for (const { condition } of programmes) {
      expect(
        section!.querySelector(`a[href="/exercises/for/${condition.slug}"]`),
        `missing programme link for ${condition.slug}`,
      ).not.toBeNull();
    }
  });

  it("omits the [data-programmes] section for an exercise in no programme", async () => {
    // smile-mouth-raise appears in no condition programme.
    expect(programmesForExercise("smile-mouth-raise")).toEqual([]);
    const { container } = await renderPage("smile-mouth-raise");
    expect(container.querySelector("[data-programmes]")).toBeNull();
  });

  it("calls notFound() for an unknown slug", async () => {
    await expect(
      ExercisePage({ params: Promise.resolve({ slug: "nope" }) }),
    ).rejects.toThrow(/NEXT_HTTP_ERROR_FALLBACK;404/);
  });
});

describe("app/exercises/[slug] condition care links", () => {
  it("links each exercise on to the condition landing pages its hubs map to", async () => {
    const { conditionsForExercise, allExerciseSlugs } = await import("@/lib/exercise-library");
    const { onlinePhysioPageForHub } = await import("@/lib/online-physio-pages");
    const slug = allExerciseSlugs().find((s) =>
      conditionsForExercise(s).some((h) => onlinePhysioPageForHub(h.slug)),
    )!;
    const page = conditionsForExercise(slug).map((h) => onlinePhysioPageForHub(h.slug)).find(Boolean)!;
    const { container } = await renderPage(slug);
    expect(container.querySelector(`a[href="/online-physiotherapy-for/${page.slug}"]`)).not.toBeNull();
    expect(container.querySelector('a[href="/physiotherapy-home-visits-glasgow"]')).not.toBeNull();
  });

  it("falls back to the body-part landing page when no hub maps to one", async () => {
    const { container } = await renderPage("spanish-squat");
    expect(container.querySelector('a[href="/online-physiotherapy-for/knee-pain"]')).not.toBeNull();
  });
});

describe("app/exercises/[slug] generateMetadata", () => {
  it("builds a branded title, a relative canonical and a per-exercise OG image (real illustration when uploaded)", async () => {
    const meta = await generateMetadata({
      params: Promise.resolve({ slug: SLUG }),
    });

    expect(typeof meta.title).toBe("string");
    expect((meta.title as string).endsWith("| PhysioOnClick")).toBe(true);
    expect(meta.alternates?.canonical).toBe(`/exercises/${SLUG}`);
    const { getExerciseBySlug } = await import("@/lib/exercise-library");
    const { hasUploadedImage } = await import("@/lib/exercise-image-prompts");
    const ex = getExerciseBySlug(SLUG)!;
    expect(JSON.stringify(meta.openGraph?.images)).toContain(
      hasUploadedImage(ex.id) ? `/exercise-images/${ex.id}?size=full` : `/exercise-og/${SLUG}`,
    );
  });

  it("keeps every exercise snippet within search length limits", async () => {
    const { allExerciseSlugs } = await import("@/lib/exercise-library");
    for (const slug of allExerciseSlugs()) {
      const meta = await generateMetadata({ params: Promise.resolve({ slug }) });
      const d = String(meta.description);
      expect(d.length, slug).toBeLessThanOrEqual(160);
      expect(d.length, slug).toBeGreaterThanOrEqual(70);
      expect(d, slug).not.toMatch(/ ·|undefined/);
    }
  });

  it("returns an empty object for an unknown slug", async () => {
    const meta = await generateMetadata({
      params: Promise.resolve({ slug: "nope" }),
    });
    expect(meta).toEqual({});
  });
});
