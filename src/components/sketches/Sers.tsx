import { useEffect, useRef, useState } from 'react';
import {
  BANDS, MAX_BEADS, ORDERS, SHAPES, SHIFTS,
  clearance, enhancement, freeMolecule, gapBetween, intensity, moveBead, ramanCounts, solveField,
  type Bead, type Field, type Kind, type Point,
} from '@/lib/sers';
import { Button, Caption } from './controls';
import { ease, fit, position, stageClass, startLoop, useGpu, type Loop } from './stage';

const REST = 5000; // the detector keeps counting this long after the last move
const VIEW = { w: 230, h: 165 }; // nanometres that always fit
const START: { beads: Bead[]; molecule: Point } = {
  beads: [{ x: -46, y: 14, kind: 'sphere', turn: 0 }, { x: 40, y: 14, kind: 'sphere', turn: 0 }],
  molecule: { x: -6, y: -56 },
};
const KINDS = START.beads.map((b) => b.kind);
const FLOOR = 60; // the detector's scale never zooms in further than this many counts

/** Light from dark to hot, by log₁₀ of the intensity. */
const HEAT: readonly (readonly [at: number, r: number, g: number, b: number])[] = [
  [-1.5, 8, 6, 14], [0, 30, 14, 34], [0.8, 104, 20, 58], [1.8, 214, 52, 44], [2.8, 255, 156, 48], [4, 255, 244, 214],
];
function heat(level: number): [number, number, number] {
  const top = HEAT.findIndex(([at]) => at > level);
  if (top === 0) return [HEAT[0][1], HEAT[0][2], HEAT[0][3]];
  const [a, b] = top < 0 ? [HEAT[HEAT.length - 1], HEAT[HEAT.length - 1]] : [HEAT[top - 1], HEAT[top]];
  const t = a === b ? 0 : (level - a[0]) / (b[0] - a[0]);
  return [1, 2, 3].map((k) => a[k] + (b[k] - a[k]) * t) as [number, number, number];
}

interface View { w: number; h: number; dpr: number; /** pixels per nanometre */ scale: number }
type Renderer = (field: Field, view: View) => void;

const SHADER = /* wgsl */ `
struct Scene { size: vec2f, scale: f32, beads: f32, light: vec2f, pad: vec2f }
@group(0) @binding(0) var<uniform> scene: Scene;
struct Bead { at: vec2f, turned: vec2f, bend: vec2f, pad: vec2f }
@group(0) @binding(1) var<storage, read> beads: array<Bead>;
@group(0) @binding(2) var<storage, read> terms: array<vec4f>;

@vertex fn vertex_main(@builtin(vertex_index) v: u32) -> @builtin(position) vec4f {
  return vec4f(f32((v << 1u) & 2u) * 2 - 1, f32(v & 2u) * 2 - 1, 0, 1);
}
fn mul(a: vec2f, b: vec2f) -> vec2f { return vec2f(a.x * b.x - a.y * b.y, a.x * b.y + a.y * b.x); }
fn over(a: vec2f, b: vec2f) -> vec2f { return vec2f(a.x * b.x + a.y * b.y, a.y * b.x - a.x * b.y) / dot(b, b); }
fn heat(level: f32) -> vec3f {
  const at = array(${HEAT.map((h) => h[0].toFixed(2)).join(', ')});
  const color = array(${HEAT.map((h) => `vec3f(${h.slice(1).map((v) => (v / 255).toFixed(4)).join(', ')})`).join(', ')});
  var out = color[0];
  for (var i = 1; i < ${HEAT.length}; i++) {
    out = mix(out, color[i], clamp((level - at[i - 1]) / (at[i] - at[i - 1]), 0, 1));
  }
  return out;
}
// Where this pixel sits on a ball. A star is shaded as a ball that just holds its tips.
fn z_shade(from_middle: vec2f, size: f32, star: bool) -> vec2f { return from_middle / (size * select(1.0, 1.15, star)); }
@fragment fn fragment_main(@builtin(position) pixel: vec4f) -> @location(0) vec4f {
  let p = (pixel.xy - scene.size / 2) / scene.scale;
  var a = scene.light;
  var b = scene.light;
  var gold = 0.0;
  var shade = vec2f(0);
  for (var i = 0u; i < u32(scene.beads); i++) {
    let bead = beads[i];
    // The star unwrapped into a circle, as in unwrap().
    let z = over(p - bead.at, bead.turned);
    let size = length(z);
    var u = z;
    var slope = vec2f(1, 0);
    if (bead.bend.x > 0) {
      if (size < 1) { u = z / max(size, 1e-4); }
      if (size < 0.78) { u *= 0.9; }
      for (var k = 0; k < 7 && size >= 0.78; k++) {
        let v = over(vec2f(1, 0), u);
        let v2 = mul(v, v);
        let v5 = mul(mul(v2, v2), v);
        let v10 = mul(v5, v5);
        slope = vec2f(1, 0) - 4 * bead.bend.x * v5 - 9 * bead.bend.y * v10;
        u -= over(mul(u, vec2f(1, 0) + bead.bend.x * v5 + bead.bend.y * v10) - z, slope);
        let r = length(u);
        if (r < 0.9) { u = u / max(r, 1e-4) * 0.9; }
      }
      if (size >= 0.78) {
        let v = over(vec2f(1, 0), u);
        let v2 = mul(v, v);
        let v5 = mul(mul(v2, v2), v);
        if (length(mul(u, vec2f(1, 0) + bead.bend.x * v5 + bead.bend.y * mul(v5, v5)) - z) > 2e-3) { u = z / size * 0.9; }
      }
    }
    let r = length(u);
    let whole = mul(slope, bead.turned);
    let cover = clamp((1 - r) * length(whole) * scene.scale + 0.5, 0, 1);
    if (cover > gold) { gold = cover; shade = z_shade(p - bead.at, length(bead.turned), bead.bend.x > 0); }
    let w = u / max(r * r, max(r, 1e-4));
    var x = vec2f(0);
    var y = vec2f(0);
    for (var m = ${ORDERS - 1}; m >= 0; m--) {
      let t = terms[i * ${ORDERS}u + u32(m)];
      x = mul(x, w) + t.xy;
      y = mul(y, w) + t.zw;
    }
    let spread = mul(mul(w, w), over(vec2f(2, 0), vec2f(whole.x, -whole.y)));
    a += mul(x, spread);
    b += mul(y, spread);
  }
  let level = log2(max((dot(a, a) + dot(b, b)) / 2, 1e-6)) / log2(10.0);
  // A ball of gold, lit from the upper left.
  let height = sqrt(max(1 - dot(shade, shade), 0));
  let lit = clamp(dot(vec3f(shade, height), normalize(vec3f(-0.5, -0.6, 0.65))), 0, 1);
  let metal = mix(vec3f(0.36, 0.2, 0.04), vec3f(1.0, 0.78, 0.3), lit) + vec3f(1, 0.95, 0.8) * pow(lit, 24) * 0.6;
  return vec4f(mix(heat(level), metal, gold), 1);
}`;

function gpuRenderer(device: GPUDevice, canvas: HTMLCanvasElement): Renderer {
  const context = canvas.getContext('webgpu')!;
  const format = navigator.gpu.getPreferredCanvasFormat();
  context.configure({ device, format, alphaMode: 'opaque' });
  const module = device.createShaderModule({ code: SHADER });
  const pipeline = device.createRenderPipeline({
    layout: 'auto',
    vertex: { module, entryPoint: 'vertex_main' },
    fragment: { module, entryPoint: 'fragment_main', targets: [{ format }] },
  });
  const buffer = (size: number, usage: number) => device.createBuffer({ size, usage: usage | GPUBufferUsage.COPY_DST });
  const scene = buffer(32, GPUBufferUsage.UNIFORM);
  const beads = buffer(MAX_BEADS * 32, GPUBufferUsage.STORAGE);
  const terms = buffer(MAX_BEADS * ORDERS * 16, GPUBufferUsage.STORAGE);
  const bindings = device.createBindGroup({
    layout: pipeline.getBindGroupLayout(0),
    entries: [scene, beads, terms].map((b, binding) => ({ binding, resource: { buffer: b } })),
  });
  return (field, { dpr, scale }) => {
    device.queue.writeBuffer(scene, 0, new Float32Array([canvas.width, canvas.height, scale * dpr, field.beads.length, field.light.x, field.light.y, 0, 0]));
    device.queue.writeBuffer(beads, 0, new Float32Array(field.beads.flatMap((b) => {
      const { scale: s, c1, c2 } = SHAPES[b.kind];
      return [b.x, b.y, s * Math.cos(b.turn), s * Math.sin(b.turn), c1, c2, 0, 0];
    })));
    device.queue.writeBuffer(terms, 0, field.terms);
    const encoder = device.createCommandEncoder();
    const pass = encoder.beginRenderPass({ colorAttachments: [{ view: context.getCurrentTexture().createView(), loadOp: 'clear', storeOp: 'store' }] });
    pass.setPipeline(pipeline);
    pass.setBindGroup(0, bindings);
    pass.draw(3);
    pass.end();
    device.queue.submit([encoder.finish()]);
  };
}

/** The same picture without the graphics card: the light at a coarser grain, the gold sharp. */
function canvasRenderer(canvas: HTMLCanvasElement): Renderer {
  const ctx = canvas.getContext('2d')!;
  const small = document.createElement('canvas');
  return (field, { w, h, dpr, scale }) => {
    const grain = 4 + field.beads.length; // coarser with more to add up
    const cols = Math.ceil(w / grain);
    const rows = Math.ceil(h / grain);
    Object.assign(small, { width: cols, height: rows });
    const image = new ImageData(cols, rows);
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const x = ((c + 0.5) * grain - w / 2) / scale;
        const y = ((r + 0.5) * grain - h / 2) / scale;
        image.data.set([...heat(Math.log10(Math.max(1e-6, intensity(field, x, y)))), 255], (r * cols + c) * 4);
      }
    }
    small.getContext('2d')!.putImageData(image, 0, 0);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(small, 0, 0, cols * grain, rows * grain);
    for (const b of field.beads) {
      const x = w / 2 + b.x * scale;
      const y = h / 2 + b.y * scale;
      const r = SHAPES[b.kind].scale * scale;
      const metal = ctx.createRadialGradient(x - r * 0.4, y - r * 0.45, r * 0.05, x, y, r);
      metal.addColorStop(0, 'rgb(255 240 200)');
      metal.addColorStop(0.25, 'rgb(248 198 84)');
      metal.addColorStop(1, 'rgb(104 60 14)');
      ctx.fillStyle = metal;
      tracePath(ctx, b, x, y, scale);
      ctx.fill();
    }
  };
}

/** The outline of a bead with its middle at x, y on screen. */
function tracePath(ctx: CanvasRenderingContext2D, bead: Bead, x: number, y: number, scale: number, grow = 0) {
  const { scale: size, c1, c2 } = SHAPES[bead.kind];
  ctx.beginPath();
  for (let k = 0; k < 120; k++) {
    const a = (k / 120) * 2 * Math.PI;
    const px = Math.cos(a) + c1 * Math.cos(4 * a) + c2 * Math.cos(9 * a);
    const py = Math.sin(a) - c1 * Math.sin(4 * a) - c2 * Math.sin(9 * a);
    const s = size * scale + grow;
    ctx.lineTo(x + s * (px * Math.cos(bead.turn) - py * Math.sin(bead.turn)), y + s * (px * Math.sin(bead.turn) + py * Math.cos(bead.turn)));
  }
  ctx.closePath();
}

const POWERS = '⁰¹²³⁴⁵⁶⁷⁸⁹';
/** 5.6 × 10⁶, or a plain number when it is small. */
function readable(n: number): string {
  if (n < 1000) return n < 10 ? n.toFixed(1) : String(Math.round(n));
  const power = Math.floor(Math.log10(n));
  return `${(n / 10 ** power).toFixed(1)} × 10${[...String(power)].map((d) => POWERS[Number(d)]).join('')}`;
}

function drawSpectrum(canvas: HTMLCanvasElement, counts: number[], top: number) {
  const { w, h, dpr } = fit(canvas);
  const ctx = canvas.getContext('2d')!;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  const box = { left: 14, right: w - 14, top: 46, bottom: h - 38 };
  const x = (shift: number) => box.left + ((shift - SHIFTS.from) / (SHIFTS.to - SHIFTS.from)) * (box.right - box.left);
  const y = (n: number) => box.bottom - (Math.min(n, top * 1.12) / top) * (box.bottom - box.top);
  ctx.font = '12px "Geist Variable", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.strokeStyle = 'rgb(255 255 255 / 0.12)';
  ctx.fillStyle = 'rgb(255 255 255 / 0.65)';
  ctx.lineWidth = 1;
  for (let s = 600; s <= 1800; s += w < 420 ? 400 : 200) {
    ctx.beginPath();
    ctx.moveTo(x(s), box.top);
    ctx.lineTo(x(s), box.bottom);
    ctx.stroke();
    ctx.fillText(String(s), Math.min(x(s), w - 18), box.bottom + 16);
  }
  ctx.fillText('Raman shift (cm⁻¹)', w / 2, h - 4);
  ctx.textAlign = 'left';
  ctx.fillStyle = 'white';
  ctx.font = '600 14px "Geist Variable", system-ui, sans-serif';
  ctx.fillText('Raman spectrum', box.left, 18);
  ctx.fillStyle = 'rgb(255 255 255 / 0.65)';
  ctx.font = '12px "Geist Variable", system-ui, sans-serif';
  ctx.fillText(`Full height: ${readable(top)} counts`, box.left, 36);

  ctx.beginPath();
  counts.forEach((n, i) => ctx.lineTo(x(SHIFTS.from + i * SHIFTS.step), y(n)));
  ctx.strokeStyle = 'rgb(127 231 255)';
  ctx.lineWidth = 1.5;
  ctx.lineJoin = 'round';
  ctx.stroke();
  ctx.lineTo(box.right, box.bottom);
  ctx.lineTo(box.left, box.bottom);
  ctx.fillStyle = 'rgb(127 231 255 / 0.14)';
  ctx.fill();
  // Name the tall bands once they stand clear of the noise.
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgb(200 244 255)';
  for (const [shift, height] of BANDS) {
    const n = counts[(shift - SHIFTS.from) / SHIFTS.step | 0];
    if (height >= 0.6 && n > 0.3 * top && n > 45) ctx.fillText(String(shift), x(shift), y(n) - 6);
  }
}

/** What the visitor can move: the molecule, or a bead by its number. */
type Held = 'molecule' | number;

function Stage({ device, along, kinds, round, onReading }: {
  device: GPUDevice | null; along: 'x' | 'y'; kinds: Kind[]; round: number; onReading: (text: string) => void;
}) {
  const fieldRef = useRef<HTMLCanvasElement>(null);
  const topRef = useRef<HTMLCanvasElement>(null);
  const spectrumRef = useRef<HTMLCanvasElement>(null);
  const state = useRef({ beads: START.beads, molecule: START.molecule, along });
  const loop = useRef<Loop>();
  const say = useRef(onReading);
  say.current = onReading;

  useEffect(() => {
    Object.assign(state.current, { beads: START.beads, molecule: START.molecule });
    loop.current?.wake();
  }, [round]);
  useEffect(() => {
    state.current.along = along;
    loop.current?.wake();
  }, [along]);
  useEffect(() => {
    const s = state.current;
    // New beads arrive at the first free spot around the edge.
    while (s.beads.length < kinds.length) {
      const kind = kinds[s.beads.length];
      const spots = [[-86, -44], [84, -44], [-3, 54], [-88, 58], [86, 58], [0, -52], [-40, -44], [40, -44]].map(([x, y]) => ({ x, y }));
      // The spot with the most room. Stars arrive at different angles.
      const room = (p: Point) => Math.min(...s.beads.map((b) => Math.hypot(b.x - p.x, b.y - p.y)));
      const spot = spots.reduce((a, b) => (room(b) > room(a) + 8 ? b : a));
      const bead: Bead = { ...spot, kind, turn: kind === 'star' ? 0.3 + s.beads.length * 0.45 : 0 };
      s.beads = [...s.beads, moveBead(bead, spot, s.beads)];
      s.molecule = freeMolecule(s.molecule, s.beads);
    }
    loop.current?.wake();
  }, [kinds, round]);

  useEffect(() => {
    const base = fieldRef.current!;
    const top = topRef.current!;
    const render = device ? gpuRenderer(device, base) : canvasRenderer(base);
    let field: Field | undefined;
    let solvedAlong = '';
    let drawnFor = '';
    let held: Held | null = null;
    let picked: Held = 'molecule';
    let hasKeys = false;
    let grab = { x: 0, y: 0 };
    let scaleTop = FLOOR;
    let noiseAge = 1;
    let noise = new Float32Array(0);

    const viewOf = (): View => {
      const v = fit(top);
      return { ...v, scale: Math.min(v.w / VIEW.w, v.h / VIEW.h) };
    };

    const l = startLoop((dt) => {
      const s = state.current;
      const view = viewOf();
      if (!view.w) return;
      fit(base, 1.5);
      // Moving a bead makes a new list, so comparing lists is enough.
      if (field?.beads !== s.beads || solvedAlong !== s.along) {
        field = solveField(s.beads, s.along === 'x' ? { x: 1, y: 0 } : { x: 0, y: 1 });
        solvedAlong = s.along;
        drawnFor = '';
      }
      const now = `${base.width} ${base.height}`;
      if (drawnFor !== now) {
        render(field, { ...view, dpr: base.width / view.w });
        drawnFor = now;
      }
      const ef = enhancement(field, s.molecule);

      // Labels, the molecule and the light's direction.
      const ctx = top.getContext('2d')!;
      const px = (p: Point) => ({ x: view.w / 2 + p.x * view.scale, y: view.h / 2 + p.y * view.scale });
      ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
      ctx.clearRect(0, 0, view.w, view.h);
      ctx.font = '12px "Geist Variable", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 2;
      if (hasKeys && typeof picked === 'number' && s.beads[picked]) {
        const c = px(s.beads[picked]);
        ctx.strokeStyle = 'white';
        tracePath(ctx, s.beads[picked], c.x, c.y, view.scale, 4);
        ctx.stroke();
      }
      s.beads.forEach((a, i) => s.beads.slice(i + 1).forEach((b) => {
        if (Math.hypot(a.x - b.x, a.y - b.y) > 80) return;
        const { gap, at: mid, out } = gapBetween(a, b);
        if (gap > 12) return;
        // Beside the gap, on the side away from the molecule.
        const side = { x: -out.y, y: out.x };
        const flip = side.x * (s.molecule.x - mid.x) + side.y * (s.molecule.y - mid.y) > 0 ? -1 : 1;
        const at = px({ x: mid.x + side.x * flip * 25, y: mid.y + side.y * flip * 25 });
        label(ctx, `${gap.toFixed(1)} nm gap`, at.x, at.y);
      }));
      const m = px(s.molecule);
      const glow = Math.min(1, Math.max(0, Math.log10(ef) / 6));
      ctx.strokeStyle = 'rgb(127 231 255)';
      ctx.lineWidth = hasKeys && picked === 'molecule' ? 3.5 : 2;
      ctx.beginPath();
      ctx.arc(m.x, m.y, 13 + 7 * glow, 0, 7);
      ctx.stroke();
      ctx.fillStyle = 'white';
      ctx.beginPath();
      ctx.arc(m.x, m.y, 3, 0, 7);
      ctx.fill();
      label(ctx, 'Molecule', Math.min(view.w - 40, Math.max(40, m.x)), m.y < 44 ? m.y + 38 : m.y - 28);
      // The laser, and the way its field points.
      const [ux, uy] = s.along === 'x' ? [1, 0] : [0, 1];
      const o = { x: 40, y: view.h - 34 };
      ctx.strokeStyle = ctx.fillStyle = 'rgb(255 120 110)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (const sign of [-1, 1]) {
        const tip = { x: o.x + ux * 20 * sign, y: o.y + uy * 20 * sign };
        ctx.moveTo(o.x, o.y);
        ctx.lineTo(tip.x, tip.y);
        ctx.moveTo(tip.x - (ux * 6 + uy * 5) * sign, tip.y - (uy * 6 + ux * 5) * sign);
        ctx.lineTo(tip.x, tip.y);
        ctx.lineTo(tip.x - (ux * 6 - uy * 5) * sign, tip.y - (uy * 6 - ux * 5) * sign);
      }
      ctx.stroke();
      ctx.textAlign = 'left';
      ctx.fillText('Laser light', o.x + 28, o.y + 4);

      // The detector: new noise ten times a second, like short exposures.
      const clean = ramanCounts(ef);
      noiseAge += dt;
      if (noiseAge > 0.1 || noise.length !== clean.length) {
        noise = Float32Array.from(clean, () => (Math.random() + Math.random() + Math.random() - 1.5) * 1.6);
        noiseAge = 0;
      }
      const counts = clean.map((n, i) => Math.max(0, 12 + n + noise[i] * Math.sqrt(9 + n)));
      // The scale follows slowly, so a sudden signal shoots up before it settles.
      const need = Math.max(FLOOR, Math.max(...clean) * 1.15);
      scaleTop = Math.exp(ease(Math.log(scaleTop), Math.log(need), dt, need > scaleTop ? 2.6 : 1.8));
      if (spectrumRef.current) drawSpectrum(spectrumRef.current, counts, scaleTop);
      say.current(readable(ef));
    }, REST);
    loop.current = l;

    const nm = (e: PointerEvent): Point => {
      const p = position(top, e);
      const v = viewOf();
      return { x: (p.x - v.w / 2) / v.scale, y: (p.y - v.h / 2) / v.scale };
    };
    const at = (p: Point): Held | null => {
      const s = state.current;
      const { scale } = viewOf();
      if (Math.hypot(p.x - s.molecule.x, p.y - s.molecule.y) * scale < 24) return 'molecule';
      const bead = s.beads.findIndex((b) => clearance(b, p).distance < 1);
      return bead < 0 ? null : bead;
    };
    const move = (what: Held, to: Point) => {
      const s = state.current;
      const v = viewOf();
      const edge = what === 'molecule' ? 6 : 15;
      const halfW = v.w / 2 / v.scale - edge;
      const halfH = v.h / 2 / v.scale - edge;
      const inside = { x: Math.min(halfW, Math.max(-halfW, to.x)), y: Math.min(halfH, Math.max(-halfH, to.y)) };
      if (what === 'molecule') s.molecule = freeMolecule(inside, s.beads);
      else {
        const others = s.beads.filter((_, i) => i !== what);
        s.beads = s.beads.map((b, i) => (i === what ? moveBead(b, inside, others) : b));
        s.molecule = freeMolecule(s.molecule, s.beads);
      }
      l.wake();
    };
    const onDown = (e: PointerEvent) => {
      const p = nm(e);
      held = at(p);
      if (held === null) return;
      picked = held;
      const from = held === 'molecule' ? state.current.molecule : state.current.beads[held];
      grab = { x: from.x - p.x, y: from.y - p.y };
      top.setPointerCapture(e.pointerId);
      top.style.cursor = 'grabbing';
      l.wake();
    };
    const onMove = (e: PointerEvent) => {
      const p = nm(e);
      if (held === null) top.style.cursor = at(p) === null ? 'default' : 'grab';
      else move(held, { x: p.x + grab.x, y: p.y + grab.y });
    };
    const onUp = () => {
      held = null;
      top.style.cursor = 'grab';
    };
    const onKey = (e: KeyboardEvent) => {
      const s = state.current;
      if (typeof picked === 'number' && !s.beads[picked]) picked = 'molecule';
      const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
      if (step) {
        const from = picked === 'molecule' ? s.molecule : s.beads[picked];
        const size = e.shiftKey ? 0.5 : 4;
        move(picked, { x: from.x + step[0] * size, y: from.y + step[1] * size });
      } else if (e.key === 'Enter' || e.key === ' ') {
        picked = picked === 'molecule' ? 0 : picked + 1 < s.beads.length ? picked + 1 : 'molecule';
        l.wake();
      } else return;
      e.preventDefault();
    };
    const onFocus = () => {
      hasKeys = top.matches(':focus-visible');
      l.wake();
    };
    const size = new ResizeObserver(l.wake);
    size.observe(top);
    size.observe(spectrumRef.current!);
    top.addEventListener('pointerdown', onDown);
    top.addEventListener('pointermove', onMove);
    top.addEventListener('pointerup', onUp);
    top.addEventListener('pointercancel', onUp);
    top.addEventListener('keydown', onKey);
    top.addEventListener('focus', onFocus);
    top.addEventListener('blur', onFocus);
    return () => {
      l.stop();
      size.disconnect();
      top.removeEventListener('pointerdown', onDown);
      top.removeEventListener('pointermove', onMove);
      top.removeEventListener('pointerup', onUp);
      top.removeEventListener('pointercancel', onUp);
      top.removeEventListener('keydown', onKey);
      top.removeEventListener('focus', onFocus);
      top.removeEventListener('blur', onFocus);
    };
  }, [device]);

  return (
    <>
      <div className="relative min-h-0 flex-[3] lg:flex-[8]">
        <canvas ref={fieldRef} aria-hidden="true" className="absolute inset-0 h-full w-full rounded-lg" />
        <canvas
          ref={topRef}
          tabIndex={0}
          role="application"
          aria-label="Gold nanoparticles and a test molecule. Arrow keys move the selected one, with Shift for small steps. Enter selects the next."
          className={`${stageClass} absolute inset-0 h-full w-full`}
        />
      </div>
      <div className="relative min-h-0 flex-[2] rounded-lg bg-white/5 lg:flex-[5]">
        <canvas ref={spectrumRef} role="img" aria-label="Live Raman spectrum of the molecule" className="absolute inset-0 h-full w-full" />
      </div>
    </>
  );
}

function label(ctx: CanvasRenderingContext2D, text: string, x: number, y: number) {
  const w = ctx.measureText(text).width + 12;
  const left = ctx.textAlign === 'center' ? x - w / 2 : x;
  ctx.fillStyle = 'rgb(0 0 0 / 0.6)';
  ctx.beginPath();
  ctx.roundRect(left, y - 10, w, 20, 6);
  ctx.fill();
  ctx.fillStyle = 'white';
  ctx.fillText(text, x, y + 4);
}

export default function Sers() {
  const device = useGpu();
  const [along, setAlong] = useState<'x' | 'y'>('x');
  const [kinds, setKinds] = useState(KINDS);
  const [round, setRound] = useState(0);
  const reading = useRef<HTMLSpanElement>(null);

  return (
    <>
      <div className="flex min-h-0 flex-1 flex-col gap-3 lg:flex-row">
        {device !== undefined && (
          <Stage
            key={device ? 'gpu' : 'plain'}
            device={device}
            along={along}
            kinds={kinds}
            round={round}
            onReading={(text) => { if (reading.current && reading.current.textContent !== text) reading.current.textContent = text; }}
          />
        )}
      </div>
      <Caption
        note="A simplified 2D model: gold about 50 nm wide in water, red laser at 633 nm. The molecule is rhodamine 6G with approximate bands."
        buttons={<>
          {kinds.length < MAX_BEADS && (
            <>
              <Button onClick={() => setKinds((k) => [...k, 'sphere'])}>Add sphere</Button>
              <Button onClick={() => setKinds((k) => [...k, 'star'])}>Add nanostar</Button>
            </>
          )}
          <Button onClick={() => setAlong((a) => (a === 'x' ? 'y' : 'x'))}>Turn the light</Button>
          <Button onClick={() => { setKinds(KINDS); setAlong('x'); setRound((r) => r + 1); }}>Start over</Button>
        </>}
      >
        <span className="mr-3 inline-block rounded-md bg-white/10 px-2.5 py-1 font-semibold text-white">Signal × <span ref={reading}>1.0</span></span>
        Drag the molecule to the gold, then push two particles together around it.
      </Caption>
    </>
  );
}
