/// <reference types="@webgpu/types" />
import { useEffect, useState } from 'react';

/** `undefined` while asking, `null` when this browser cannot, or stopped, using the graphics card. */
export function useGpu(): GPUDevice | null | undefined {
  const [device, setDevice] = useState<GPUDevice | null>();
  useEffect(() => {
    let gone = false;
    let got: GPUDevice | undefined;
    const ask = async () => {
      const adapter = await navigator.gpu?.requestAdapter();
      return (await adapter?.requestDevice()) ?? null;
    };
    const tooSlow = new Promise<null>((resolve) => setTimeout(() => resolve(null), 2500));
    Promise.race([ask().catch(() => null), tooSlow]).then((d) => {
      if (gone) return d?.destroy();
      got = d ?? undefined;
      setDevice(d);
      d?.lost.then(() => !gone && setDevice(null));
    });
    return () => {
      gone = true;
      got?.destroy();
    };
  }, []);
  return device;
}

export interface Loop { wake: () => void; stop: () => void }
/**
 * Draws while something happens and for `rest` ms after the last wake(), so
 * nothing moves behind a visitor who has stopped. Under reduced motion each wake
 * draws one frame with a huge `dt`, which takes every animation to its end.
 * `draw` returns true while it still has an animation to finish.
 */
export function startLoop(draw: (dt: number) => boolean | void, rest: number): Loop {
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let raf = 0;
  let last = 0;
  let until = 0;
  let stopped = false;
  const frame = (now: number) => {
    raf = 0;
    const busy = draw(still ? 1000 : Math.min(0.1, (now - last) / 1000));
    last = now;
    if (!still && (busy || now < until)) raf = requestAnimationFrame(frame);
  };
  return {
    wake: () => {
      if (stopped) return;
      until = performance.now() + rest;
      if (raf) return;
      last = performance.now();
      raf = requestAnimationFrame(frame);
    },
    stop: () => {
      stopped = true;
      cancelAnimationFrame(raf);
    },
  };
}

/** Moves a value towards its target, equally fast at any frame rate. */
export const ease = (from: number, to: number, dt: number, speed: number) => to + (from - to) * Math.exp(-dt * speed);

/** Matches the canvas's pixels to its size on screen. */
export function fit(canvas: HTMLCanvasElement, most = 2) {
  const { clientWidth: w, clientHeight: h } = canvas;
  const dpr = Math.min(most, window.devicePixelRatio || 1);
  const width = Math.max(1, Math.round(w * dpr));
  const height = Math.max(1, Math.round(h * dpr));
  if (canvas.width !== width || canvas.height !== height) Object.assign(canvas, { width, height });
  return { w, h, dpr };
}

export const position = (canvas: HTMLElement, e: PointerEvent) => {
  const box = canvas.getBoundingClientRect();
  return { x: e.clientX - box.left, y: e.clientY - box.top };
};

export const stageClass = 'block touch-none rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white';
