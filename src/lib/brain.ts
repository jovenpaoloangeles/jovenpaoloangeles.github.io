// DoodleNet, by Yining Shi (via ml5.js): a small network that names doodles.
// It runs here in plain code, not a library, so every neuron can be shown,
// switched off, and traced back to the strokes that set it off.

/** Neurons in each layer. The first six look at the drawing; the seventh combines what they saw. */
export const LAYERS = [16, 16, 32, 32, 64, 64, 512] as const;
export const SEEING = 6;
/** Each seeing layer's maps are this many cells across. */
export const SIDES = [28, 28, 14, 14, 7, 7] as const;
export const SIDE = 28;
export const ANSWERS = 345;
const INPUTS = [1, 16, 16, 32, 32, 64] as const;
const FLAT = 3 * 3 * 64;

interface Weights { kernels: Float32Array[]; biases: Float32Array[] }
const shapes: [size: number, outputs: number][] = [
  ...INPUTS.map((ins, l): [number, number] => [9 * ins * LAYERS[l], LAYERS[l]]),
  [FLAT * LAYERS[6], LAYERS[6]],
  [LAYERS[6] * ANSWERS, ANSWERS],
];
export const FILE_SIZE = shapes.reduce((sum, [size, outs]) => sum + size + 8 * outs, 0);

/** For each layer the file holds a scale and a bias for every output, then the weights as whole numbers from −127 to 127. */
export function readWeights(file: ArrayBuffer): Weights {
  if (file.byteLength !== FILE_SIZE) throw new Error(`Expected ${FILE_SIZE} bytes, got ${file.byteLength}`);
  const kernels: Float32Array[] = [];
  const biases: Float32Array[] = [];
  let at = 0;
  for (const [size, outs] of shapes) {
    const scales = new Float32Array(file.slice(at, at + 4 * outs));
    biases.push(new Float32Array(file.slice(at + 4 * outs, at + 8 * outs)));
    const whole = new Int8Array(file, at + 8 * outs, size);
    kernels.push(Float32Array.from(whole, (v, i) => v * scales[i % outs]));
    at += 8 * outs + size;
  }
  return { kernels, biases };
}

/** What every neuron did with one drawing. Maps are stored cell by cell, all neurons of a layer together. */
export interface Thought {
  input: Float32Array;
  /** Six sets of maps, then the 512 of the seventh layer. */
  activity: Float32Array[];
  scores: Float32Array;
  chances: Float32Array;
}
/** Neurons that are switched off, as layer × 1000 + number. */
export type Off = ReadonlySet<number>;
export const neuronId = (layer: number, n: number) => layer * 1000 + n;

function look(input: Float32Array, side: number, ins: number, kernel: Float32Array, bias: Float32Array): Float32Array {
  const outs = bias.length;
  const out = new Float32Array(side * side * outs);
  for (let y = 0; y < side; y++) {
    for (let x = 0; x < side; x++) {
      const to = (y * side + x) * outs;
      for (let o = 0; o < outs; o++) out[to + o] = bias[o];
      for (let ky = Math.max(0, 1 - y); ky < Math.min(3, side + 1 - y); ky++) {
        for (let kx = Math.max(0, 1 - x); kx < Math.min(3, side + 1 - x); kx++) {
          const from = ((y + ky - 1) * side + x + kx - 1) * ins;
          for (let i = 0; i < ins; i++) {
            const v = input[from + i];
            if (!v) continue; // most neurons are silent in most places
            const k = ((ky * 3 + kx) * ins + i) * outs;
            for (let o = 0; o < outs; o++) out[to + o] += v * kernel[k + o];
          }
        }
      }
      for (let o = 0; o < outs; o++) if (out[to + o] < 0) out[to + o] = 0;
    }
  }
  return out;
}

/** Halves a map, keeping the strongest of each 2 × 2 cells, and remembers which one it was. */
function shrink(input: Float32Array, side: number, count: number): { out: Float32Array; from: Int32Array } {
  const half = Math.floor(side / 2);
  const out = new Float32Array(half * half * count);
  const from = new Int32Array(out.length);
  for (let y = 0; y < half; y++) for (let x = 0; x < half; x++) for (let n = 0; n < count; n++) {
    const to = (y * half + x) * count + n;
    let best = -1;
    for (const [dy, dx] of [[0, 0], [0, 1], [1, 0], [1, 1]]) {
      const at = ((2 * y + dy) * side + 2 * x + dx) * count + n;
      if (best < 0 || input[at] > input[best]) best = at;
    }
    out[to] = input[best];
    from[to] = best;
  }
  return { out, from };
}

export function think({ kernels, biases }: Weights, drawing: Float32Array, off: Off = new Set()): Thought {
  const activity: Float32Array[] = [];
  let flow = drawing;
  for (let l = 0; l < SEEING; l++) {
    const maps = look(flow, SIDES[l], INPUTS[l], kernels[l], biases[l]);
    for (let n = 0; n < LAYERS[l]; n++) if (off.has(neuronId(l, n))) for (let at = n; at < maps.length; at += LAYERS[l]) maps[at] = 0;
    activity.push(maps);
    flow = l % 2 ? shrink(maps, SIDES[l], LAYERS[l]).out : maps;
  }
  const combined = Float32Array.from(biases[6]);
  flow.forEach((v, i) => { if (v) for (let o = 0; o < LAYERS[6]; o++) combined[o] += v * kernels[6][i * LAYERS[6] + o]; });
  combined.forEach((v, o) => { combined[o] = off.has(neuronId(6, o)) ? 0 : Math.tanh(v); });
  activity.push(combined);
  const scores = Float32Array.from(biases[7]);
  combined.forEach((v, i) => { for (let o = 0; o < ANSWERS; o++) scores[o] += v * kernels[7][i * ANSWERS + o]; });
  const top = Math.max(...scores);
  const chances = scores.map((s) => Math.exp(s - top));
  const sum = chances.reduce((a, b) => a + b, 0);
  return { input: drawing, activity, scores, chances: chances.map((c) => c / sum) };
}

export interface Trace {
  /** How much the answer's score changes with each value: the drawing, then the seven layers. */
  pull: Float32Array[];
  /** How much each neuron added to the answer, or took away, by layer. */
  credit: Float32Array[];
}

/** Follows one answer back through the network, by the same calculus that trains one. */
export function trace({ kernels }: Weights, thought: Thought, answer: number): Trace {
  const { activity, input } = thought;
  const pull: Float32Array[] = [];
  pull[7] = Float32Array.from({ length: LAYERS[6] }, (_, i) => kernels[7][i * ANSWERS + answer]);
  const throughTanh = pull[7].map((g, i) => g * (1 - activity[6][i] ** 2));
  let back = new Float32Array(FLAT);
  for (let i = 0; i < FLAT; i++) for (let o = 0; o < LAYERS[6]; o++) back[i] += kernels[6][i * LAYERS[6] + o] * throughTanh[o];
  for (let l = SEEING - 1; l >= 0; l--) {
    const side = SIDES[l];
    const outs = LAYERS[l];
    const ins = INPUTS[l];
    if (l % 2) {
      const wide = new Float32Array(activity[l].length);
      shrink(activity[l], side, outs).from.forEach((at, i) => { wide[at] += back[i]; });
      back = wide;
    }
    pull[l + 1] = back;
    const before = new Float32Array(side * side * ins);
    for (let y = 0; y < side; y++) for (let x = 0; x < side; x++) for (let o = 0; o < outs; o++) {
      const at = (y * side + x) * outs + o;
      const g = back[at];
      if (!g || activity[l][at] <= 0) continue; // a silent neuron passes nothing on
      for (let ky = Math.max(0, 1 - y); ky < Math.min(3, side + 1 - y); ky++) for (let kx = Math.max(0, 1 - x); kx < Math.min(3, side + 1 - x); kx++) {
        const to = ((y + ky - 1) * side + x + kx - 1) * ins;
        for (let i = 0; i < ins; i++) before[to + i] += g * kernels[l][((ky * 3 + kx) * ins + i) * outs + o];
      }
    }
    back = before;
  }
  pull[0] = back.map((g, i) => g * input[i]);
  const credit = activity.map((values, l) => {
    const sums = new Float32Array(LAYERS[l]);
    values.forEach((v, i) => { sums[i % LAYERS[l]] += v * pull[l + 1][i]; });
    return sums;
  });
  return { pull, credit };
}

/** How strongly neuron `a` of a layer drives neuron `b` of the next, for the traced answer. */
export function link({ kernels }: Weights, { activity }: Thought, { pull }: Trace, layer: number, a: number, b: number): number {
  if (layer === SEEING - 1) {
    const { out } = shrink(activity[layer], SIDES[layer], LAYERS[layer]);
    let sum = 0;
    for (let cell = 0; cell < 9; cell++) sum += out[cell * LAYERS[layer] + a] * kernels[6][(cell * LAYERS[layer] + a) * LAYERS[6] + b];
    return sum * pull[7][b] * (1 - activity[6][b] ** 2);
  }
  const side = SIDES[layer + 1];
  const [ins, outs] = [LAYERS[layer], LAYERS[layer + 1]];
  const maps = layer % 2 ? shrink(activity[layer], SIDES[layer], ins).out : activity[layer];
  let sum = 0;
  for (let y = 0; y < side; y++) for (let x = 0; x < side; x++) {
    const at = (y * side + x) * outs + b;
    const g = pull[layer + 2][at];
    if (!g || activity[layer + 1][at] <= 0) continue;
    for (let ky = Math.max(0, 1 - y); ky < Math.min(3, side + 1 - y); ky++) for (let kx = Math.max(0, 1 - x); kx < Math.min(3, side + 1 - x); kx++) {
      sum += g * maps[((y + ky - 1) * side + x + kx - 1) * ins + a] * kernels[layer + 1][((ky * 3 + kx) * ins + a) * outs + b];
    }
  }
  return sum;
}

export const best = (values: ArrayLike<number>, count: number): number[] =>
  Array.from(values, (v, i) => [v, i]).sort((a, b) => b[0] - a[0]).slice(0, count).map(([, i]) => i);

export interface Point { x: number; y: number }
/** Where a drawing sits in the 28 × 28 picture the network was trained on: centered, with a small border. */
export function frameOf(strokes: Point[][]): { scale: number; x: number; y: number } {
  const all = strokes.flat();
  const [left, right] = [Math.min(...all.map((p) => p.x)), Math.max(...all.map((p) => p.x))];
  const [top, bottom] = [Math.min(...all.map((p) => p.y)), Math.max(...all.map((p) => p.y))];
  // In the training pictures 256 of 304 units are drawing. A dot is not blown up to fill them.
  const scale = ((256 / 304) * SIDE) / Math.max(right - left, bottom - top, 24);
  return { scale, x: SIDE / 2 - ((left + right) / 2) * scale, y: SIDE / 2 - ((top + bottom) / 2) * scale };
}
export const LINE = (16 / 304) * SIDE;
