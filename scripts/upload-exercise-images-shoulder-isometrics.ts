// Upload the shoulder and elbow isometric photos (ex-204..ex-209, plus a
// clearer replacement for ex-192 Hook Grip Pull) made on 2 December 2026.
// Each source is a two-panel image (start | hold); the right-hand hold panel is
// used, padded to a square. Same variants as upload-exercise-images-168-170.ts.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

import sharp from "sharp";

const FILES: Record<string, string> = {
  "ex-192": "hook-grip.png",
  "ex-204": "flexion.png",
  "ex-205": "abduction.png",
  "ex-206": "scapular-squeeze.png",
  "ex-207": "elbow-bend.png",
  "ex-208": "elbow-straighten.png",
  "ex-209": "abduction-seated.png",
};

const CACHE_CONTROL = "public,max-age=86400,stale-while-revalidate=604800";

function arg(name: string): string | undefined {
  const hit = process.argv.find((a) => a.startsWith(`--${name}=`));
  return hit?.slice(name.length + 3);
}

async function variants(file: string) {
  const input = readFileSync(file);
  const { width, height } = await sharp(input).metadata();
  if (!width || !height) throw new Error(`${file}: unreadable image`);
  // Right-hand "hold" panel, padded to a square in the panel's own background.
  const left = Math.round(width * 0.51);
  const panel = await sharp(input)
    .extract({ left, top: 6, width: width - left - 6, height: height - 12 })
    .toBuffer();
  const meta = await sharp(panel).metadata();
  const side = Math.max(meta.width ?? 0, meta.height ?? 0);
  const px = await sharp(panel).extract({ left: 2, top: 2, width: 1, height: 1 }).raw().toBuffer();
  const background = { r: px[0], g: px[1], b: px[2] };
  const square = await sharp(panel)
    .extend({
      top: Math.floor((side - (meta.height ?? side)) / 2),
      bottom: Math.ceil((side - (meta.height ?? side)) / 2),
      left: Math.floor((side - (meta.width ?? side)) / 2),
      right: Math.ceil((side - (meta.width ?? side)) / 2),
      background,
    })
    .toBuffer();
  const src = sharp(square);
  const fit = { fit: "inside" as const, withoutEnlargement: true };
  return {
    png: await src.clone().resize(960, 960, fit).png({ compressionLevel: 9 }).toBuffer(),
    webp320: await src.clone().resize(320, 320, fit).webp({ quality: 82 }).toBuffer(),
    webp960: await src.clone().resize(960, 960, fit).webp({ quality: 85 }).toBuffer(),
    pdf: await src.clone().resize(216, 216, fit).png({ compressionLevel: 9 }).toBuffer(),
  };
}

async function main() {
  const srcDir = arg("src");
  if (!srcDir) throw new Error("pass --src=<directory holding the supplied PNGs>");
  const dryRun = process.argv.includes("--dry-run");
  const outDir = arg("out");

  let bucket: { file(name: string): { save(data: Buffer, opts: object): Promise<void> } } | null = null;
  if (!dryRun) {
    const { cert, getApps, initializeApp } = await import("firebase-admin/app");
    const { getStorage } = await import("firebase-admin/storage");
    const raw = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
    const storageBucket = process.env.FIREBASE_ADMIN_STORAGE_BUCKET;
    if (!raw) throw new Error("FIREBASE_SERVICE_ACCOUNT_JSON is not set");
    if (!storageBucket) throw new Error("FIREBASE_ADMIN_STORAGE_BUCKET is not set");
    if (!getApps().length) initializeApp({ credential: cert(JSON.parse(raw)), storageBucket });
    bucket = getStorage().bucket();
    console.log(`Uploading to ${storageBucket}`);
  }

  for (const [id, name] of Object.entries(FILES)) {
    const v = await variants(path.join(srcDir, name));
    const objects: [string, Buffer, string][] = [
      [`${id}.png`, v.png, "image/png"],
      [`${id}-320.webp`, v.webp320, "image/webp"],
      [`${id}-960.webp`, v.webp960, "image/webp"],
      [`${id}-pdf.png`, v.pdf, "image/png"],
    ];
    for (const [object, data, contentType] of objects) {
      if (bucket) {
        await bucket.file(`exercise-images/${object}`).save(data, {
          contentType,
          resumable: false,
          metadata: { cacheControl: CACHE_CONTROL },
        });
      } else if (outDir) {
        mkdirSync(outDir, { recursive: true });
        writeFileSync(path.join(outDir, object), data);
      }
    }
    console.log(`${id}: ${objects.map(([o, d]) => `${o} ${d.length}B`).join(", ")}`);
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
