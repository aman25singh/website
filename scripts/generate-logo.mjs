import sharp from "sharp";
import { fileURLToPath } from "node:url";

// Derive transparent light/dark logo variants from the original artwork.
// The source PNG has a flat paper-coloured background; "colour to alpha"
// removes it so the drawing sits directly on the page in either theme.
// Run with: npm run assets:logo

const SOURCE = fileURLToPath(
  new URL("../public/assets/thecognitivekombuchalogo.png", import.meta.url),
);
// Written to src/assets so pages can use Astro's <Image /> (1x/2x variants).
const OUT = new URL("../src/assets/", import.meta.url);

// Paper colour sampled from the corners of the source image.
const PAPER = [240, 233, 223];
// Light ink used for the dark theme (matches --ink in dark mode).
const DARK_INK = [233, 230, 239];

// Crop of just the head and bowl (no wordmark or doodles), for the header mark.
const MARK = { left: 450, top: 380, width: 368, height: 392 };
// Inside that crop, the "xx" doodle and the tail of the circle sit below and
// right of the back of the head; erase that corner.
const MARK_ERASE = { left: 320, top: 275, width: 48, height: 117 };

const { data, info } = await sharp(SOURCE)
  .removeAlpha()
  .raw()
  .toBuffer({ resolveWithObject: true });

function smoothstep(lo, hi, x) {
  const t = Math.min(1, Math.max(0, (x - lo) / (hi - lo)));
  return t * t * (3 - 2 * t);
}

function variant(dark) {
  const out = Buffer.alloc(info.width * info.height * 4);
  for (let i = 0, o = 0; i < data.length; i += 3, o += 4) {
    const px = [data[i], data[i + 1], data[i + 2]];
    // How far each channel sits from the paper, as a fraction of the room left.
    let alpha = 0;
    for (let c = 0; c < 3; c++) {
      const d = px[c] - PAPER[c];
      alpha = Math.max(alpha, d < 0 ? -d / PAPER[c] : d / (255 - PAPER[c]));
    }
    // Drop faint paper grain; keep anti-aliased edges smooth. Light ink on a
    // dark page shows grain far more, so the dark variant trims harder.
    alpha = dark
      ? smoothstep(0.14, 0.32, alpha) * Math.min(1, alpha / 0.5)
      : smoothstep(0.06, 0.22, alpha) * Math.min(1, alpha / 0.22) ** 0.15;
    if (alpha <= 0) continue;
    // Un-blend the paper so edges are not haloed.
    let rgb = px.map((v, c) =>
      Math.round(Math.min(255, Math.max(0, PAPER[c] + (v - PAPER[c]) / Math.max(alpha, 0.22)))),
    );
    if (dark) {
      // Neutral (black) ink becomes light ink; the purple accents are kept,
      // nudged lighter so they read on a dark background.
      const max = Math.max(...rgb),
        min = Math.min(...rgb);
      const sat = max === 0 ? 0 : (max - min) / max;
      const keep = smoothstep(0.12, 0.35, sat);
      rgb = rgb.map((v, c) =>
        Math.round(DARK_INK[c] * (1 - keep) + Math.min(255, v * 1.15 + 20) * keep),
      );
    }
    out[o] = rgb[0];
    out[o + 1] = rgb[1];
    out[o + 2] = rgb[2];
    out[o + 3] = Math.round(alpha * 255);
  }
  return sharp(out, { raw: { width: info.width, height: info.height, channels: 4 } });
}

for (const [suffix, dark] of [
  ["light", false],
  ["dark", true],
]) {
  const full = await variant(dark).png().toBuffer();
  // Hero: full logo, 2x for a ~280px display size.
  await sharp(full)
    .resize(560, 560)
    .webp({ quality: 88, alphaQuality: 100 })
    .toFile(fileURLToPath(new URL(`logo-hero-${suffix}.webp`, OUT)));
  // Header mark: head and bowl only, 2x for a 40px display height.
  const eraser = {
    create: { width: MARK_ERASE.width, height: MARK_ERASE.height, channels: 4, background: "#000" },
  };
  const mark = await sharp(full)
    .extract(MARK)
    .composite([{ input: eraser, left: MARK_ERASE.left, top: MARK_ERASE.top, blend: "dest-out" }])
    .png()
    .toBuffer();
  await sharp(mark)
    .resize({ height: 80 })
    .webp({ quality: 90, alphaQuality: 100 })
    .toFile(fileURLToPath(new URL(`logo-mark-${suffix}.webp`, OUT)));
}
console.log("Generated transparent hero and header logo variants (light and dark).");
