import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  LAYERS, LINE, SEEING, SIDE, SIDES, best, frameOf, link, neuronId, readWeights, think, trace,
  type Point, type Thought, type Trace,
} from '@/lib/brain';
import { Button, Caption } from './controls';
import { ease, fit, position, stageClass, startLoop, type Loop } from './stage';

type Net = ReturnType<typeof readWeights>;
interface Notes { names: string[]; peaks: number[][]; examples: { name: string; drawings: [number[], number[]][][] }[] }
interface Neuron { layer: number; n: number }

// Where the drawing comes from. draw ⇄ camera; asking and refused lead back to draw
type Source = 'draw' | 'asking' | 'camera' | 'refused';

const PAD = 280; // the pad's own units, whatever its size on screen
const WIRES = 7; // neurons per layer whose links are drawn
const GAP = 1.05; // space between layers, in tiles
const TOTAL = LAYERS.slice(0, SEEING).reduce((a, b) => a + b, 0);

type Rgb = [number, number, number];
/** The page's own ink and paper, so the piece follows light and dark mode. */
function themeOf(canvas: HTMLElement): { ink: Rgb; paper: Rgb } {
  const { color, backgroundColor } = getComputedStyle(canvas);
  const read = (text: string) => (text.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number) as Rgb;
  return { ink: read(color), paper: read(backgroundColor) };
}
/** How a neuron looks from 0, almost paper, to 1, full ink. */
const shade = (v: number, { ink, paper }: { ink: Rgb; paper: Rgb }): Rgb => {
  const t = 0.05 + 0.95 * Math.min(1, Math.max(0, v)) ** 0.8;
  return paper.map((p, i) => p + (ink[i] - p) * t) as Rgb;
};

/** The strokes as the network sees them: a 28 × 28 picture, 0 to 1. */
function toPixels(strokes: Point[][], canvas: HTMLCanvasElement): Float32Array {
  canvas.width = canvas.height = SIDE;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  if (!strokes.length) return new Float32Array(SIDE * SIDE);
  const { scale, x, y } = frameOf(strokes);
  ctx.lineWidth = LINE;
  ctx.lineCap = ctx.lineJoin = 'round';
  ctx.strokeStyle = 'white';
  for (const s of strokes) {
    ctx.beginPath();
    s.forEach((p) => ctx.lineTo(p.x * scale + x, p.y * scale + y));
    if (s.length === 1) ctx.lineTo(s[0].x * scale + x + 0.01, s[0].y * scale + y);
    ctx.stroke();
  }
  const { data } = ctx.getImageData(0, 0, SIDE, SIDE);
  return Float32Array.from({ length: SIDE * SIDE }, (_, i) => data[i * 4 + 3] / 255);
}

/** Finds dark lines on lighter paper in a camera picture. Returns the ink, side × side, 0 or 1. */
function findInk(rgba: Uint8ClampedArray, side: number): Uint8Array {
  // Compare each spot with the average around it, so shadows on the paper do not count as ink.
  const sums = new Float64Array((side + 1) ** 2);
  const gray = new Float32Array(side * side);
  for (let y = 0; y < side; y++) {
    let row = 0;
    for (let x = 0; x < side; x++) {
      const i = y * side + x;
      gray[i] = 0.3 * rgba[4 * i] + 0.59 * rgba[4 * i + 1] + 0.11 * rgba[4 * i + 2];
      row += gray[i];
      sums[(y + 1) * (side + 1) + x + 1] = sums[y * (side + 1) + x + 1] + row;
    }
  }
  const r = Math.round(side / 11);
  const ink = new Uint8Array(side * side);
  for (let y = 0; y < side; y++) for (let x = 0; x < side; x++) {
    const [x0, x1, y0, y1] = [Math.max(0, x - r), Math.min(side, x + r), Math.max(0, y - r), Math.min(side, y + r)];
    const mean = (sums[y1 * (side + 1) + x1] - sums[y0 * (side + 1) + x1] - sums[y1 * (side + 1) + x0] + sums[y0 * (side + 1) + x0]) / ((x1 - x0) * (y1 - y0));
    ink[y * side + x] = Number(gray[y * side + x] < mean * 0.8 - 6);
  }
  // Keep connected patches that are long enough to be a line. Drop those that run off the
  // picture: they are the edge of the paper, or whatever is behind it.
  const seen = new Uint8Array(ink.length);
  for (let start = 0; start < ink.length; start++) {
    if (!ink[start] || seen[start]) continue;
    const patch = [start];
    seen[start] = 1;
    let [left, right, top, bottom] = [side, 0, side, 0];
    for (let k = 0; k < patch.length; k++) {
      const [px, py] = [patch[k] % side, Math.floor(patch[k] / side)];
      [left, right, top, bottom] = [Math.min(left, px), Math.max(right, px), Math.min(top, py), Math.max(bottom, py)];
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const [nx, ny] = [px + dx, py + dy];
        const at = ny * side + nx;
        if (nx < 0 || ny < 0 || nx >= side || ny >= side || !ink[at] || seen[at]) continue;
        seen[at] = 1;
        patch.push(at);
      }
    }
    const cutOff = left === 0 || top === 0 || right === side - 1 || bottom === side - 1;
    if (cutOff || Math.max(right - left, bottom - top) < side * 0.05) patch.forEach((at) => { ink[at] = 0; });
  }
  return ink;
}

/** The ink, cropped, centered and with lines as thick as in the training pictures. */
function inkToPixels(ink: Uint8Array, side: number): Float32Array {
  const at: Point[] = [];
  ink.forEach((v, i) => { if (v) at.push({ x: i % side, y: Math.floor(i / side) }); });
  const out = new Float32Array(SIDE * SIDE);
  if (at.length < 12) return out;
  const { scale, x, y } = frameOf([at.reduce((c, p) => [
    { x: Math.min(c[0].x, p.x), y: Math.min(c[0].y, p.y) }, { x: Math.max(c[1].x, p.x), y: Math.max(c[1].y, p.y) },
  ], [at[0], at[0]])]);
  // Each inked spot reaches half a line, so a thin pen and a thick marker look alike.
  for (const p of at) {
    const [cx, cy] = [p.x * scale + x, p.y * scale + y];
    for (let v = Math.max(0, Math.floor(cy - 1)); v <= Math.min(SIDE - 1, cy + 1); v++) {
      for (let u = Math.max(0, Math.floor(cx - 1)); u <= Math.min(SIDE - 1, cx + 1); u++) {
        out[v * SIDE + u] = Math.max(out[v * SIDE + u], Math.min(1, 1.25 - Math.hypot(u + 0.5 - cx, v + 0.5 - cy)));
      }
    }
  }
  return out;
}

interface Layout { tile: number; at: (layer: number, n: number) => { x: number; y: number; size: number } }
/** Layers run left to right on a wide screen and top to bottom on a narrow one. */
function layoutFor(w: number, h: number): Layout {
  const wide = w > h;
  const deep = [1, 1, 2, 2, 4, 4, 2]; // tiles each layer is deep, 16 across
  const depth = deep.reduce((a, b) => a + b, 0) + GAP * 6;
  const [along, across] = wide ? [w, h] : [h, w];
  const tile = Math.min((along - 8) / depth, (across - 8) / 16);
  // Spread out over the space that is left.
  const gap = Math.min(GAP * tile * 2.4, (along - 8 - deep.reduce((a, b) => a + b, 0) * tile) / 6);
  const used = deep.reduce((a, b) => a + b, 0) * tile + gap * 6;
  const starts = deep.map((_, l) => (along - used) / 2 + deep.slice(0, l).reduce((a, b) => a + b * tile + gap, 0));
  const side = (across - 16 * tile) / 2;
  return {
    tile,
    at: (layer, n) => {
      const small = layer === SEEING ? tile / 4 : tile; // the 512 are dots, four to a tile
      const row = layer === SEEING ? 64 : 16;
      const a = starts[layer] + Math.floor(n / row) * small;
      const b = side + (n % row) * small;
      return { x: wide ? a : b, y: wide ? b : a, size: small };
    },
  };
}

const describe = ({ layer, n }: Neuron) => (layer === SEEING ? `Neuron ${n + 1} of the last hidden layer` : `Layer ${layer + 1}, neuron ${n + 1}`);

function Brain({ net, notes }: { net: Net; notes: Notes }) {
  const padRef = useRef<HTMLCanvasElement>(null);
  const brainRef = useRef<HTMLCanvasElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const loop = useRef<Loop | null>(null);
  const [source, setSource] = useState<Source>('draw');
  const [off, setOff] = useState<ReadonlySet<number>>(new Set());
  const [over, setOver] = useState<Neuron | null>(null);
  const [asked, setAsked] = useState<number | null>(null); // an answer the visitor points at
  const [thought, setThought] = useState<Thought | null>(null);
  const [whole, setWhole] = useState<number | null>(null); // what the undamaged network says
  const small = useMemo(() => document.createElement('canvas'), []);
  const strokes = useRef<Point[][]>([]);
  const seenInk = useRef<{ cells: Uint8Array; side: number } | null>(null);
  const show = useRef<{ thought: Thought | null; trace: Trace | null; over: Neuron | null; asked: number | null; wires: [Neuron, Neuron, number][] }>({ thought: null, trace: null, over: null, asked: null, wires: [] });
  const offRef = useRef(off);
  const playing = useRef(0);
  const [example, setExample] = useState(0);

  const consider = useCallback((pixels: Float32Array) => {
    const blank = pixels.every((v) => v === 0);
    const next = blank ? null : think(net, pixels, offRef.current);
    setThought(next);
    setWhole(next && offRef.current.size ? best(think(net, pixels).chances, 1)[0] : null);
  }, [net]);
  const last = useRef(new Float32Array(SIDE * SIDE));
  const redraw = useCallback(() => {
    last.current = toPixels(strokes.current, small);
    consider(last.current);
  }, [consider, small]);

  // Follow the answer back and pick the strongest links, whenever the thought or the question changes.
  const winner = thought ? best(thought.chances, 1)[0] : null;
  useEffect(() => {
    const s = show.current;
    Object.assign(s, { thought, over, asked });
    if (thought) {
      s.trace = trace(net, thought, asked ?? best(thought.chances, 1)[0]);
      const { credit } = s.trace;
      const strong = credit.map((c) => best(c, WIRES).filter((n) => c[n] > 0));
      s.wires = strong.slice(0, SEEING).flatMap((from, layer) => {
        const links = from.flatMap((a) => strong[layer + 1].map((b): [Neuron, Neuron, number] => [{ layer, n: a }, { layer: layer + 1, n: b }, link(net, thought, s.trace!, layer, a, b)]));
        const top = Math.max(1e-6, ...links.map(([, , v]) => v));
        return links.filter(([, , v]) => v > 0.12 * top).map(([a, b, v]): [Neuron, Neuron, number] => [a, b, v / top]);
      });
    } else Object.assign(s, { trace: null, wires: [] });
    loop.current?.wake();
  }, [net, thought, over, asked]);

  useEffect(() => {
    offRef.current = off;
    consider(last.current);
  }, [off, consider]);

  // Draw a real doodle, stroke by stroke, so the network can be seen changing its mind.
  const perform = useCallback((which: number) => {
    const run = ++playing.current;
    const { drawings } = notes.examples[which % notes.examples.length];
    const drawing = drawings[Math.floor(which / notes.examples.length) % drawings.length];
    const [w, h] = [0, 1].map((k) => Math.max(...drawing.flatMap((s) => s[k])));
    const place = (s: [number[], number[]]) => s[0].map((x, i) => ({ x: PAD / 2 + (x - w / 2) * 0.86, y: PAD / 2 + (s[1][i] - h / 2) * 0.86 }));
    const all = drawing.map(place);
    const total = all.flat().length;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      strokes.current = all;
      return redraw();
    }
    let shown = 0;
    const step = () => {
      if (playing.current !== run) return;
      shown += Math.max(1, total / 45);
      let left = shown;
      strokes.current = all.flatMap((s) => {
        const part = s.slice(0, Math.max(0, Math.ceil(left)));
        left -= s.length;
        return part.length ? [part] : [];
      });
      redraw();
      if (shown < total) setTimeout(step, 55);
    };
    step();
  }, [notes, redraw]);
  useEffect(() => {
    perform(0);
    const run = playing;
    return () => { run.current++; };
  }, [perform]);

  // Everything drawn on the two canvases.
  useEffect(() => {
    const pad = padRef.current!;
    const brain = brainRef.current!;
    const shown = LAYERS.map((count, l) => new Float32Array(l < SEEING ? count * SIDES[l] ** 2 : count));
    const sheets = LAYERS.slice(0, SEEING).map((count, l) => {
      const c = document.createElement('canvas');
      Object.assign(c, { width: SIDES[l] * count, height: SIDES[l] });
      return { c, ctx: c.getContext('2d')!, image: new ImageData(SIDES[l] * count, SIDES[l]) };
    });
    const heatmap = document.createElement('canvas');
    let lines = 0;
    const theme = themeOf(brain);
    const ink = (alpha: number) => `rgb(${theme.ink.join(' ')} / ${alpha})`;
    const shades = new Uint8ClampedArray(256 * 3);
    for (let i = 0; i < 256; i++) shades.set(shade(i / 255, theme), i * 3);

    const paintPad = () => {
      const { w, dpr } = fit(pad);
      const ctx = pad.getContext('2d')!;
      const k = (w / PAD) * dpr;
      ctx.setTransform(k, 0, 0, k, 0, 0);
      ctx.clearRect(0, 0, PAD, PAD);
      const s = show.current;
      const video = videoRef.current;
      const camera = seenInk.current;
      // With a neuron or an answer in question, the drawing steps back and only what matters stays strong.
      const asking = Boolean(s.thought && (s.over ? s.over.layer < SEEING : s.asked !== null));
      const strength = asking ? 0.28 : 1;
      if (camera && video) {
        ctx.fillStyle = `rgb(${theme.paper.join(' ')})`;
        ctx.fillRect(0, 0, PAD, PAD);
        ctx.globalAlpha = 0.35;
        const cut = Math.min(video.videoWidth, video.videoHeight);
        ctx.drawImage(video, (video.videoWidth - cut) / 2, (video.videoHeight - cut) / 2, cut, cut, 0, 0, PAD, PAD);
        ctx.globalAlpha = 1;
        // The portfolio is black and white, so the camera is too.
        ctx.globalCompositeOperation = 'saturation';
        ctx.fillStyle = 'black';
        ctx.fillRect(0, 0, PAD, PAD);
        ctx.globalCompositeOperation = 'source-over';
        const cell = PAD / camera.side;
        ctx.fillStyle = ink(strength);
        camera.cells.forEach((v, i) => { if (v) ctx.fillRect((i % camera.side) * cell, Math.floor(i / camera.side) * cell, cell, cell); });
      } else {
        ctx.lineCap = ctx.lineJoin = 'round';
        ctx.lineWidth = 7;
        ctx.strokeStyle = ink(strength);
        for (const line of strokes.current) {
          ctx.beginPath();
          line.forEach((p) => ctx.lineTo(p.x, p.y));
          if (line.length === 1) ctx.lineTo(line[0].x + 0.1, line[0].y);
          ctx.stroke();
        }
      }
      if (!s.thought || !asking) return;
      // Bring out the part of the drawing behind the neuron or the answer.
      let map: Float32Array;
      let side = SIDE;
      if (s.over && s.over.layer < SEEING) {
        const { layer, n } = s.over;
        side = SIDES[layer];
        map = Float32Array.from({ length: side * side }, (_, i) => Math.min(1, s.thought!.activity[layer][i * LAYERS[layer] + n] / notes.peaks[layer][n]));
      } else if (s.asked !== null && s.trace) {
        const top = Math.max(1e-6, ...s.trace.pull[0]);
        map = s.trace.pull[0].map((v) => Math.max(0, v / top));
      } else return;
      Object.assign(heatmap, { width: side, height: side });
      const image = new ImageData(side, side);
      map.forEach((v, i) => image.data.set([...theme.ink, 255 * v], i * 4));
      heatmap.getContext('2d')!.putImageData(image, 0, 0);
      // The 28 × 28 picture is centered on the drawing, so undo that.
      const boundary = camera ? null : frameOf(strokes.current);
      const inkFrame = camera && (() => {
        const at: Point[] = [];
        camera.cells.forEach((v, i) => { if (v) at.push({ x: i % camera.side, y: Math.floor(i / camera.side) }); });
        if (!at.length) return null;
        const xs = at.map((p) => p.x);
        const ys = at.map((p) => p.y);
        const f = frameOf([[{ x: xs.reduce((a, b) => Math.min(a, b)), y: ys.reduce((a, b) => Math.min(a, b)) }, { x: xs.reduce((a, b) => Math.max(a, b)), y: ys.reduce((a, b) => Math.max(a, b)) }]]);
        const cell = PAD / camera.side;
        return { scale: f.scale / cell, x: f.x, y: f.y };
      })();
      const f = boundary ?? inkFrame;
      if (!f) return;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(heatmap, -f.x / f.scale, -f.y / f.scale, SIDE / f.scale, SIDE / f.scale);
    };

    const paintBrain = (dt: number): boolean => {
      const { w, h, dpr } = fit(brain);
      if (!w) return false;
      const ctx = brain.getContext('2d')!;
      const { tile, at } = layoutFor(w, h);
      const s = show.current;
      let moving = false;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      ctx.imageSmoothingEnabled = false;
      sheets.forEach(({ c, ctx: sheet, image }, l) => {
        const count = LAYERS[l];
        const side = SIDES[l];
        const goal = s.thought?.activity[l];
        // Later layers follow more slowly, so a change runs through the network like a wave.
        const speed = 26 - 3 * l;
        for (let i = 0; i < shown[l].length; i++) {
          const n = i % count;
          const to = goal ? goal[i] / notes.peaks[l][n] : 0;
          shown[l][i] = ease(shown[l][i], to, dt, speed);
          if (Math.abs(shown[l][i] - to) > 0.01) moving = true;
          const cell = (i - n) / count;
          const px = ((cell / side | 0) * side * count + n * side + (cell % side)) * 4;
          const g = Math.min(255, Math.max(0, shown[l][i] * 255)) | 0;
          image.data[px] = shades[g * 3];
          image.data[px + 1] = shades[g * 3 + 1];
          image.data[px + 2] = shades[g * 3 + 2];
          image.data[px + 3] = 255;
        }
        sheet.putImageData(image, 0, 0);
        for (let n = 0; n < count; n++) {
          const p = at(l, n);
          const inset = Math.max(1, tile * 0.05);
          const isOff = offRef.current.has(neuronId(l, n));
          if (!isOff) ctx.drawImage(c, n * side, 0, side, side, p.x + inset, p.y + inset, p.size - 2 * inset, p.size - 2 * inset);
          else {
            ctx.strokeStyle = ink(0.5);
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.moveTo(p.x + p.size * 0.3, p.y + p.size * 0.3);
            ctx.lineTo(p.x + p.size * 0.7, p.y + p.size * 0.7);
            ctx.moveTo(p.x + p.size * 0.7, p.y + p.size * 0.3);
            ctx.lineTo(p.x + p.size * 0.3, p.y + p.size * 0.7);
            ctx.stroke();
          }
        }
      });
      for (let n = 0; n < LAYERS[SEEING]; n++) {
        const to = Math.abs(s.thought?.activity[SEEING][n] ?? 0);
        shown[SEEING][n] = ease(shown[SEEING][n], to, dt, 7);
        if (Math.abs(shown[SEEING][n] - to) > 0.01) moving = true;
        const p = at(SEEING, n);
        ctx.fillStyle = offRef.current.has(neuronId(SEEING, n)) ? 'transparent' : `rgb(${shade(shown[SEEING][n] ** 1.6, theme).map(Math.round).join(' ')})`;
        ctx.beginPath();
        ctx.arc(p.x + p.size / 2, p.y + p.size / 2, p.size * 0.34, 0, 7);
        ctx.fill();
      }
      // The links that carried the answer.
      lines = ease(lines, s.wires.length ? 1 : 0, dt, 6);
      if (Math.abs(lines - Number(s.wires.length > 0)) > 0.01) moving = true;
      for (const [a, b, v] of s.wires) {
        const mine = s.over && [a, b].some((q) => q.layer === s.over!.layer && q.n === s.over!.n);
        if (s.over && !mine) continue;
        const [p, q] = [at(a.layer, a.n), at(b.layer, b.n)];
        const [x0, y0, x1, y1] = [p.x + p.size / 2, p.y + p.size / 2, q.x + q.size / 2, q.y + q.size / 2];
        ctx.strokeStyle = ink((0.08 + 0.5 * v) * lines);
        ctx.lineWidth = 0.8 + 1.8 * v;
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        if (w > h) ctx.bezierCurveTo((x0 + x1) / 2, y0, (x0 + x1) / 2, y1, x1, y1);
        else ctx.bezierCurveTo(x0, (y0 + y1) / 2, x1, (y0 + y1) / 2, x1, y1);
        ctx.stroke();
      }
      if (s.over) {
        const p = at(s.over.layer, s.over.n);
        ctx.strokeStyle = ink(1);
        ctx.lineWidth = 2;
        ctx.strokeRect(p.x, p.y, p.size, p.size);
      }
      return moving;
    };

    const l = startLoop((dt) => {
      paintPad();
      return paintBrain(dt);
    }, 150);
    loop.current = l;
    const size = new ResizeObserver(l.wake);
    size.observe(pad);
    size.observe(brain);
    l.wake();
    return () => {
      l.stop();
      size.disconnect();
    };
  }, [notes]);

  // Drawing on the pad.
  useEffect(() => {
    const pad = padRef.current!;
    let drawing = false;
    let queued = 0;
    const at = (e: PointerEvent) => {
      const p = position(pad, e);
      return { x: (p.x / pad.clientWidth) * PAD, y: (p.y / pad.clientHeight) * PAD };
    };
    const later = () => {
      loop.current?.wake();
      queued ||= requestAnimationFrame(() => {
        queued = 0;
        redraw();
      });
    };
    const onDown = (e: PointerEvent) => {
      if (seenInk.current) return;
      playing.current++; // stop a doodle that is being drawn
      pad.setPointerCapture(e.pointerId);
      drawing = true;
      strokes.current = [...strokes.current, [at(e)]];
      later();
    };
    const onMove = (e: PointerEvent) => {
      if (!drawing) return;
      const line = strokes.current[strokes.current.length - 1];
      const p = at(e);
      if (Math.hypot(p.x - line[line.length - 1].x, p.y - line[line.length - 1].y) < 2) return;
      line.push(p);
      later();
    };
    const onUp = () => { drawing = false; };
    pad.addEventListener('pointerdown', onDown);
    pad.addEventListener('pointermove', onMove);
    pad.addEventListener('pointerup', onUp);
    pad.addEventListener('pointercancel', onUp);
    return () => {
      cancelAnimationFrame(queued);
      pad.removeEventListener('pointerdown', onDown);
      pad.removeEventListener('pointermove', onMove);
      pad.removeEventListener('pointerup', onUp);
      pad.removeEventListener('pointercancel', onUp);
    };
  }, [redraw]);

  // Pointing at neurons and switching them.
  const flip = ({ layer, n }: Neuron) => setOff((old) => {
    const next = new Set(old);
    if (!next.delete(neuronId(layer, n))) next.add(neuronId(layer, n));
    return next;
  });
  const neuronAt = (e: React.PointerEvent<HTMLCanvasElement>): Neuron | null => {
    const canvas = e.currentTarget;
    const p = position(canvas, e.nativeEvent);
    const { at } = layoutFor(canvas.clientWidth, canvas.clientHeight);
    for (let layer = 0; layer < LAYERS.length; layer++) for (let n = 0; n < LAYERS[layer]; n++) {
      const t = at(layer, n);
      if (p.x >= t.x && p.x < t.x + t.size && p.y >= t.y && p.y < t.y + t.size) return { layer, n };
    }
    return null;
  };
  const point = (next: Neuron | null) => setOver((old) => (old?.layer === next?.layer && old?.n === next?.n ? old : next));
  const onKey = (e: React.KeyboardEvent) => {
    const from = over ?? { layer: 0, n: 0 };
    const step = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[e.key];
    if (step) {
      const layer = Math.min(SEEING, Math.max(0, from.layer + step[0]));
      point({ layer, n: Math.min(LAYERS[layer] - 1, Math.max(0, from.n + step[1])) });
    } else if (e.key === 'Enter' || e.key === ' ') flip(from);
    else return;
    e.preventDefault();
  };

  // The camera. Pictures are read here and never stored or sent.
  useEffect(() => {
    if (source !== 'asking' && source !== 'camera') return;
    let stream: MediaStream | null = null;
    let timer = 0;
    let gone = false;
    const video = videoRef.current!;
    const side = 160;
    const frame = document.createElement('canvas');
    frame.width = frame.height = side;
    const ctx = frame.getContext('2d', { willReadFrequently: true })!;
    const read = () => {
      const cut = Math.min(video.videoWidth, video.videoHeight);
      if (cut) {
        ctx.drawImage(video, (video.videoWidth - cut) / 2, (video.videoHeight - cut) / 2, cut, cut, 0, 0, side, side);
        const cells = findInk(ctx.getImageData(0, 0, side, side).data, side);
        seenInk.current = { cells, side };
        last.current = inkToPixels(cells, side);
        consider(last.current);
      }
      timer = window.setTimeout(read, 160);
    };
    if (source === 'asking') {
      (navigator.mediaDevices?.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 640 } } }) ?? Promise.reject(new Error('no camera')))
        .then(async (s) => {
          // Closed or switched while the camera was starting: turn it off again.
          const stop = () => { s.getTracks().forEach((t) => t.stop()); video.srcObject = null; };
          if (gone) return stop();
          video.srcObject = s;
          await video.play().catch((error) => { stop(); throw error; });
          if (gone) return stop();
          playing.current++;
          setSource('camera');
        })
        .catch(() => !gone && setSource('refused'));
    } else {
      stream = video.srcObject as MediaStream;
      read();
    }
    return () => {
      gone = true;
      clearTimeout(timer);
      if (source !== 'camera') return;
      stream?.getTracks().forEach((t) => t.stop());
      video.srcObject = null;
      seenInk.current = null;
    };
  }, [source, consider]);

  const clear = () => {
    playing.current++;
    strokes.current = [];
    setSource('draw');
    redraw();
  };
  const breakMore = () => setOff((old) => {
    const left = Array.from({ length: SEEING }, (_, l) => Array.from({ length: LAYERS[l] }, (_, n) => neuronId(l, n))).flat().filter((id) => !old.has(id));
    const next = new Set(old);
    for (let k = 0; k < 10 && left.length; k++) next.add(left.splice(Math.floor(Math.random() * left.length), 1)[0]);
    return next;
  });

  const answers = thought ? best(thought.chances, 5) : [];
  const sure = thought && winner !== null ? thought.chances[winner] : 0;
  const seen = [...off].filter((id) => id < 6000).length;
  const name = (a: number) => `“${notes.names[a]}”`;
  const verdict = !thought || winner === null
    ? (source === 'camera' ? 'Hold a drawing with dark lines on light paper up to the camera.' : 'Draw something, and watch it think.')
    : whole !== null && whole !== winner
      ? `With ${off.size} neurons off it sees ${name(winner)}. Undamaged, it would say ${name(whole)}.`
      : off.size
        ? `${off.size} neurons off, and it still sees ${name(winner)}.`
        : sure > 0.6 ? `It sees ${name(winner)}.` : sure > 0.25 ? `Maybe ${name(winner)}?` : 'It is not sure yet.';
  const detail = over
    ? `${describe(over)}${off.has(neuronId(over.layer, over.n)) ? ' is off. Click to switch it on.' : over.layer < SEEING ? ' lights up where it finds its pattern. Click to switch it off.' : ' combines what the others saw. Click to switch it off.'}`
    : source === 'refused' ? 'The camera is not available here. You can still draw.' : 'Point at a neuron to see what it looks at. Click it to switch it off.';

  return (
    <>
      <video ref={videoRef} muted playsInline className="hidden" />
      <div className="grid min-h-0 flex-1 grid-cols-[9.5rem_minmax(0,1fr)] grid-rows-[auto_minmax(0,1fr)] gap-3 lg:grid-cols-[16rem_minmax(0,1fr)_12rem] lg:grid-rows-1">
        <div className="self-center">
          <canvas
            ref={padRef}
            tabIndex={0}
            role="img"
            aria-label={source === 'camera' ? 'Camera view' : 'Drawing pad. Draw with a mouse or finger, or press Show a doodle.'}
            className={`${stageClass} aspect-square w-full bg-foreground/[0.06] text-foreground ${source === 'camera' ? '' : 'cursor-crosshair'}`}
          />
        </div>
        <ol aria-label="What it sees, most likely first" className="flex flex-col justify-center gap-1 lg:col-start-3 lg:row-start-1">
          {answers.map((a) => (
            <li key={a}>
              <button
                type="button"
                onPointerEnter={() => setAsked(a)}
                onPointerLeave={() => setAsked(null)}
                onFocus={() => setAsked(a)}
                onBlur={() => setAsked(null)}
                className="relative w-full overflow-hidden rounded-md px-2.5 py-1.5 text-left text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span aria-hidden className="absolute inset-y-0 left-0 rounded-md bg-foreground/15" style={{ width: `${Math.max(2, thought!.chances[a] * 100)}%` }} />
                <span className={`relative flex justify-between gap-2 ${a === winner ? 'font-semibold text-foreground' : 'text-muted-foreground'}`}>
                  <span className="truncate">{notes.names[a]}</span>
                  <span>{Math.round(thought!.chances[a] * 100)}%</span>
                </span>
              </button>
            </li>
          ))}
        </ol>
        <div className="relative col-span-2 min-h-0 lg:col-span-1 lg:col-start-2 lg:row-start-1">
          <canvas
            ref={brainRef}
            tabIndex={0}
            role="application"
            aria-label={`The network's neurons. Left and right change layer, up and down change neuron, Enter switches it on or off. ${over ? describe(over) : ''}`}
            onPointerMove={(e) => point(neuronAt(e))}
            onPointerLeave={() => point(null)}
            onPointerDown={(e) => { const n = neuronAt(e); if (n) { point(n); flip(n); } }}
            onKeyDown={onKey}
            onBlur={() => point(null)}
            className={`${stageClass} absolute inset-0 h-full w-full bg-background text-foreground ${over ? 'cursor-pointer' : ''}`}
          />
        </div>
      </div>
      <Caption
        note={<>
          {detail}<br />
          <a className="underline underline-offset-2" href="https://github.com/yining1023/doodleNet" target="_blank" rel="noopener noreferrer">DoodleNet</a> by Yining Shi, trained on <a className="underline underline-offset-2" href="https://github.com/googlecreativelab/quickdraw-dataset" target="_blank" rel="noopener noreferrer">Quick, Draw!</a> by Google (CC BY 4.0). It runs on your device, and camera pictures never leave it.
        </>}
        buttons={<>
          <Button onClick={() => { if (source !== 'draw') setSource('draw'); setExample(example + 1); perform(example + 1); }}>Show a doodle</Button>
          <Button onClick={clear}>Clear</Button>
          <Button pressed={source === 'camera'} onClick={() => { if (source === 'camera') clear(); else setSource('asking'); }}>Camera</Button>
          <Button disabled={seen >= TOTAL} onClick={breakMore}>Break 10 neurons</Button>
          {off.size > 0 && <Button onClick={() => setOff(new Set())}>Repair</Button>}
        </>}
      >
        <span aria-live="polite" className="text-lg font-semibold text-foreground">{verdict}</span>
      </Caption>
    </>
  );
}

export default function GlassBrain() {
  const [ready, setReady] = useState<{ net: Net; notes: Notes } | 'failed'>();
  useEffect(() => {
    const load = (file: string) => fetch(`${import.meta.env.BASE_URL}sketches/${file}`).then((r) => (r.ok ? r : Promise.reject(new Error(String(r.status)))));
    Promise.all([load('brain.bin').then((r) => r.arrayBuffer()), load('brain.json').then((r) => r.json())])
      .then(([file, notes]) => setReady({ net: readWeights(file), notes }), () => setReady('failed'));
  }, []);
  if (ready === 'failed') return <p role="alert" className="text-sm text-muted-foreground">The network could not load. Close this and try again.</p>;
  return ready ? <Brain {...ready} /> : <p className="text-sm text-muted-foreground">Waking the network…</p>;
}
