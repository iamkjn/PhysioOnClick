// One-off: records each fixed line of the voice request assistant (lib/voice-lines.json)
// as a small mp3 in public/voice and writes lib/voice-manifest.json (line -> file).
// Needs a worker with an AI binding answering GET /?text=&speaker=&model= on the given
// URL (a throwaway `wrangler dev`, run through the owner's own Wrangler login).
// Usage: node scripts/generate-voice-clips.mjs http://localhost:8911
import fs from "node:fs";
import { execFileSync } from "node:child_process";

const base = process.argv[2];
if (!base) throw new Error("Pass the worker URL, e.g. http://localhost:8911");
const { speaker, model, lines } = JSON.parse(fs.readFileSync("lib/voice-lines.json", "utf8"));
// The same wording the live route sends: brand as three words, slash as "or".
const spoken = (t) => t.replace(/PhysioOnClick/g, "Physio On Click").replace(/\s*\/\s*/g, " or ");
const manifestPath = "lib/voice-manifest.json";
const manifest = fs.existsSync(manifestPath) ? JSON.parse(fs.readFileSync(manifestPath, "utf8")) : {};
fs.mkdirSync("public/voice", { recursive: true });

let made = 0;
for (let i = 0; i < lines.length; i++) {
  const line = lines[i];
  const file = `/voice/${String(i + 1).padStart(2, "0")}-${line.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40)}.mp3`;
  if (manifest[line] && fs.existsSync(`public${manifest[line]}`)) continue;
  const url = `${base}/?model=${encodeURIComponent(`@cf/deepgram/aura-1`)}&speaker=${speaker}&encoding=linear16&container=wav&sample_rate=24000&text=${encodeURIComponent(spoken(line))}`;
  let ok = false;
  for (let attempt = 0; attempt < 3 && !ok; attempt++) {
    const res = await fetch(url, { signal: AbortSignal.timeout(30000) }).catch(() => null);
    if (res?.ok) {
      const wav = `/tmp/voice-clip-${process.pid}.wav`;
      fs.writeFileSync(wav, Buffer.from(await res.arrayBuffer()));
      // Louder and even (-14 LUFS, peaks held under -1.5 dB), 24 kHz mono mp3 at 96 kbps: clear on phone speakers.
      execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", wav, "-af", "loudnorm=I=-14:TP=-1.5:LRA=7", "-ar", "24000", "-ac", "1", "-b:a", "96k", `public${file}`]);
      fs.rmSync(wav);
      manifest[line] = file;
      fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 1));
      ok = true;
      made++;
      process.stdout.write(`${i + 1}/${lines.length} `);
    } else {
      await new Promise((r) => setTimeout(r, 2000));
    }
  }
  if (!ok) console.error(`\nFAILED: ${line}`);
}
console.log(`\nmade ${made} new clips; ${Object.keys(manifest).length}/${lines.length} in manifest`);
