// Brand and upload the 10 draft illustrations for the 2026-11-24 expansion
// (ex-194..ex-203), approved 2026-12-01.
//
//   Dry run (default) - writes branded variants + upload-manifest.json locally:
//     npx tsx scripts/upload-exercise-images-expansion-2026-11-24.ts --src=<dir> --out=<dir>
//   Upload - name the bucket (must match the env file); --only=ex-194,... limits it:
//     npx tsx --env-file=.env.development scripts/upload-exercise-images-expansion-2026-11-24.ts \
//       --src=<dir> --upload --bucket=<FIREBASE_ADMIN_STORAGE_BUCKET>
//
// Only the ids below, sha256-checked against the manifest; every write is
// create-only (ifGenerationMatch: 0). Created objects are printed with their
// generation for scoped rollback.
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

import sharp from "sharp";

import { EXPANSION_2026_11_24 } from "../lib/exercises-expansion-2026-11-24";
import { brandImage } from "./exercise-image-footer";

const SOURCES = [
  { id: "ex-194", slug: "assisted-shoulder-external-rotation-stick", sha256: "4239748b2c9ff05eb1a143403a5aa770f91a079a14f3983661140e010242cb58" },
  { id: "ex-195", slug: "wrist-radial-ulnar-deviation", sha256: "605ee71b9f6dfdce47c5986d9240c2d08a86f8a5ba546bc99abc2e19c377f619" },
  { id: "ex-196", slug: "thumb-extension-table", sha256: "ed208849335a430f74dafbc47545603e36fa0d3df61ce39d2fbab060e85eaaac" },
  { id: "ex-197", slug: "isolated-finger-dip-flexion-extension", sha256: "c768d5d22f820398405bec1babc0f684b923011d687f8dcb83988aa00974fdf8" },
  { id: "ex-198", slug: "piriformis-crossed-leg-stretch", sha256: "c2e27c9feaebe7fd799f182463206331ba47d81d43ad76a080dc600c0a9783bc" },
  { id: "ex-199", slug: "standing-adductor-stretch", sha256: "253d057ea986d1a707832676442a82b17b5c5639a3b7d7dd3e99fed20c385a31" },
  { id: "ex-200", slug: "supine-knee-rolls", sha256: "15b5b7f282eefab6ffcf0ea2effa8f23aac3d31b2b08293b8fc3096240f1cfb0" },
  // v2 (2026-12-01): the original's arrow sat by the head and read as a neck exercise.
  { id: "ex-201", slug: "standing-trunk-side-flexion", file: "standing-trunk-side-flexion-v2.png", sha256: "e42599617aa7811cbe6ea40375947ea68321dca2b39f719a35eb4c466f980c72" },
  { id: "ex-202", slug: "heel-prop-knee-extension", sha256: "be5302198229dd3e79ca2fe74b35da86145c81d8de615e85559de9fbd079d6b4" },
  { id: "ex-203", slug: "jaw-lateral-movement", sha256: "17be874c9ad11db23714c3433072f5d3354bd79da76eafcd41c36c39309ef9cd" },
];

const CACHE_CONTROL = "public,max-age=86400,stale-while-revalidate=604800";

// One image at a time with no libvips cache: a full run was OOM-killed on a
// busy machine with sharp's defaults.
sharp.cache(false);
sharp.concurrency(1);

function arg(name: string): string | undefined {
  const hit = process.argv.find((a) => a.startsWith(`--${name}=`));
  return hit?.slice(name.length + 3);
}

const md5 = (data: Buffer) => createHash("md5").update(data).digest("base64");

async function variants(input: Buffer) {
  const src = sharp(await brandImage(input));
  const fit = { fit: "inside" as const, withoutEnlargement: true };
  return {
    png: await src.clone().resize(960, 960, fit).png({ compressionLevel: 9 }).toBuffer(),
    webp320: await src.clone().resize(320, 320, fit).webp({ quality: 82 }).toBuffer(),
    webp960: await src.clone().resize(960, 960, fit).webp({ quality: 85 }).toBuffer(),
    pdf: await src.clone().resize(216, 216, fit).png({ compressionLevel: 9 }).toBuffer(),
  };
}

function checkSources(srcDir: string): Map<string, { slug: string; file: string; sha256: string; bytes: Buffer }> {
  const records = new Map(EXPANSION_2026_11_24.map((e) => [e.id, e.slug]));
  const manifest = JSON.parse(readFileSync(path.join(srcDir, "image-manifest.json"), "utf8")) as {
    assets: { slug: string; sha256: string }[];
  };
  const out = new Map<string, { slug: string; file: string; sha256: string; bytes: Buffer }>();
  for (const s of SOURCES) {
    if (records.get(s.id) !== s.slug) throw new Error(`${s.id}/${s.slug} is not in EXPANSION_2026_11_24 - refusing`);
    const file = "file" in s ? s.file! : `${s.slug}.png`;
    const bytes = readFileSync(path.join(srcDir, file));
    const hash = createHash("sha256").update(bytes).digest("hex");
    const listed = manifest.assets.find((a) => a.slug === s.slug)?.sha256;
    // A replacement file is pinned by its hash here; the manifest lists originals.
    if (hash !== s.sha256 || (!("file" in s) && hash !== listed)) throw new Error(`${file}: sha256 ${hash} does not match the selected manifest`);
    out.set(s.id, { slug: s.slug, file, sha256: hash, bytes });
  }
  return out;
}

type Bucket = {
  name: string;
  file(name: string): {
    exists(): Promise<[boolean]>;
    getMetadata(): Promise<[{ md5Hash?: string; generation?: string | number }]>;
    save(data: Buffer, opts: object): Promise<void>;
  };
};

async function openBucket(): Promise<Bucket> {
  const wanted = arg("bucket");
  const configured = process.env.FIREBASE_ADMIN_STORAGE_BUCKET;
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  if (!raw) throw new Error("FIREBASE_SERVICE_ACCOUNT_JSON is not set");
  if (!configured) throw new Error("FIREBASE_ADMIN_STORAGE_BUCKET is not set");
  if (!wanted) throw new Error("--upload needs --bucket=<name> naming the target bucket explicitly");
  if (wanted !== configured) throw new Error(`--bucket=${wanted} does not match the env file's bucket ${configured}`);
  const { cert, getApps, initializeApp } = await import("firebase-admin/app");
  const { getStorage } = await import("firebase-admin/storage");
  if (!getApps().length) initializeApp({ credential: cert(JSON.parse(raw)), storageBucket: configured });
  return getStorage().bucket() as unknown as Bucket;
}

async function main() {
  const srcDir = arg("src");
  if (!srcDir) throw new Error("pass --src=<output/imagegen/physioonclick-expansion-2026-11-24>");
  const upload = process.argv.includes("--upload");
  const outDir = arg("out");
  if (!upload && !outDir) throw new Error("dry run: pass --out=<dir> to write the variants locally (or --upload)");

  const sources = checkSources(srcDir);
  const bucket = upload ? await openBucket() : null;
  if (bucket) console.log(`Uploading (create-only) to ${bucket.name}`);

  const created: string[] = [];
  const manifest: object[] = [];
  const only = arg("only")?.split(",");
  for (const id of only ?? []) if (!sources.has(id)) throw new Error(`--only: ${id} is not in the allowlist`);
  for (const [id, { slug, file: source, sha256, bytes }] of sources) {
    if (only && !only.includes(id)) continue;
    const v = await variants(bytes);
    const objects: [string, Buffer, string][] = [
      [`${id}.png`, v.png, "image/png"],
      [`${id}-320.webp`, v.webp320, "image/webp"],
      [`${id}-960.webp`, v.webp960, "image/webp"],
      [`${id}-pdf.png`, v.pdf, "image/png"],
    ];
    manifest.push({ slug, id, source, sourceSha256: sha256, destinations: objects.map(([o]) => `exercise-images/${o}`) });
    for (const [object, data, contentType] of objects) {
      if (!bucket) {
        mkdirSync(outDir!, { recursive: true });
        writeFileSync(path.join(outDir!, object), data);
        continue;
      }
      const file = bucket.file(`exercise-images/${object}`);
      const [exists] = await file.exists();
      if (exists) {
        const [meta] = await file.getMetadata();
        if (meta.md5Hash === md5(data)) {
          console.log(`  skip ${object} (identical object already there)`);
          continue;
        }
        throw new Error(`exercise-images/${object} already exists with different bytes - refusing to overwrite`);
      }
      await file.save(data, {
        contentType,
        resumable: false,
        metadata: { cacheControl: CACHE_CONTROL },
        preconditionOpts: { ifGenerationMatch: 0 },
      });
      const [meta] = await file.getMetadata();
      created.push(`exercise-images/${object}#${meta.generation}`);
    }
    console.log(`${id}: ${objects.map(([o, d]) => `${o} ${d.length}B`).join(", ")}`);
  }
  if (outDir) writeFileSync(path.join(outDir, "upload-manifest.json"), JSON.stringify(manifest, null, 2) + "\n");
  if (bucket) {
    // Scoped rollback list: only objects this run created.
    console.log(`\nCreated ${created.length} objects:\n${created.join("\n")}`);
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
