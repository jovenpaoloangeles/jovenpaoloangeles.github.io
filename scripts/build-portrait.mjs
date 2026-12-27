// Draws the owner's line portrait from his photo, with his technique: each line is a sine wave
// that gets more frequent, and taller, where the photo is darker. WAVES was measured from his own
// artwork (public/profile_pictures/profileart.png); that one stops short of the circle's top and
// bottom, so this one covers the whole photo. portrait-mask.png marks him; the wall stays flat.
// Writes src/lib/portrait-lines.json. Run it again if the photo changes (it needs a new mask too).
import { writeFile } from 'node:fs/promises';
import sharp from 'sharp';

const W = 1000;
const GAP = 18; // as in his artwork
const STEP = 4; // pixels between samples; phase and size are smooth, so this is plenty
/** [brightness, pixels per wave, height] */
const WAVES = [[0.04, 4.3, 5.2], [0.12, 4.6, 5], [0.2, 5.8, 4.8], [0.28, 6.4, 4.2], [0.36, 7.8, 3.8], [0.44, 10.7, 3.2], [0.52, 13, 2.9], [0.6, 13.5, 2.8], [0.68, 14, 2.7], [0.76, 15, 2.5], [0.84, 18, 2], [0.95, 28, 1.3]];
/** Local contrast, so eyes, glasses and folds survive being cut into lines. */
const DETAIL = 1.1;

const read = async (file, blur) => {
  const { data, info } = await sharp(file).resize(W, W, { fit: 'fill' }).greyscale().blur(blur).raw().toBuffer({ resolveWithObject: true });
  return (x, y) => data[(y * W + x) * info.channels] / 255;
};
const PHOTO = 'public/profile_pictures/profile-photo.webp';
const [fine, wide, him] = await Promise.all([read(PHOTO, 3), read(PHOTO, 32), read('scripts/portrait-mask.png', 2)]);

const waveAt = (light) => {
  const i = Math.max(1, WAVES.findIndex(([l]) => l >= light));
  const [a, b] = light > WAVES.at(-1)[0] ? [WAVES.at(-1), WAVES.at(-1)] : [WAVES[i - 1], WAVES[i]];
  const t = a === b ? 0 : Math.min(1, Math.max(0, (light - a[0]) / (b[0] - a[0])));
  return [a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
};

// Edge to edge: the first and last lines sit half a gap in.
const count = Math.round(W / GAP);
const rows = Array.from({ length: count }, (_, i) => ((i + 0.5) * W) / count);
const round = (v, n) => Math.round(v * n) / n;
const lines = rows.map((row) => {
  const y = Math.round(row);
  let turn = 0;
  const phase = [];
  const size = [];
  for (let x = 0; x < W; x++) {
    const inside = him(x, y);
    const light = Math.min(1, Math.max(0, fine(x, y) + DETAIL * (fine(x, y) - wide(x, y)) * inside));
    const [length, height] = waveAt(light);
    if (inside > 0.02) turn += (2 * Math.PI) / length;
    if (x % STEP === 0) { phase.push(round(turn, 10)); size.push(round(height * inside, 5)); }
  }
  return { phase, size };
});
await writeFile('src/lib/portrait-lines.json', JSON.stringify({
  width: W, step: STEP, rows: rows.map((y) => round(y, 10)), phase: lines.map((l) => l.phase), size: lines.map((l) => l.size),
}));
console.log(count, 'lines');
