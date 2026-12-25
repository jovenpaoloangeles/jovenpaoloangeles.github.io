import { useEffect, useRef, useState } from 'react';
import { decodeFaces, gridFor, placeFace, type Placed, type Stroke } from '@/lib/faces';
import { random } from '@/lib/peak-game';
import { Button, Caption } from './controls';
import { ease, fit, position, stageClass, startLoop, useGpu, type Loop } from './stage';

const REST = 1600;
const DRAWING = 1.1; // seconds a face takes to draw itself
const BACKGROUND = [0.055, 0.055, 0.06] as const;

/** One face, ready to draw: where it stands and how much of it is drawn. */
interface Shown extends Placed { progress: number; light: number; alpha: number }
type Renderer = (faces: Shown[], view: { w: number; h: number; dpr: number }) => void;

const lineWidth = (size: number) => Math.min(2, Math.max(0.75, size * 0.017));

/** Lines of every face with the moment each is drawn, 0 to 1. */
function linesOf(face: Stroke[]) {
  const total = face.reduce((n, s) => n + s.length, 0);
  let seen = 0;
  return face.flatMap((stroke) =>
    stroke.flatMap((p, k) => {
      seen += 1;
      const from = stroke[k - 1];
      return from ? [{ from, to: p, at: seen / total }] : [];
    }));
}

const SHADER = /* wgsl */ `
struct Face { at: vec2f, size: f32, progress: f32, light: f32, alpha: f32, blend: f32, zoom: f32 }
@group(0) @binding(0) var<uniform> view: vec4f;
@group(0) @binding(1) var<storage, read> faces: array<Face>;

fn corner(v: u32) -> vec2f {
  return vec2f(f32((0x32u >> v) & 1u), f32((0x2cu >> v) & 1u)) * 2 - 1;
}

struct Line { @builtin(position) pos: vec4f, @location(0) across: f32, @location(1) @interpolate(flat) half_width: f32, @location(2) @interpolate(flat) color: vec4f }
@vertex fn line_vertex(@builtin(vertex_index) v: u32, @location(0) ends: vec4f, @location(1) index: u32, @location(2) at: f32) -> Line {
  let f = faces[index];
  var out: Line;
  if (at > f.progress) { return out; }
  let a = f.at + ends.xy * f.size;
  let b = f.at + ends.zw * f.size;
  let c = corner(v);
  let along = normalize(b - a + vec2f(1e-5, 0));
  let half_width = clamp(f.size * 0.017, 0.75, 2.0) / 2;
  let reach = half_width + 0.7;
  let p = select(a, b, c.x > 0) + along * c.x * half_width + vec2f(-along.y, along.x) * c.y * reach;
  out.pos = vec4f(p.x / view.x * 2 - 1, 1 - p.y / view.y * 2, 0, 1);
  out.across = c.y * reach;
  out.half_width = half_width;
  out.color = vec4f(mix(vec3f(1.0, 0.97, 0.89), vec3f(1), f.blend) * f.light * f.alpha, f.alpha * (1 - f.blend));
  return out;
}
@fragment fn line_fragment(in: Line) -> @location(0) vec4f {
  return in.color * clamp((in.half_width - abs(in.across)) * view.z + 0.5, 0, 1);
}
`;

function gpuRenderer(device: GPUDevice, canvas: HTMLCanvasElement, faces: Stroke[][]): Renderer {
  const context = canvas.getContext('webgpu')!;
  const format = navigator.gpu.getPreferredCanvasFormat();
  context.configure({ device, format, alphaMode: 'opaque' });
  const module = device.createShaderModule({ code: SHADER });

  const lines = faces.flatMap((face, i) => linesOf(face).map((l) => ({ ...l, i })));
  const bytes = new ArrayBuffer(lines.length * 24);
  const floats = new Float32Array(bytes);
  const ints = new Uint32Array(bytes);
  lines.forEach(({ from, to, at, i }, k) => {
    floats.set([from.x, from.y, to.x, to.y], k * 6);
    ints[k * 6 + 4] = i;
    floats[k * 6 + 5] = at;
  });
  const lineBuffer = device.createBuffer({ size: bytes.byteLength, usage: GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST });
  device.queue.writeBuffer(lineBuffer, 0, bytes);
  const viewBuffer = device.createBuffer({ size: 16, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
  const faceData = new Float32Array(faces.length * 8);
  const faceBuffer = device.createBuffer({ size: faceData.byteLength, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST });

  const layout = device.createBindGroupLayout({
    entries: [
      { binding: 0, visibility: GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT, buffer: { type: 'uniform' } },
      { binding: 1, visibility: GPUShaderStage.VERTEX, buffer: { type: 'read-only-storage' } },
    ],
  });
  const bindings = device.createBindGroup({ layout, entries: [{ binding: 0, resource: { buffer: viewBuffer } }, { binding: 1, resource: { buffer: faceBuffer } }] });
  const one = { srcFactor: 'one', dstFactor: 'one-minus-src-alpha' } as const;
  const pipeline = device.createRenderPipeline({
    layout: device.createPipelineLayout({ bindGroupLayouts: [layout] }),
    vertex: {
      module,
      entryPoint: 'line_vertex',
      buffers: [{
        arrayStride: 24,
        stepMode: 'instance',
        attributes: [{ shaderLocation: 0, offset: 0, format: 'float32x4' }, { shaderLocation: 1, offset: 16, format: 'uint32' }, { shaderLocation: 2, offset: 20, format: 'float32' }],
      }],
    },
    // Premultiplied color: alpha 0 adds light, which is how the faces blend into one.
    fragment: { module, entryPoint: 'line_fragment', targets: [{ format, blend: { color: one, alpha: one } }] },
  });

  return (shown, { w, h, dpr }) => {
    shown.forEach((f, i) => faceData.set([f.x, f.y, f.size, f.progress, f.light, f.alpha, f.blend, f.zoom], i * 8));
    device.queue.writeBuffer(faceBuffer, 0, faceData);
    device.queue.writeBuffer(viewBuffer, 0, new Float32Array([w, h, dpr, 0]));
    const encoder = device.createCommandEncoder();
    const pass = encoder.beginRenderPass({
      colorAttachments: [{ view: context.getCurrentTexture().createView(), clearValue: [...BACKGROUND, 1], loadOp: 'clear', storeOp: 'store' }],
    });
    pass.setBindGroup(0, bindings);
    pass.setPipeline(pipeline);
    pass.setVertexBuffer(0, lineBuffer);
    pass.draw(6, lines.length);
    pass.end();
    device.queue.submit([encoder.finish()]);
  };
}

function canvasRenderer(canvas: HTMLCanvasElement, faces: Stroke[][]): Renderer {
  const ctx = canvas.getContext('2d')!;
  const lines = faces.map(linesOf);
  const pathUpTo = (i: number, progress: number) => {
    const path = new Path2D();
    let last: unknown;
    for (const { from, to, at } of lines[i]) {
      if (at > progress) break;
      if (last !== from) path.moveTo(from.x, from.y);
      path.lineTo(to.x, to.y);
      last = to;
    }
    return path;
  };
  const whole = faces.map((_, i) => pathUpTo(i, 1));
  const paper = `rgb(${BACKGROUND.map((v) => Math.round(v * 255)).join(' ')})`;
  return (shown, { w, h, dpr }) => {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = paper;
    ctx.fillRect(0, 0, w, h);
    shown.forEach((f, i) => {
      ctx.setTransform(dpr * f.size, 0, 0, dpr * f.size, dpr * f.x, dpr * f.y);
      ctx.globalCompositeOperation = f.blend > 0.5 ? 'lighter' : 'source-over';
      ctx.globalAlpha = f.alpha;
      // Warm in the crowd. White in the blend, where such faint colors would round to pink.
      ctx.strokeStyle = `rgb(${[1, 0.97, 0.89].map((v) => Math.round(255 * f.light * (v + (1 - v) * f.blend))).join(' ')})`;
      ctx.lineWidth = lineWidth(f.size) / f.size;
      ctx.stroke(f.progress >= 1 ? whole[i] : pathUpTo(i, f.progress));
    });
  };
}

function Stage({ faces, device, blended, onBlend }: { faces: Stroke[][]; device: GPUDevice | null; blended: boolean; onBlend: () => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const loop = useRef<Loop>();
  const want = useRef(blended);
  const toggle = useRef(onBlend);
  toggle.current = onBlend;

  useEffect(() => {
    want.current = blended;
    loop.current?.wake();
  }, [blended]);

  useEffect(() => {
    const canvas = canvasRef.current!;
    const render = device ? gpuRenderer(device, canvas, faces) : canvasRenderer(canvas, faces);
    const rnd = random(12);
    const chance = faces.map(rnd);
    const drawn = chance.map((c) => -c * 1.4); // seconds of drawing each face has had; below 0 it waits its turn
    const cursor = { x: 0, y: 0, strength: 0 };
    let target = { x: 0, y: 0, strength: 0 };
    let gather = 0;
    const close = new Uint8Array(faces.length);

    const l = startLoop((dt) => {
      const view = fit(canvas);
      if (!view.w) return;
      const grid = gridFor(faces.length, view.w, view.h);
      for (const k of ['x', 'y', 'strength'] as const) cursor[k] = ease(cursor[k], target[k], dt, 11);
      gather = Math.min(1, Math.max(0, gather + (want.current ? dt : -dt) / 1.5));
      // The blend covers less ground on a small screen, so each face adds less light.
      const blendAlpha = (Math.min(view.w, view.h) * 0.25) / (faces.length * lineWidth(1000) * 3);
      const crowd = grid.cell < 14 ? 0.62 : 0.5; // tiny faces need more light to be seen
      render(faces.map((_, i) => {
        const place = placeFace(i, chance[i], grid, view.w, view.h, cursor, gather);
        // A face starts over as the cursor reaches it.
        const isClose = place.zoom > 2.6 && !place.blend;
        if (isClose && !close[i]) drawn[i] = 0;
        close[i] = Number(isClose);
        drawn[i] += dt;
        const near = Math.min(1, (place.zoom - 1) / 2);
        // Fade early: 1,670 large faces at full strength would be a white blur.
        const fade = Math.min(1, place.blend * 6);
        return {
          ...place,
          progress: Math.max(0, drawn[i] / DRAWING),
          light: crowd + (1 - crowd) * Math.max(near, fade),
          alpha: 1 + (blendAlpha - 1) * fade,
        };
      }), view);
      return gather !== Number(want.current) || drawn.some((d) => d < DRAWING);
    }, REST);
    loop.current = l;

    const moveTo = (x: number, y: number) => {
      if (cursor.strength < 0.02) Object.assign(cursor, { x, y }); // appear in place, do not fly in
      target = { x, y, strength: 1 };
      l.wake();
    };
    const onMove = (e: PointerEvent) => {
      const p = position(canvas, e);
      moveTo(p.x, p.y);
    };
    const onLeave = () => {
      target = { ...target, strength: 0 };
      l.wake();
    };
    let pressed: { x: number; y: number } | null = null;
    const onDown = (e: PointerEvent) => {
      pressed = position(canvas, e);
      onMove(e);
    };
    const onUp = (e: PointerEvent) => {
      const p = position(canvas, e);
      if (pressed && Math.hypot(p.x - pressed.x, p.y - pressed.y) < 8) toggle.current();
      pressed = null;
    };
    const onKey = (e: KeyboardEvent) => {
      const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
      if (step) {
        const from = target.strength ? target : { x: canvas.clientWidth / 2, y: canvas.clientHeight / 2 };
        moveTo(Math.min(canvas.clientWidth, Math.max(0, from.x + step[0] * 24)), Math.min(canvas.clientHeight, Math.max(0, from.y + step[1] * 24)));
      } else if (e.key === 'Enter' || e.key === ' ') toggle.current();
      else return;
      e.preventDefault();
    };
    const size = new ResizeObserver(l.wake);
    size.observe(canvas);
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointerup', onUp);
    canvas.addEventListener('pointerleave', onLeave);
    canvas.addEventListener('keydown', onKey);
    return () => {
      l.stop();
      size.disconnect();
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointerup', onUp);
      canvas.removeEventListener('pointerleave', onLeave);
      canvas.removeEventListener('keydown', onKey);
    };
  }, [faces, device]);

  return (
    <canvas
      ref={canvasRef}
      tabIndex={0}
      role="application"
      aria-label={`A crowd of ${faces.length} drawn faces. Arrow keys move the magnifier, Enter blends them into one.`}
      className={`${stageClass} absolute inset-0 h-full w-full cursor-pointer`}
    />
  );
}

export default function Faces() {
  const device = useGpu();
  const [faces, setFaces] = useState<Stroke[][] | 'failed'>();
  const [blended, setBlended] = useState(false);

  useEffect(() => {
    fetch(`${import.meta.env.BASE_URL}sketches/faces.json`)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((data) => setFaces(decodeFaces(data)), () => setFaces('failed'));
  }, []);

  return (
    <>
      <div className="relative min-h-0 flex-1">
        {faces === 'failed' && <p role="alert" className="p-6 text-sm text-gray-300">The faces could not load. Close this and try again.</p>}
        {Array.isArray(faces) && device !== undefined && (
          // A canvas that has used the graphics card cannot switch to plain drawing, so it gets a new one.
          <Stage key={device ? 'gpu' : 'plain'} faces={faces} device={device} blended={blended} onBlend={() => setBlended((b) => !b)} />
        )}
      </div>
      <Caption
        note={<>Drawings from <a className="underline underline-offset-2" href="https://github.com/googlecreativelab/quickdraw-dataset" target="_blank" rel="noopener noreferrer">Quick, Draw!</a> by Google, <a className="underline underline-offset-2" href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener noreferrer">CC BY 4.0</a>.</>}
        buttons={<Button onClick={() => setBlended((b) => !b)}>{blended ? 'Back to the crowd' : 'Blend into one'}</Button>}
      >
        {Array.isArray(faces) ? faces.length.toLocaleString('en-US') : 'Many'} faces, each drawn by someone in the Philippines in under 20 seconds. Move to meet them. Click to blend them into one.
      </Caption>
    </>
  );
}
