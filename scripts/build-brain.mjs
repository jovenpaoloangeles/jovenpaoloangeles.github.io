// Builds public/sketches/brain.bin and brain.json for the Glass Brain piece from
// DoodleNet (Yining Shi, hosted by ml5.js under MIT) and Google's Quick, Draw!
// drawings (CC BY 4.0). The weights shrink from 2.2 MB to 0.55 MB.
import { writeFile } from 'node:fs/promises';
import { createServer } from 'vite';

const MODEL = 'https://raw.githubusercontent.com/ml5js/ml5-data-and-models/main/models/doodlenet';
const DRAWINGS = 'https://storage.googleapis.com/quickdraw_dataset/full';
const EXAMPLES = ['cat', 'fish', 'house', 'star', 'umbrella', 'bicycle', 'flower', 'snowman', 'guitar', 'sailboat', 'mushroom', 'eyeglasses'];
const get = async (url, range) => {
  const res = await fetch(url, range && { headers: { Range: `bytes=${range}` } });
  if (!res.ok) throw new Error(`${url}: ${res.status}`);
  return Buffer.from(await res.arrayBuffer());
};

const vite = await createServer({ server: { middlewareMode: true, hmr: false, watch: null }, appType: 'custom', logLevel: 'error' });
try {
  const brain = await vite.ssrLoadModule('/src/lib/brain.ts');
  const { weightsManifest: [{ weights }] } = JSON.parse(await get(`${MODEL}/model.json`));
  const raw = await get(`${MODEL}/group1-shard1of1.bin`);
  const all = new Float32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length));
  const names = String(await get(`${MODEL}/cn.txt`.replace('cn', 'class_names'))).trim().split(/\s*\n\s*/).map((n) => n.replaceAll('_', ' '));

  // Weights of one output share a scale, so each output uses the full range of −127 to 127.
  const parts = [];
  let at = 0;
  let kernel;
  for (const { name, shape } of weights) {
    const size = shape.reduce((a, b) => a * b, 1);
    const values = all.slice(at, (at += size));
    if (name.endsWith('kernel')) { kernel = values; continue; }
    const outs = size;
    const scales = new Float32Array(outs);
    kernel.forEach((v, i) => { scales[i % outs] = Math.max(scales[i % outs], Math.abs(v) / 127); });
    parts.push(Buffer.from(scales.buffer), Buffer.from(values.buffer), Buffer.from(Int8Array.from(kernel, (v, i) => Math.round(v / scales[i % outs])).buffer));
  }
  const file = Buffer.concat(parts);
  const net = brain.readWeights(file.buffer.slice(file.byteOffset, file.byteOffset + file.length));

  // How strongly each seeing neuron ever fires, so a glow means the same for all of them.
  const highest = brain.LAYERS.slice(0, brain.SEEING).map((n) => Array.from({ length: n }, () => []));
  await Promise.all(names.filter((_, i) => i % 6 === 0).map(async (name) => {
    const bitmaps = await get(`${DRAWINGS}/numpy_bitmap/${encodeURIComponent(name)}.npy`, `80-${80 + 784 * 8 - 1}`);
    for (let d = 0; d < 8; d++) {
      const { activity } = brain.think(net, Float32Array.from(bitmaps.subarray(d * 784, (d + 1) * 784), (v) => v / 255));
      highest.forEach((neurons, l) => {
        const top = new Float32Array(neurons.length);
        activity[l].forEach((v, i) => { top[i % neurons.length] = Math.max(top[i % neurons.length], v); });
        top.forEach((v, n) => neurons[n].push(v));
      });
    }
  }));
  const peaks = highest.map((neurons) => neurons.map((tops) => Number(Math.max(0.05, tops.sort((a, b) => a - b)[Math.floor(tops.length * 0.9)]).toFixed(3))));

  // Drawings to show: ones the network is sure about.
  const examples = await Promise.all(EXAMPLES.map(async (name) => {
    const bitmaps = await get(`${DRAWINGS}/numpy_bitmap/${encodeURIComponent(name)}.npy`, `80-${80 + 784 * 60 - 1}`);
    const lines = String(await get(`${DRAWINGS}/simplified/${encodeURIComponent(name)}.ndjson`, '0-90000')).split('\n').slice(0, 60);
    const scored = lines.map((line, d) => {
      try {
        const { drawing, recognized } = JSON.parse(line);
        const { chances } = brain.think(net, Float32Array.from(bitmaps.subarray(d * 784, (d + 1) * 784), (v) => v / 255));
        return { drawing, chance: recognized ? chances[names.indexOf(name)] : 0 };
      } catch { return { chance: 0 }; }
    }).sort((a, b) => b.chance - a.chance);
    console.log(name, scored.slice(0, 2).map((s) => s.chance.toFixed(2)).join(' '));
    return { name, drawings: scored.slice(0, 2).map((s) => s.drawing) };
  }));
  await writeFile('public/sketches/brain.bin', file);
  await writeFile('public/sketches/brain.json', `${JSON.stringify({ names, peaks, examples })}\n`);
  console.log(`${file.length} bytes of weights, ${names.length} answers`);
} finally {
  await vite.close();
}
