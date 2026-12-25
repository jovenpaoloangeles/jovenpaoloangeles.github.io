import { readFileSync } from 'node:fs';
import { describe, it, expect } from 'vitest';
import { LAYERS, SEEING, SIDE, best, frameOf, link, neuronId, readWeights, think, trace } from './brain';
import drawings from './brain.fixture.json'; // answers from the original network, worked out separately in Python

const bytes = readFileSync('public/sketches/brain.bin');
const net = readWeights(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length) as ArrayBuffer);
const { names, peaks, examples } = JSON.parse(readFileSync('public/sketches/brain.json', 'utf8'));
const pixels = (text: string) => Float32Array.from(atob(text), (c) => c.charCodeAt(0) / 255);

describe('think', () => {
  it.each(drawings)('sees the $name as the original network does', ({ pixels: text, top, sums }) => {
    const { chances, activity } = think(net, pixels(text));
    for (const [name, chance] of top as [string, number][]) expect(Math.abs(chances[names.indexOf(name)] - chance)).toBeLessThan(0.08);
    expect(names[best(chances, 1)[0]]).toBe(top[0][0]);
    sums.forEach((sum, l) => expect(Math.abs(activity[l].reduce((a, b) => a + b, 0) / sum - 1)).toBeLessThan(0.05));
  });

  it('keeps switched-off neurons silent and lets the rest carry on', () => {
    const off = new Set([neuronId(0, 3), neuronId(5, 10), neuronId(6, 100)]);
    const { activity } = think(net, pixels(drawings[0].pixels), off);
    expect(activity[0].filter((_, i) => i % 16 === 3).every((v) => v === 0)).toBe(true);
    expect(activity[5].filter((_, i) => i % 64 === 10).every((v) => v === 0)).toBe(true);
    expect(activity[6][100]).toBe(0);
    expect(activity[5].some((v) => v > 0)).toBe(true);
  });
});

describe('trace', () => {
  const input = pixels(drawings[1].pixels);
  const thought = think(net, input);
  const answer = best(thought.chances, 1)[0];
  const back = trace(net, thought, answer);

  it('predicts what a small change to the drawing does to the score', () => {
    // pull[0] is slope × input, so compare on the inked cells.
    for (const at of best(input, 12)) {
      const more = input.slice();
      more[at] += 1e-3;
      const slope = (think(net, more).scores[answer] - thought.scores[answer]) / 1e-3;
      expect(Math.abs(slope * input[at] - back.pull[0][at])).toBeLessThan(0.15);
    }
  });

  it('splits a neuron’s credit over the neurons that feed it', () => {
    for (const layer of [0, 1, 2, 4]) {
      const [target] = best(back.credit[layer + 1], 1);
      const parts = Array.from({ length: LAYERS[layer] }, (_, a) => link(net, thought, back, layer, a, target));
      const bias = net.biases[layer + 1][target];
      const pulls = back.pull[layer + 2].filter((_, i) => i % LAYERS[layer + 1] === target && thought.activity[layer + 1][i] > 0).reduce((a, b) => a + b, 0);
      expect(Math.abs(parts.reduce((a, b) => a + b, 0) + bias * pulls - back.credit[layer + 1][target])).toBeLessThan(1e-2);
    }
  });
});

it('has a name for each answer, a peak for each seeing neuron and drawings to show', () => {
  expect(names).toHaveLength(345);
  expect(peaks.map((p: number[]) => p.length)).toEqual(LAYERS.slice(0, SEEING));
  for (const { name, drawings: list } of examples) {
    expect(names).toContain(name);
    expect(list.length).toBeGreaterThan(0);
  }
});

it('frameOf centers a drawing with a border', () => {
  const { scale, x, y } = frameOf([[{ x: 100, y: 40 }, { x: 300, y: 140 }]]);
  expect(100 * scale + x).toBeCloseTo((24 / 304) * SIDE);
  expect(300 * scale + x).toBeCloseTo((280 / 304) * SIDE);
  expect(90 * scale + y).toBeCloseTo(SIDE / 2);
});
