// The PhysioOnClick footer band shared by the exercise branding scripts.
import sharp from "sharp";

export const SIZE = 1024; // square illustration
export const BAND = 128; // brand footer height

// Palette — mirrors lib/exercise-plan-pdf.ts / "The Clarity System"
export const PAPER = "#FBF7F0";
const INK = "#043246";
const SKY = "#0EA5E9";
const RULE = "#E6EEF2";
const MUTED = "#64737D";

function footerSvg(): Buffer {
  const bandTop = SIZE;
  return Buffer.from(`<svg width="${SIZE}" height="${SIZE + BAND}" xmlns="http://www.w3.org/2000/svg">
  <rect x="0" y="${bandTop}" width="${SIZE}" height="${BAND}" fill="${PAPER}"/>
  <rect x="0" y="${bandTop}" width="${SIZE}" height="1.5" fill="${RULE}"/>
  <rect x="0" y="${SIZE + BAND - 6}" width="${SIZE}" height="6" fill="${SKY}"/>
  <rect x="40" y="${bandTop + 30}" width="64" height="64" rx="16" fill="${SKY}"/>
  <text x="72" y="${bandTop + 74}" font-family="Helvetica, Arial, sans-serif" font-size="40" font-weight="700" fill="#ffffff" text-anchor="middle">P</text>
  <text x="122" y="${bandTop + 60}" font-family="Helvetica, Arial, sans-serif" font-size="34" font-weight="700" fill="${INK}">PhysioOnClick</text>
  <text x="122" y="${bandTop + 88}" font-family="Helvetica, Arial, sans-serif" font-size="17" fill="${MUTED}">physioonclick.co.uk</text>
</svg>`);
}

/** Fit (never crop) the art into the square, then add the footer below. */
export async function brandImage(raw: Buffer): Promise<Buffer> {
  const square = await sharp(raw)
    .resize(SIZE, SIZE, { fit: "contain", background: PAPER })
    .flatten({ background: PAPER })
    .toBuffer();
  return sharp(square)
    .extend({ bottom: BAND, background: PAPER })
    .composite([{ input: footerSvg(), top: 0, left: 0 }])
    .png()
    .toBuffer();
}
