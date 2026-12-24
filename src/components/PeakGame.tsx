import { useEffect, useRef, useState } from 'react';
import type { MouseEvent, ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { GUESSES, bestOf, makeCurve, runAlgorithm, winner } from '@/lib/peak-game';
import type { AlgorithmStep, Guess, Winner } from '@/lib/peak-game';

// guessing ──6th guess──▶ stepping ──Play──▶ autoplay
//    ▲                     │  ▲                │ │
//    │                     │  └─ Pause, Back, ─┘ │
//    │                     │     Next, last step │
//    └───── New curve ─────┴─────────────────────┘
type Game =
  | { phase: 'guessing'; curve: number[]; guesses: Guess[]; setting: number }
  | { phase: 'stepping' | 'autoplay'; curve: number[]; guesses: Guess[]; run: AlgorithmStep[]; step: number };

const newGame = (): Game => ({
  phase: 'guessing', curve: makeCurve(Math.floor(Math.random() * 2 ** 32)), guesses: [], setting: 50,
});

const STEP_MS = 3500;
const RESULT: Record<Winner, string> = { you: 'You win', algorithm: 'The algorithm wins', tie: 'It is a tie' };
const focusRing = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background';
const primaryButton = `rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 aria-disabled:cursor-not-allowed aria-disabled:opacity-50 ${focusRing}`;
const plainButton = `rounded-md border border-muted-foreground/40 px-3 py-2 text-sm font-medium text-foreground hover:bg-muted aria-disabled:cursor-not-allowed aria-disabled:opacity-50 ${focusRing}`;

// Shape tells the players apart, not shade: circle = you, diamond = algorithm.
const YouMark = () => <circle r="5" className="fill-card stroke-foreground" strokeWidth="2" />;
const AlgorithmMark = () => <path d="M0-7L7 0 0 7-7 0Z" className="fill-foreground stroke-card" strokeWidth="1.5" />;

const scores = (guesses: Guess[]) => guesses.map((g) => `setting ${g.setting} scored ${g.score}`).join(', ');

function explain({ guesses, next }: AlgorithmStep): string {
  const last = guesses[guesses.length - 1];
  const seen = `guess ${guesses.length}: setting ${last.setting} scored ${last.score}.`;
  if (!next) return `${seen} That was its last guess.`;
  // It is never told the maximum, so "a higher score could be hiding" would look wrong to the visitor here.
  if (bestOf(guesses).score === 100) return `${seen} It does not know that 100 is the top score, so it keeps looking. Next it tries ${next.setting}.`;
  return `${seen} Next it tries ${next.setting}: ${next.why === 'explore'
    ? 'it is still unsure about that area, so a higher score could be hiding there.'
    : 'that is close to its best score so far, and the peak may be right beside it.'}`;
}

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

function Chart({ game, onPick }: { game: Game; onPick: (setting: number) => void }) {
  const step = game.phase === 'guessing' ? null : game.run[game.step];
  const marker = step ? step.next?.setting : game.phase === 'guessing' ? game.setting : undefined;
  // The model does not know that scores stop at 0 and 100, so keep its drawing on the chart.
  const clamp = (y: number) => Math.min(100, Math.max(0, y));
  const line = (ys: number[]) => ys.map((y, x) => `${x},${100 - y}`).join(' ');
  // Bends between the 101 points (Catmull-Rom), or a sharp peak shows corners.
  const smooth = (ys: number[]) => ys.slice(1).reduce((d, y, i) => {
    const before = ys[i] + (y - (ys[i - 1] ?? ys[i])) / 6;
    const after = y - ((ys[i + 2] ?? y) - ys[i]) / 6;
    return `${d}C${i + 1 / 3} ${100 - before} ${i + 2 / 3} ${100 - after} ${i + 1} ${100 - y}`;
  }, `M0 ${100 - ys[0]}`);
  const pick = (e: MouseEvent<SVGSVGElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    onPick(Math.min(100, Math.max(0, Math.round((100 * (e.clientX - box.left)) / box.width))));
  };
  const label = step
    ? `The hidden curve, now shown, peaks at setting ${game.curve.indexOf(100)}. Your guesses: ${scores(game.guesses)}. The algorithm so far: ${scores(step.guesses)}.`
    : `Chart of score against setting. ${game.guesses.length ? `Your guesses: ${scores(game.guesses)}.` : 'No guesses yet.'}`;

  // Percent positions keep dots and text at their real size at any width. Only
  // the lines are stretched, inside the nested 100 × 100 drawing.
  return (
    <svg role="img" aria-label={label} onClick={step ? undefined : pick} className={`block h-60 w-full select-none overflow-visible text-xs ${step ? '' : 'cursor-crosshair'}`}>
      <rect width="100%" height="100%" className="fill-card" />
      {[0, 50, 100].map((v) => (
        <g key={v} className="fill-muted-foreground">
          <line x2="100%" y1={`${100 - v}%`} y2={`${100 - v}%`} className="stroke-muted-foreground" strokeOpacity="0.3" />
          <text x="-10" y={`${100 - v}%`} dy="4" textAnchor="end">{v}</text>
          <text x={`${v}%`} y="100%" dy="20" textAnchor="middle">{v}</text>
        </g>
      ))}
      {step && (
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" width="100%" height="100%" className="fill-none stroke-foreground">
          <polygon
            points={`${line(step.mean.map((m, x) => clamp(m + step.sd[x])))} ${line(step.mean.map((m, x) => clamp(m - step.sd[x]))).split(' ').reverse().join(' ')}`}
            className="fill-foreground stroke-none" fillOpacity="0.13"
          />
          <path d={smooth(game.curve)} strokeWidth="2" vectorEffect="non-scaling-stroke" />
          <path d={smooth(step.mean.map(clamp))} strokeWidth="2" strokeDasharray="5 4" vectorEffect="non-scaling-stroke" className="stroke-muted-foreground" />
        </svg>
      )}
      {marker !== undefined && (
        <g>
          <line x1={`${marker}%`} x2={`${marker}%`} y2="100%" className="stroke-foreground" strokeDasharray="2 4" />
          <text x={`${marker}%`} y="-14" textAnchor="middle" className="fill-foreground font-medium">{step ? 'next' : marker}</text>
        </g>
      )}
      {game.guesses.map((g) => <At key={g.setting} {...g}><YouMark /></At>)}
      {step?.guesses.map((g) => <At key={g.setting} {...g}><AlgorithmMark /></At>)}
      {placeLabels(step ? step.guesses : game.guesses, [
        ...(step ? game.guesses : []),
        ...(marker === undefined ? [] : [{ setting: marker, score: 107.5 }]), // the marker's own label
      ]).map((g) => (
        <At key={g.setting} {...g}>
          <text y={g.dy} textAnchor="middle" className="fill-foreground stroke-card font-semibold [text-shadow:none]" strokeWidth="3" paintOrder="stroke">{g.score}</text>
        </At>
      ))}
    </svg>
  );
}

const Key = ({ children, text }: { children: ReactNode; text: string }) => (
  <li className="flex items-center gap-1.5">
    <svg viewBox="-12 -8 24 16" width="24" height="16" aria-hidden="true">{children}</svg>
    {text}
  </li>
);

function ScoreTable({ rows }: { rows: [name: string, guesses: Guess[]][] }) {
  return (
    <table className="w-full table-fixed text-center text-sm tabular-nums">
      <caption className="sr-only">Score of each guess, with its setting</caption>
      <thead className="text-xs text-muted-foreground">
        <tr>
          <th scope="col" className="w-16 text-left font-normal sm:w-24">Guess</th>
          {Array.from({ length: GUESSES }, (_, i) => <th key={i} scope="col" className="font-normal">{i + 1}</th>)}
        </tr>
      </thead>
      <tbody>
        {rows.map(([name, guesses]) => (
          <tr key={name} className="border-t border-muted-foreground/30">
            <th scope="row" className="py-1.5 text-left text-xs font-medium leading-tight">
              {name}<span className="block font-normal text-muted-foreground" aria-hidden="true">at setting</span>
            </th>
            {Array.from({ length: GUESSES }, (_, i) => {
              const g = guesses[i];
              return (
                <td key={i} className="py-1.5 leading-tight">
                  {g ? (
                    <>
                      <span className={g === bestOf(guesses) ? 'font-bold underline underline-offset-2' : ''}>{g.score}</span>
                      <span className="block text-xs text-muted-foreground"><span className="sr-only">at setting </span>{g.setting}</span>
                    </>
                  ) : <span className="text-muted-foreground" aria-hidden="true">·</span>}
                </td>
              );
            })}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function PeakGame() {
  const [game, setGame] = useState(newGame);
  const [tally, setTally] = useState<Record<Winner, number>>({ you: 0, algorithm: 0, tie: 0 });
  const slider = useRef<HTMLInputElement>(null);
  const result = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (game.phase !== 'autoplay') return;
    const timer = setTimeout(() => {
      const step = game.step + 1;
      setGame({ ...game, step, phase: step === GUESSES - 1 ? 'stepping' : 'autoplay' });
    }, STEP_MS);
    return () => clearTimeout(timer);
  }, [game]);

  const { curve, guesses } = game;
  const last = guesses[guesses.length - 1];
  const tested = game.phase === 'guessing' && guesses.some((g) => g.setting === game.setting);
  const pick = (setting: number) => game.phase === 'guessing' && setGame({ ...game, setting });

  const test = () => {
    if (game.phase !== 'guessing' || tested) return;
    const score = (setting: number) => Math.round(curve[setting]);
    const all = [...guesses, { setting: game.setting, score: score(game.setting) }];
    if (all.length < GUESSES) return setGame({ ...game, guesses: all });
    const run = runAlgorithm(score);
    const won = winner(all, run[GUESSES - 1].guesses);
    setTally({ ...tally, [won]: tally[won] + 1 });
    // The button pressed is about to go, so hand focus to the result (and back in `restart`).
    flushSync(() => setGame({ phase: 'stepping', curve, guesses: all, run, step: 0 }));
    result.current?.focus();
  };
  const goTo = (step: number) => {
    if (game.phase !== 'guessing' && step >= 0 && step < GUESSES) setGame({ ...game, phase: 'stepping', step });
  };
  const restart = () => {
    flushSync(() => setGame(newGame()));
    slider.current?.focus();
  };

  const left = GUESSES - guesses.length;

  return (
    <div className="-mx-3 space-y-4 text-foreground sm:mx-0">
      {game.phase === 'guessing' ? (
        <p className="text-sm text-muted-foreground">
          Somewhere between 0 and 100 there is a setting that scores 100. Each test shows you the score at one setting. Watch out: a lower peak may fool you.
        </p>
      ) : (
        <div>
          <h4 ref={result} tabIndex={-1} className="text-lg font-bold focus:outline-none">
            {RESULT[winner(guesses, game.run[GUESSES - 1].guesses)]}{' '}
            <span className="block text-sm font-medium">Your best: {bestOf(guesses).score}. Algorithm&apos;s best: {bestOf(game.run[GUESSES - 1].guesses).score}.</span>
          </h4>
          <p className="text-sm text-muted-foreground">
            The exact peak was at setting {curve.indexOf(100)} (scores are rounded). Step through how the algorithm searched the same curve, seeing only its own scores.
          </p>
        </div>
      )}

      <div className="pb-6 pl-8 pr-3 pt-7">
        <Chart game={game} onPick={pick} />
      </div>

      {game.phase === 'guessing' ? (
        // Wider than the chart by half a thumb on each side, so the thumb sits under the marker line.
        <div className="pl-6 pr-1">
          <input
            ref={slider} type="range" min="0" max="100" value={game.setting} aria-label="Setting"
            onChange={(e) => pick(Number(e.target.value))}
            className={`block w-full rounded accent-primary ${focusRing}`}
          />
        </div>
      ) : (
        <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
          <Key text="You"><YouMark /></Key>
          <Key text="Algorithm"><AlgorithmMark /></Key>
          <Key text="True curve"><path d="M-12 0H12" className="stroke-foreground" strokeWidth="2" /></Key>
          <Key text="Its prediction"><path d="M-12 0H12" className="stroke-muted-foreground" strokeWidth="2" strokeDasharray="5 4" /></Key>
          <Key text="How unsure it is"><path d="M-12-6H12V6H-12Z" className="fill-foreground" fillOpacity="0.13" /></Key>
        </ul>
      )}

      {/* Same element in every phase, so screen readers also hear the last score. */}
      <div aria-live={game.phase === 'autoplay' ? 'off' : 'polite'} className="space-y-1 text-sm">
        <p className={game.phase === 'guessing' ? undefined : 'sr-only'}>
          {last && `Setting ${last.setting} scored ${last.score}. `}
          {left === GUESSES ? 'Pick a setting on the chart or the slider, then test it. You have 6 guesses.'
            : left > 0 ? `${left} ${left === 1 ? 'guess' : 'guesses'} left.` : 'That was your last guess.'}
        </p>
        {/* Room for the longest sentence, so the buttons below stay put. */}
        {game.phase !== 'guessing' && <p className="min-h-[6.25rem] sm:min-h-10">Algorithm, {explain(game.run[game.step])}</p>}
      </div>

      {game.phase === 'guessing' ? (
        <button type="button" onClick={test} aria-disabled={tested} className={primaryButton}>
          {tested ? 'Already tested' : 'Test this setting'}
        </button>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          {/* aria-disabled, not disabled: a disabled button would drop keyboard focus. */}
          <button type="button" aria-disabled={game.step === 0} onClick={() => goTo(game.step - 1)} className={plainButton}>Back</button>
          <button type="button" aria-disabled={game.step === GUESSES - 1} onClick={() => goTo(game.step + 1)} className={plainButton}>Next</button>
          <button
            type="button"
            onClick={() => setGame(game.phase === 'autoplay' ? { ...game, phase: 'stepping' }
              : { ...game, phase: 'autoplay', step: game.step === GUESSES - 1 ? 0 : game.step })}
            className={`${plainButton} motion-reduce:hidden`}
          >
            {game.phase === 'autoplay' ? 'Pause' : 'Play steps'}
          </button>
          <button type="button" onClick={restart} className={primaryButton}>New curve</button>
        </div>
      )}

      <ScoreTable rows={game.phase === 'guessing' ? [['You', guesses]] : [['You', guesses], ['Algorithm', game.run[GUESSES - 1].guesses]]} />

      <div className="space-y-2 text-xs text-muted-foreground">
        <p className="text-foreground">Score so far: you {tally.you}, algorithm {tally.algorithm}, ties {tally.tie}. Within 1 point is a tie.</p>
        <p>
          This is a toy with simulated curves, not Joven&apos;s research data. The algorithm uses Bayesian optimization, the same idea he uses in his research to find good nanoparticle recipes with fewer experiments.
        </p>
      </div>
    </div>
  );
}
