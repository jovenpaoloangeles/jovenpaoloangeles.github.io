import { describe, it, expect, vi } from 'vitest';
import { GUESSES, expectedImprovement, localPeaks, makeCurve, possibleCurves, predict, runAlgorithm, winner } from './peak-game';

const seeds = Array.from({ length: 200 }, (_, i) => i);

describe('makeCurve', () => {
  it('peaks at exactly 100 and always has a convincing decoy', () => {
    for (const seed of seeds) {
      const curve = makeCurve(seed);
      const peak = curve.indexOf(100);
      expect(curve).toHaveLength(101);
      expect(Math.max(...curve)).toBe(100);
      expect(Math.min(...curve)).toBeGreaterThanOrEqual(0);
      expect(localPeaks(curve).some((x) => Math.abs(x - peak) >= 20 && curve[x] >= 55 && curve[x] <= 92)).toBe(true);
    }
  });

  it('gives the same curve for the same seed, and spreads the peaks', () => {
    expect(makeCurve(7)).toEqual(makeCurve(7));
    expect(makeCurve(7)).not.toEqual(makeCurve(8));
    const peaks = seeds.map((s) => makeCurve(s).indexOf(100));
    expect(Math.min(...peaks)).toBeLessThan(20);
    expect(Math.max(...peaks)).toBeGreaterThan(80);
  });
});

describe('predict', () => {
  it('passes through its samples, with doubt only away from them', () => {
    const guesses = [{ setting: 20, score: 80 }, { setting: 50, score: 10 }, { setting: 53, score: 22 }];
    const { mean, sd } = predict(guesses);
    for (const g of guesses) {
      expect(mean[g.setting]).toBeCloseTo(g.score, 1);
      expect(sd[g.setting]).toBeLessThan(0.1);
    }
    expect(sd[100]).toBeGreaterThan(25);
  });
});

describe('possibleCurves', () => {
  const guesses = [{ setting: 20, score: 80 }, { setting: 50, score: 10 }, { setting: 53, score: 22 }];

  it('all pass through the guesses', () => {
    for (const curve of possibleCurves(guesses)) {
      for (const g of guesses) expect(Math.abs(curve[g.setting] - g.score)).toBeLessThan(0.5);
    }
  });

  it('average and spread out as `predict` says, at any smoothness', () => {
    for (const [known, length] of [[[], 10], [guesses, 10], [guesses, 18]] as const) {
      const curves = possibleCurves([...known], length, 2000);
      const { mean, sd } = predict([...known], length);
      for (const x of [0, 30, 45, 60, 95]) {
        const ys = curves.map((c) => c[x]);
        const average = ys.reduce((a, b) => a + b) / ys.length;
        const spread = Math.sqrt(ys.reduce((s, y) => s + (y - average) ** 2, 0) / ys.length);
        expect(Math.abs(average - mean[x])).toBeLessThan(2.5);
        expect(Math.abs(spread - sd[x])).toBeLessThan(2);
      }
    }
  });
});

describe('expectedImprovement', () => {
  it('matches known values', () => {
    expect(expectedImprovement(50, 10, 50)).toBeCloseTo(3.98942, 4); // sd / sqrt(2π)
    expect(expectedImprovement(60, 10, 50)).toBeCloseTo(10.83315, 4);
    expect(expectedImprovement(40, 0, 50)).toBe(0);
  });
});

describe('runAlgorithm', () => {
  it('learns about the curve only through its own guesses', () => {
    for (const seed of seeds.slice(0, 30)) {
      const curve = makeCurve(seed);
      const test = vi.fn((x: number) => Math.round(curve[x]));
      const run = runAlgorithm(test);
      const final = run[GUESSES - 1].guesses;
      expect(test.mock.calls.map(([x]) => x)).toEqual(final.map((g) => g.setting));
      expect(new Set(final.map((g) => g.setting)).size).toBe(GUESSES);
      expect(final[0].setting).toBe(50);
      run.slice(0, -1).forEach((step, i) => expect(step.next?.setting).toBe(final[i + 1].setting));

      // A curve that differs everywhere else must lead to the very same game.
      const known = new Map(final.map((g) => [g.setting, g.score]));
      expect(runAlgorithm((x) => known.get(x) ?? 1000)).toEqual(run);
    }
  });
});

it('calls a tie within 1 point', () => {
  const at = (score: number) => [{ setting: 1, score }];
  expect([winner(at(90), at(91)), winner(at(90), at(92)), winner(at(92), at(90))]).toEqual(['tie', 'algorithm', 'you']);
});
