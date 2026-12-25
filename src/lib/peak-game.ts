// The maths of "Find the Peak". Settings are the whole numbers 0 to 100, so a
// curve is just 101 scores and its highest one can always be reached.
export const GUESSES = 6;

export interface Guess { setting: number; score: number }
interface Prediction { mean: number[]; sd: number[] }
/** What the algorithm knew after each guess, and its choice for the next one. */
export interface AlgorithmStep extends Prediction {
  guesses: Guess[];
  /** Expected improvement at every setting. */
  gain: number[];
  next: NextTest | null;
}
export interface NextTest { setting: number; why: 'explore' | 'refine' }

const SETTINGS = Array.from({ length: 101 }, (_, i) => i);

/** mulberry32: small seeded random numbers, 0 to 1. */
export function random(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
}

/** Settings higher than both neighbours. */
export const localPeaks = (curve: number[]) =>
  SETTINGS.filter((x) => x > 0 && x < 100 && curve[x] > curve[x - 1] && curve[x] >= curve[x + 1]);

/** A hidden curve: 2 to 4 bumps, the highest exactly 100, with at least one good decoy. */
export function makeCurve(seed: number): number[] {
  const rnd = random(seed);
  const between = (lo: number, hi: number) => lo + rnd() * (hi - lo);
  for (;;) {
    const bump = (height: number) => ({ height, at: between(6, 94), width: between(5, 11) });
    const bumps = [bump(1), bump(between(0.65, 0.9))];
    for (let extra = Math.floor(rnd() * 3); extra > 0; extra--) bumps.push(bump(between(0.25, 0.6)));
    const raw = SETTINGS.map((x) =>
      bumps.reduce((sum, b) => sum + b.height * Math.exp(-((x - b.at) ** 2) / (2 * b.width ** 2)), 0.04));
    const top = Math.max(...raw);
    const curve = raw.map((v) => (100 * v) / top);
    // Bumps can merge or add up, so judge the finished curve and draw again if it is too easy.
    const peak = curve.indexOf(100);
    const decoy = localPeaks(curve).some((x) => Math.abs(x - peak) >= 20 && curve[x] >= 55 && curve[x] <= 92);
    if (peak > 0 && peak < 100 && decoy) return curve;
  }
}

export const bestOf = (guesses: Guess[]) => guesses.reduce((a, b) => (b.score > a.score ? b : a));

export type Winner = 'you' | 'algorithm' | 'tie';
export function winner(you: Guess[], algorithm: Guess[]): Winner {
  const lead = bestOf(you).score - bestOf(algorithm).score;
  return Math.abs(lead) <= 1 ? 'tie' : lead > 0 ? 'you' : 'algorithm';
}

// Fixed beliefs held before any guess, the same for every curve: scores sit
// around 35 give or take 30, and settings about 10 apart score alike.
const PRIOR_MEAN = 35;
const PRIOR_SD = 30;
export const LENGTH = 10;
const JITTER = 1e-6;

const kernel = (a: number, b: number, length: number) => Math.exp(-((a - b) ** 2) / (2 * length ** 2));

/** Gaussian process: predicted score and uncertainty at every setting, from the guesses alone. */
export function predict(guesses: Guess[], length = LENGTH): Prediction {
  // Cholesky factor, K = L Lᵀ.
  const L: number[][] = [];
  /** Solves L v = b. */
  const solve = (b: number[]) => {
    const v: number[] = [];
    b.forEach((value, i) => v.push((value - v.reduce((s, vj, j) => s + L[i][j] * vj, 0)) / L[i][i]));
    return v;
  };
  guesses.forEach((g, i) => {
    const row = solve(guesses.slice(0, i).map((other) => kernel(g.setting, other.setting, length)));
    L.push([...row, Math.sqrt(1 + JITTER - row.reduce((s, v) => s + v * v, 0))]);
  });
  const residual = solve(guesses.map((g) => (g.score - PRIOR_MEAN) / PRIOR_SD));
  const mean: number[] = [];
  const sd: number[] = [];
  for (const x of SETTINGS) {
    const v = solve(guesses.map((g) => kernel(x, g.setting, length)));
    mean.push(PRIOR_MEAN + PRIOR_SD * v.reduce((s, vi, i) => s + vi * residual[i], 0));
    sd.push(PRIOR_SD * Math.sqrt(Math.max(0, 1 - v.reduce((s, vi) => s + vi * vi, 0))));
  }
  return { mean, sd };
}

/**
 * Random curves that fit the guesses, drawn from the same Gaussian process as
 * `predict`. The random numbers are fixed, so each curve bends to meet a new
 * guess instead of jumping to an unrelated shape.
 */
export function possibleCurves(guesses: Guess[], length = LENGTH, count = 20): number[][] {
  const rnd = random(4);
  return Array.from({ length: count }, () => {
    // A sum of random waves is a draw from the prior (random Fourier features).
    const waves = Array.from({ length: 60 }, () => ({
      speed: Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(2 * Math.PI * rnd()),
      phase: 2 * Math.PI * rnd(),
    }));
    const prior = SETTINGS.map((x) =>
      PRIOR_SD * Math.sqrt(2 / waves.length) * waves.reduce((s, w) => s + Math.cos((w.speed * x) / length + w.phase), 0));
    // Then add the predicted size of its misses, so it meets every guess (Matheron's rule).
    const { mean } = predict(guesses.map((g) => ({ ...g, score: g.score - prior[g.setting] })), length);
    return prior.map((y, x) => y + mean[x]);
  });
}

const density = (z: number) => Math.exp(-z * z / 2) / Math.sqrt(2 * Math.PI);
/** Normal cumulative probability, Abramowitz and Stegun 26.2.17. */
function cumulative(z: number): number {
  const t = 1 / (1 + 0.2316419 * Math.abs(z));
  const tail = density(z) * t * (0.31938153 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))));
  return z > 0 ? 1 - tail : tail;
}

/** How many points above `best` a setting is expected to gain, on average. */
export function expectedImprovement(mean: number, sd: number, best: number): number {
  if (sd < 1e-9) return Math.max(0, mean - best);
  const z = (mean - best) / sd;
  return (mean - best) * cumulative(z) + sd * density(z);
}

/** Expected improvement at every setting, and the untested setting with the most. */
export function chooseNext(guesses: Guess[], { mean, sd }: Prediction): { gain: number[]; next: NextTest } {
  const best = bestOf(guesses);
  const tested = new Set(guesses.map((g) => g.setting));
  const gain = SETTINGS.map((x) => (tested.has(x) ? 0 : expectedImprovement(mean[x], sd[x], best.score)));
  const most = Math.max(...gain);
  const setting = SETTINGS.find((x) => !tested.has(x) && gain[x] === most)!;
  return { gain, next: { setting, why: Math.abs(setting - best.setting) <= LENGTH ? 'refine' : 'explore' } };
}

/** Plays a whole game. `test` is its only access to the curve, one call per guess. */
export function runAlgorithm(test: (setting: number) => number): AlgorithmStep[] {
  const steps: AlgorithmStep[] = [];
  let guesses: Guess[] = [];
  let setting = 50; // always starts in the middle
  while (guesses.length < GUESSES) {
    guesses = [...guesses, { setting, score: test(setting) }];
    const belief = predict(guesses);
    const { gain, next } = chooseNext(guesses, belief);
    setting = next.setting;
    steps.push({ guesses, ...belief, gain, next: guesses.length < GUESSES ? next : null });
  }
  return steps;
}
