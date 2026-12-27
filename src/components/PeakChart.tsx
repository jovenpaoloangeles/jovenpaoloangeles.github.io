import type { CSSProperties, MouseEvent, ReactNode, SVGProps } from 'react';
import type { Guess } from '@/lib/peak-game';

export const focusRing = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background';
/** Buttons give a little when pressed. */
const press = 'transition-transform duration-150 motion-safe:active:scale-[0.97] motion-safe:aria-disabled:active:scale-100';
export const primaryButton = `${press} rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 aria-disabled:cursor-not-allowed aria-disabled:opacity-50 ${focusRing}`;
export const plainButton = `${press} rounded-md border border-muted-foreground/40 px-3 py-2 text-sm font-medium text-foreground hover:bg-muted aria-disabled:cursor-not-allowed aria-disabled:opacity-50 ${focusRing}`;

// Shape tells the players apart, not shade: circle = you, diamond = algorithm.
const YouMark = () => <circle r="5" className="mark-drop fill-card stroke-foreground" strokeWidth="2" />;
const AlgorithmMark = () => <path d="M0-7L7 0 0 7-7 0Z" className="mark-drop fill-foreground stroke-card" strokeWidth="1.5" />;

/** Puts each value above its dot, or in the nearest spot clear of the dots and `others`. The table has them all. */
function placeLabels(guesses: Guess[], others: Guess[]) {
  const taken = [...guesses, ...others].map((g) => ({ x: g.setting, y: g.score }));
  return [...guesses].sort((a, b) => b.score - a.score).flatMap((g) => {
    const dy = [-11, 21, -27, 34].find((d) => {
      const y = g.score - (d - 4) / 2.4; // the plot is 240px tall for 100 points
      return y > 0 && !taken.some((t) => Math.abs(t.x - g.setting) < 7 && Math.abs(t.y - y) < 5);
    });
    if (dy === undefined) return [];
    taken.push({ x: g.setting, y: g.score - (dy - 4) / 2.4 });
    return [{ ...g, dy }];
  });
}

/** Pixel-sized drawing placed at a setting and score. */
const At = ({ setting, score, children }: Guess & { children: ReactNode }) => (
  <svg x={`${setting}%`} y={`${100 - score}%`} className="overflow-visible">{children}</svg>
);

export interface ChartProps {
  label: string;
  you: Guess[];
  algorithm?: Guess[];
  /** Curves that could still be true. */
  curves?: number[][];
  belief?: { mean: number[]; sd: number[] };
  truth?: number[];
  /** Shown as a strip below: what each setting is expected to gain. */
  gain?: number[];
  markers: { setting: number; text: string }[];
  onPick?: (setting: number) => void;
}

// The model does not know that scores stop at 0 and 100, so keep its line and band on the chart.
const clamp = (y: number) => Math.min(100, Math.max(0, y));
const points = (ys: number[]) => ys.map((y, x) => `${x},${(100 - y).toFixed(2)}`).join(' ');
// Bends between the 101 points (Catmull-Rom), or a sharp peak shows corners.
const smooth = (ys: number[]) => ys.slice(1).reduce((d, y, i) => {
  const before = ys[i] + (y - (ys[i - 1] ?? ys[i])) / 6;
  const after = y - ((ys[i + 2] ?? y) - ys[i]) / 6;
  return `${d}C${i + 1 / 3} ${100 - before} ${i + 2 / 3} ${100 - after} ${i + 1} ${100 - y}`;
}, `M0 ${100 - ys[0]}`);

/** A path that bends to its new shape where the browser can animate `d`, and jumps elsewhere. */
function Bending({ d, className = '', ...props }: SVGProps<SVGPathElement> & { d: string }) {
  return <path d={d} style={{ d: `path("${d}")` } as CSSProperties} className={`motion-safe:transition-[d] motion-safe:duration-700 ${className}`} {...props} />;
}

const stretched = { viewBox: '0 0 100 100', preserveAspectRatio: 'none', width: '100%', height: '100%' };

export function PeakChart({ label, you, algorithm = [], curves, belief, truth, gain, markers, onPick }: ChartProps) {
  const pick = (e: MouseEvent<SVGSVGElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    onPick?.(Math.min(100, Math.max(0, Math.round((100 * (e.clientX - box.left)) / box.width))));
  };
  const most = gain && Math.max(...gain);

  // Percent positions keep dots and text at their real size at any width. Only
  // the lines are stretched, inside the nested 100 × 100 drawing.
  return (
    <div className="pb-6 pl-8 pr-3 pt-7">
      <svg role="img" aria-label={label} onClick={onPick && pick} className={`block h-60 w-full select-none overflow-visible text-xs ${onPick ? 'cursor-crosshair' : ''}`}>
        <rect width="100%" height="100%" className="fill-card" />
        {[0, 50, 100].map((v) => (
          <g key={v} className="fill-muted-foreground">
            <line x2="100%" y1={`${100 - v}%`} y2={`${100 - v}%`} className="stroke-muted-foreground" strokeOpacity="0.3" />
            <text x="-10" y={`${100 - v}%`} dy="4" textAnchor="end">{v}</text>
            <text x={`${v}%`} y="100%" dy="20" textAnchor="middle">{v}</text>
          </g>
        ))}
        <svg {...stretched} className="fill-none stroke-foreground">
          {curves?.map((ys, i) => <Bending key={i} d={`M${points(ys)}`} strokeOpacity="0.3" vectorEffect="non-scaling-stroke" />)}
          {belief && (
            <Bending
              d={`M${points(belief.mean.map((m, x) => clamp(m + belief.sd[x])))} ${points(belief.mean.map((m, x) => clamp(m - belief.sd[x]))).split(' ').reverse().join(' ')}Z`}
              className="fill-foreground stroke-none" fillOpacity="0.13"
            />
          )}
          {truth && <path d={smooth(truth)} className="curve-reveal" strokeWidth="2" vectorEffect="non-scaling-stroke" />}
          {belief && <Bending d={smooth(belief.mean.map(clamp))} strokeWidth="2" strokeDasharray="5 4" vectorEffect="non-scaling-stroke" className={truth ? 'stroke-muted-foreground' : ''} />}
        </svg>
        {markers.map((m) => (
          <g key={m.text}>
            <line x1={`${m.setting}%`} x2={`${m.setting}%`} y2="100%" className="stroke-foreground" strokeDasharray="2 4" />
            <text x={`${m.setting}%`} y="-14" textAnchor="middle" className="fill-foreground font-medium">{m.text}</text>
          </g>
        ))}
        {you.map((g) => <At key={g.setting} {...g}><YouMark /></At>)}
        {algorithm.map((g) => <At key={g.setting} {...g}><AlgorithmMark /></At>)}
        {placeLabels(algorithm.length ? algorithm : you, [
          ...(algorithm.length ? you : []),
          ...markers.map((m) => ({ setting: m.setting, score: 107.5 })), // the markers' own labels
        ]).map((g) => (
          <At key={g.setting} {...g}>
            <text y={g.dy} textAnchor="middle" className="fill-foreground stroke-card font-semibold [text-shadow:none]" strokeWidth="3" paintOrder="stroke">{g.score}</text>
          </At>
        ))}
      </svg>
      {gain && most !== undefined && (
        <div className="mt-8 text-xs text-muted-foreground">
          <p>Expected gain over the best so far: {most < 0.1 ? 'less than 0.1' : `up to ${most.toFixed(1)}`}</p>
          <svg {...stretched} aria-hidden="true" className="mt-1 h-10 border-b border-muted-foreground/40 fill-foreground">
            <polygon points={`0,100 ${points(gain.map((v) => (most ? (95 * v) / most : 0)))} 100,100`} fillOpacity="0.45" />
          </svg>
        </div>
      )}
    </div>
  );
}

const KEYS = {
  you: ['You', <YouMark key="you" />],
  algorithm: ['Algorithm', <AlgorithmMark key="algorithm" />],
  truth: ['True curve', <path key="truth" d="M-12 0H12" className="stroke-foreground" strokeWidth="2" />],
  curves: ['Possible curves', <path key="curves" d="M-12-4Q0-9 12-3M-12 1Q0 6 12 2M-12 6Q0-2 12 6" className="fill-none stroke-foreground" strokeOpacity="0.4" />],
  mean: ['Best guess', <path key="mean" d="M-12 0H12" className="stroke-foreground" strokeWidth="2" strokeDasharray="5 4" />],
  sd: ['How unsure it is', <path key="sd" d="M-12-6H12V6H-12Z" className="fill-foreground" fillOpacity="0.13" />],
} satisfies Record<string, [string, ReactNode]>;

export const Legend = ({ show }: { show: (keyof typeof KEYS)[] }) => (
  <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
    {show.map((key) => (
      <li key={key} className="flex items-center gap-1.5">
        <svg viewBox="-12 -8 24 16" width="24" height="16" aria-hidden="true">{KEYS[key][1]}</svg>
        {KEYS[key][0]}
      </li>
    ))}
  </ul>
);
