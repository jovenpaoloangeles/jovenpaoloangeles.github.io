// Builds public/sketches/faces.json from Google's Quick, Draw! dataset (CC BY 4.0):
// the recognised faces drawn in the Philippines. Downloads about 90 MB.
import { createInterface } from 'node:readline';
import { Readable } from 'node:stream';
import { writeFile } from 'node:fs/promises';

const SOURCE = 'https://storage.googleapis.com/quickdraw_dataset/full/simplified/face.ndjson';
// Left out by eye: not faces, or not fit to show.
const SKIP = new Set([
  '4915293035954176', '5929148855877632', '6268602871185408', '5293435432992768',
  '5420803036282880', '5650182475612160', '6152759550148608', '5209195164991488',
]);

const res = await fetch(SOURCE);
if (!res.ok) throw new Error(`${SOURCE}: ${res.status}`);
const faces = [];
for await (const line of createInterface({ input: Readable.fromWeb(res.body) })) {
  if (!line.includes('"countrycode":"PH"')) continue;
  const { recognized, key_id, drawing } = JSON.parse(line);
  if (!recognized || SKIP.has(key_id)) continue;
  // Each stroke: how many points, then x and y for each.
  const bytes = drawing.flatMap(([xs, ys]) => [xs.length, ...xs.flatMap((x, i) => [x, ys[i]])]);
  faces.push(Buffer.from(bytes).toString('base64'));
}
await writeFile('public/sketches/faces.json', `[\n${faces.map((f) => JSON.stringify(f)).join(',\n')}\n]\n`);
console.log(`${faces.length} faces`);
