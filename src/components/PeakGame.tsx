import { useEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { GUESSES, bestOf, makeCurve, possibleCurves, predict, runAlgorithm, winner } from '@/lib/peak-game';
import type { AlgorithmStep, Guess, Winner } from '@/lib/peak-game';
import { Legend, PeakChart, focusRing, plainButton, primaryButton } from './PeakChart';
import { PeakLesson } from './PeakLesson';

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

function Play() {
  const [game, setGame] = useState(newGame);
  const [tally, setTally] = useState<Record<Winner, number>>({ you: 0, algorithm: 0, tie: 0 });
  const [showBelief, setShowBelief] = useState(true);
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
  const step = game.phase === 'guessing' ? null : game.run[game.step];
  const belief = useMemo(() => ({ curves: possibleCurves(guesses), belief: predict(guesses) }), [guesses]);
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
    <div className="space-y-4">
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

      {game.phase === 'guessing' ? (
        <PeakChart
          label={`Chart of score against setting. ${guesses.length ? `Your guesses: ${scores(guesses)}.` : 'No guesses yet.'}`}
          you={guesses} markers={[{ setting: game.setting, text: String(game.setting) }]} onPick={pick}
          {...(showBelief ? belief : {})}
        />
      ) : step && (
        <PeakChart
          label={`The hidden curve, now shown, peaks at setting ${curve.indexOf(100)}. Your guesses: ${scores(guesses)}. The algorithm so far: ${scores(step.guesses)}.`}
          you={guesses} algorithm={step.guesses} belief={step} truth={curve} gain={step.next ? step.gain : undefined}
          markers={step.next ? [{ setting: step.next.setting, text: 'next' }] : []}
        />
      )}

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
        <Legend show={['you', 'algorithm', 'truth', 'mean', 'sd']} />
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
        <>
          <button type="button" onClick={test} aria-disabled={tested} className={primaryButton}>
            {tested ? 'Already tested' : 'Test this setting'}
          </button>
          <div className="space-y-2">
            <label className="flex items-start gap-2 text-sm">
              <input type="checkbox" checked={showBelief} onChange={(e) => setShowBelief(e.target.checked)} className={`mt-0.5 h-4 w-4 shrink-0 accent-primary ${focusRing}`} />
              Show what the algorithm would believe from your guesses
            </label>
            {showBelief && (
              <>
                <p className="text-sm text-muted-foreground">Good spots to test have a high dashed line, a wide band, or both.</p>
                <Legend show={['curves', 'mean', 'sd']} />
              </>
            )}
          </div>
        </>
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

      <p className="text-xs">Score so far: you {tally.you}, algorithm {tally.algorithm}, ties {tally.tie}. Within 1 point is a tie.</p>
    </div>
  );
}

export function PeakGame() {
  const [mode, setMode] = useState<'learn' | 'play'>('learn');
  const toggle = useRef<HTMLButtonElement>(null);
  // Both stay mounted, so switching loses neither the lesson nor the tally.
  return (
    <div className="-mx-3 space-y-4 text-foreground sm:mx-0">
      <button ref={toggle} type="button" onClick={() => setMode(mode === 'learn' ? 'play' : 'learn')} className={plainButton}>
        {mode === 'learn' ? 'Skip to the game' : 'Back to the lesson'}
      </button>
      <div hidden={mode !== 'learn'}><PeakLesson onDone={() => { setMode('play'); toggle.current?.focus(); }} /></div>
      <div hidden={mode !== 'play'}><Play /></div>
      <p className="text-xs text-muted-foreground">
        This is a toy with simulated curves, not Joven&apos;s research data. The algorithm uses Bayesian optimization, the same idea he uses in his research to find good nanoparticle recipes with fewer experiments.
      </p>
    </div>
  );
}
