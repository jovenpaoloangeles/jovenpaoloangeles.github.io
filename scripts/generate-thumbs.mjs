import { promises as fs } from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const ROOTS = ['public/photography', 'public/creative_coding'];
// thumbs: gallery tiles. large: the fullscreen viewer. The site never loads the originals.
const VARIANTS = [
  { out: 'public/thumbs', resize: { width: 720 }, quality: 70 },
  { out: 'public/large', resize: { width: 2000, height: 2000, fit: 'inside' }, quality: 80 },
];
const EXTS = new Set(['.webp', '.jpg', '.jpeg', '.png']);
const CHECK = process.argv.includes('--check');

async function collect(dir, acc = []) {
  for (const entry of await fs.readdir(dir, { withFileTypes: true })) {
    const p = path.join(dir, entry.name);
    if (entry.isDirectory()) await collect(p, acc);
    else if (EXTS.has(path.extname(entry.name).toLowerCase())) acc.push(p);
  }
  return acc;
}

const sources = (await Promise.all(ROOTS.map((r) => collect(r)))).flat();

if (CHECK) {
  const text = await Promise.all([
    fs.readFile('src/components/Photography.tsx', 'utf8'),
    fs.readFile('src/components/CreativeCoding.tsx', 'utf8'),
  ]).then(([a, b]) => a + b);
  const urls = [...text.matchAll(/["'](\/(?:photography|creative_coding)\/[^"']+\.(?:webp|jpg|jpeg|png))["']/gi)].map((m) => m[1]);
  const missing = [];
  for (const url of new Set(urls)) {
    for (const { out } of VARIANTS) {
      const file = path.join(out, url.slice(1));
      try { await fs.access(file); } catch { missing.push(file); }
    }
  }
  if (missing.length) {
    console.error(`MISSING IMAGES (${missing.length}):`);
    for (const m of missing) console.error(`  ${m}`);
    process.exit(1);
  }
  console.log(`all ${new Set(urls).size} referenced images have thumbs and large copies (${sources.length} originals scanned)`);
  process.exit(0);
}

let made = 0, skipped = 0;
for (const { out, resize, quality } of VARIANTS) {
  for (const src of sources) {
    const dest = path.join(out, path.relative('public', src));
    await fs.mkdir(path.dirname(dest), { recursive: true });
    try {
      const st = await fs.stat(dest);
      const ss = await fs.stat(src);
      if (st.mtimeMs >= ss.mtimeMs) { skipped++; continue; }
    } catch { /* missing: generate */ }
    await sharp(src).resize({ ...resize, withoutEnlargement: true })
      .webp({ quality }).toFile(dest);
    made++;
  }
}
console.log(`images: ${made} generated, ${skipped} skipped, from ${sources.length} originals`);
