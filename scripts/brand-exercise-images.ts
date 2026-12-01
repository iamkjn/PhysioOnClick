/**
 * scripts/brand-exercise-images.ts
 *
 * Adds the PhysioOnClick brand footer to each generated exercise illustration
 * so the stored asset is unmistakably ours. The AI generators cannot draw our
 * logo legibly (they produce a garbled fake), so the real mark is composited
 * on here, after generation.
 *
 * Pipeline:  generate-exercise-images  ->  brand-exercise-images  ->  upload-exercise-images
 *
 * Usage:
 *   npx tsx --env-file=.env.development scripts/brand-exercise-images.ts --only=ex-12,ex-13
 *   npx tsx --env-file=.env.development scripts/brand-exercise-images.ts --all
 *
 * Reads  exercise-images-src/{id}.png  (raw), writes  exercise-images-src/{id}.branded.png.
 * The upload script prefers the .branded.png when present.
 */

import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { brandImage } from "./exercise-image-footer";
import { exerciseImagePrompts } from "../lib/exercise-image-prompts";

const SRC_DIR = "exercise-images-src";
async function brand(id: string): Promise<void> {
  const raw = `${SRC_DIR}/${id}.png`;
  if (!existsSync(raw)) {
    console.warn(`skip ${id}: no ${raw}`);
    return;
  }

  const out = await brandImage(readFileSync(raw));

  const dst = `${SRC_DIR}/${id}.branded.png`;
  writeFileSync(dst, out);
  console.log(`branded ${dst} (${Math.round(out.length / 1024)} KB)`);
}

function idsFromArgs(argv: string[]): string[] {
  const only = argv.find((a) => a.startsWith("--only="));
  if (only) return only.slice(7).split(",");
  if (argv.includes("--all")) return Object.keys(exerciseImagePrompts);
  console.error("Usage:");
  console.error("  npx tsx --env-file=.env.development scripts/brand-exercise-images.ts --only=ex-12,ex-13");
  console.error("  npx tsx --env-file=.env.development scripts/brand-exercise-images.ts --all");
  process.exit(1);
}

async function main() {
  const ids = idsFromArgs(process.argv.slice(2));
  console.log(`Branding ${ids.length} image(s)...`);
  for (const id of ids) await brand(id);
}

main().catch((err) => {
  console.error("Branding failed:", err);
  process.exit(1);
});
