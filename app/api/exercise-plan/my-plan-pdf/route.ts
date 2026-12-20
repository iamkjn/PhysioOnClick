import { NextResponse } from "next/server";

import { getCondition, getExerciseBySlug, programForCondition } from "@/lib/exercise-library";
import { buildPlanCards } from "@/lib/exercise-plan";
import { buildExercisePlanPdf } from "@/lib/exercise-plan-pdf";
import { downloadObject, getAdminAuth, type DecodedIdToken } from "@/lib/firebase-admin";
import { founder } from "@/lib/site-data";

const MAX_EXERCISES = 30;

/**
 * The illustrated plan PDF for a signed-in visitor of the public exercise
 * library: `POST { slugs }` or `POST { conditionSlug }`. Reading exercises is
 * open; printing them needs an account (guest sessions don't count).
 */
export async function POST(request: Request) {
  const token = (request.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  const auth = getAdminAuth();
  let decoded: DecodedIdToken | null = null;
  if (token && auth) decoded = await auth.verifyIdToken(token).catch(() => null);
  const provider = (decoded?.firebase as { sign_in_provider?: string } | undefined)?.sign_in_provider;
  if (!decoded || provider === "anonymous") {
    return NextResponse.json({ error: "Please sign in" }, { status: 401 });
  }

  const body = (await request.json().catch(() => ({}))) as { slugs?: unknown; conditionSlug?: unknown };

  let ids: string[] = [];
  if (typeof body.conditionSlug === "string") {
    if (getCondition(body.conditionSlug)) {
      ids = programForCondition(body.conditionSlug).flatMap((stage) => stage.exercises.map((e) => e.id));
    }
  } else if (Array.isArray(body.slugs)) {
    ids = body.slugs
      .slice(0, MAX_EXERCISES)
      .map((slug) => (typeof slug === "string" ? getExerciseBySlug(slug)?.id : undefined))
      .filter((id): id is string => Boolean(id));
  }
  if (ids.length === 0) {
    return NextResponse.json({ error: "No exercises found" }, { status: 404 });
  }

  const images: Record<string, Uint8Array | null> = {};
  await Promise.all(
    ids.map(async (id) => {
      images[id] = await downloadObject(`exercise-images/${id}-pdf.png`).catch(() => null);
    }),
  );

  const pdf = await buildExercisePlanPdf({
    patientName: "",
    physioName: founder.name,
    sessionDateISO: null,
    generalPlan: true,
    cards: buildPlanCards(ids.map((exerciseId) => ({ exerciseId })), images),
  });

  return new NextResponse(pdf as BodyInit, {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": 'attachment; filename="exercise-plan.pdf"',
      "Cache-Control": "private, no-store",
    },
  });
}
