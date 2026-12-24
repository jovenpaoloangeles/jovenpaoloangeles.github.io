import { useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { LENGTH, bestOf, chooseNext, possibleCurves, predict } from '@/lib/peak-game';
import type { Guess } from '@/lib/peak-game';
import { Legend, PeakChart, focusRing, plainButton, primaryButton } from './PeakChart';

// prior ──first hole──▶ update ──Next──▶ band ──Next──▶ next ──▶ the game
//   ▲                    │  ▲             │  ▲            │  ▲ │
//   └──── Start over ────┘  └─── Back ────┘  └── Back ────┘  └─┘ dig at its pick
type Lesson =
  | { step: 'prior' | 'update'; guesses: Guess[]; setting: number }
  /** `answer` is the setting the visitor checked, null before that. */
  | { step: 'band' | 'next'; guesses: Guess[]; setting: number; answer: number | null };

const START: Lesson = { step: 'prior', guesses: [], setting: 50 };
const HOLES = 3;
const MAX_HOLES = 8;

// Made up: a small vein near 20 m and the rich one at 61 m. A setting is a distance in metres.
const vein = (x: number, at: number, width: number) => Math.exp(-((x - at) ** 2) / (2 * width ** 2));
const GOLD = Array.from({ length: 101 }, (_, x) => 4 + 92 * vein(x, 61, 11) + 42 * vein(x, 20, 8));

const TEXT: Record<Lesson['step'], { title: string; body: string; term: string; meaning: string }> = {
  prior: {
    title: 'Step 1 of 4: before you dig',
    body: 'Gold is buried along a 100 metre line. Digging is expensive, so you want the richest spot in as few holes as possible. You have not dug yet, so many curves could be the real one. Here are 20 of them. They all assume that spots close together hold similar amounts.',
    term: 'Prior', meaning: 'what you believe before you see any data.',
  },
  update: {
    title: 'Step 2 of 4: a hole changes your belief',
    body: 'Only curves that pass through your dot can still be true, so all 20 now do. Near the dot they agree. Far from it they are still spread out.',
    term: 'Bayesian updating', meaning: 'old belief + new evidence = new belief. The new belief is called the posterior.',
  },
  band: {
    title: 'Step 3 of 4: sum up the curves',
    body: 'There are too many possible curves to draw, so sum them up. The dashed line is their average: the best guess. The band shows how far they usually stray from it.',
    term: 'Gaussian process', meaning: 'a bell curve of likely amounts at every spot. The line is its centre, and the band is one standard deviation each way. Geologists call this kriging, after Danie Krige, who worked on estimating gold in South African mines.',
  },
  next: {
    title: 'Step 4 of 4: choose where to dig next',
    body: 'A good next hole is one that could beat your best. That can be where the line is high, or where the band is wide. Where would you dig?',
    term: 'Expected improvement', meaning: 'how many grams a hole should beat your best by, averaged over all possible curves. Falling short counts as 0. Bayesian optimization repeats this: update, then dig where it is highest.',
  },
};

export function PeakLesson({ onDone }: { onDone: () => void }) {
  const [lesson, setLesson] = useState<Lesson>(START);
  const [length, setLength] = useState(LENGTH);
  const [showTruth, setShowTruth] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const slider = useRef<HTMLInputElement>(null);

  const { step, guesses, setting } = lesson;
  const curves = useMemo(() => possibleCurves(guesses, length), [guesses, length]);
  const belief = useMemo(() => predict(guesses, length), [guesses, length]);
  const answer = 'answer' in lesson ? lesson.answer : null;
  const choice = step === 'next' ? chooseNext(guesses, belief) : null;
  const shown = answer === null ? null : choice; // its pick stays hidden until the visitor has picked

  const text = TEXT[step];
  const last = guesses[guesses.length - 1];
  const found = last && `You found ${last.score} grams at ${last.setting} metres.`;
  const tested = guesses.some((g) => g.setting === setting);
  const holesLeft = HOLES - guesses.length;

  const pick = (to: number) => setLesson({ ...lesson, setting: to });
  const withHole = (at: number) => [...guesses, { setting: at, score: Math.round(GOLD[at]) }];
  /** The button pressed may be gone in the next step, so move focus to the step's title. */
  const goTo = (to: Lesson) => {
    flushSync(() => setLesson(to));
    heading.current?.focus();
  };
  const dig = () => {
    if (!tested && holesLeft > 0) setLesson({ step: 'update', guesses: withHole(setting), setting });
  };
  const digItsPick = () => {
    if (!choice) return;
    const at = choice.next.setting;
    flushSync(() => setLesson({ step: 'next', guesses: withHole(at), setting: at, answer: null }));
    slider.current?.focus();
  };
  const startOver = () => {
    setLength(LENGTH);
    setShowTruth(false);
    goTo(START);
  };

  const status = (): string => {
    if (step === 'prior') return 'Pick a spot on the chart or the slider, then dig.';
    if (step === 'update') return `${found} ${holesLeft > 0 ? `Move to another spot and dig ${holesLeft} more.` : 'See how the curves pinch at every dot.'}`;
    if (step === 'band') {
      if (answer === null) return 'Where is it least sure? Pick a spot, then check.';
      const widest = belief.sd.indexOf(Math.max(...belief.sd));
      const here = `At ${answer} metres the band is ${Math.round(belief.sd[answer])} grams each way.`;
      return belief.sd[answer] >= 0.9 * belief.sd[widest]
        ? `Yes. ${here} That is about as wide as it gets, because no hole is close.`
        : `Not quite. ${here} At ${widest} metres it is ${Math.round(belief.sd[widest])}, because no hole is close.`;
    }
    const best = `Your best so far is ${bestOf(guesses).score} grams.`;
    if (!shown || answer === null) return guesses.length > HOLES ? `${found} ${best} Where next?` : best;
    const { gain, next } = shown;
    const why = belief.mean[next.setting] > bestOf(guesses).score ? 'its best guess there already beats your best.'
      : next.why === 'explore' ? 'it is still unsure there.' : 'that is close to your best so far.';
    return Math.abs(answer - next.setting) <= 3
      ? `Good pick. The algorithm would dig at ${next.setting} metres: ${why}`
      : `At ${answer} metres you can expect to gain ${gain[answer].toFixed(1)} grams. The algorithm would dig at ${next.setting} metres and expects ${gain[next.setting].toFixed(1)}: ${why}`;
  };

  const label = `Chart of gold found against distance. ${guesses.length
    ? `Your holes: ${guesses.map((g) => `${g.score} grams at ${g.setting} metres`).join(', ')}.` : 'No holes yet.'}`;
  // Leave out the visitor's label where the two would run into each other.
  const markers = [
    { setting, text: shown && Math.abs(setting - shown.next.setting) < 18 ? '' : `${setting} m` },
    ...(shown ? [{ setting: shown.next.setting, text: 'its pick' }] : []),
  ];

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <h4 ref={heading} tabIndex={-1} className="text-lg font-bold focus:outline-none">{text.title}</h4>
        <p className="text-sm">{text.body}</p>
        <p className="text-xs text-muted-foreground"><strong className="font-semibold text-foreground">{text.term}:</strong> {text.meaning}</p>
      </div>

      <PeakChart
        label={label} you={guesses} curves={curves} markers={markers} onPick={pick}
        belief={step === 'band' || step === 'next' ? belief : undefined}
        truth={step === 'next' && showTruth ? GOLD : undefined} gain={shown?.gain}
      />
      <div className="pl-6 pr-1">
        <input
          ref={slider} type="range" min="0" max="100" value={setting} aria-label="Distance" aria-valuetext={`${setting} metres`}
          onChange={(e) => pick(Number(e.target.value))}
          className={`block w-full rounded accent-primary ${focusRing}`}
        />
        <p className="mt-1 text-center text-xs text-muted-foreground">Across: metres. Up: grams of gold.</p>
      </div>

      {/* Room for a longer answer, so the buttons below stay put. */}
      <p aria-live="polite" className="min-h-[5rem] text-sm font-medium sm:min-h-10">{status()}</p>

      <div className="flex flex-wrap items-center gap-2">
        {'answer' in lesson ? (
          <button type="button" onClick={() => setLesson({ ...lesson, answer: setting })} className={answer === null ? primaryButton : plainButton}>Check my pick</button>
        ) : (
          <button type="button" onClick={dig} aria-disabled={tested || holesLeft <= 0} className={holesLeft > 0 ? primaryButton : plainButton}>
            {holesLeft <= 0 ? `${guesses.length} holes dug` : tested ? 'Already dug' : 'Dig here'}
          </button>
        )}
        {step === 'update' && holesLeft <= 0 && (
          <button type="button" onClick={() => goTo({ step: 'band', guesses, setting, answer: null })} className={primaryButton}>Next step</button>
        )}
        {step === 'band' && (
          <button type="button" onClick={() => goTo({ step: 'next', guesses, setting, answer: null })} className={answer === null ? plainButton : primaryButton}>Next step</button>
        )}
        {shown && guesses.length < MAX_HOLES && (
          <button type="button" onClick={digItsPick} className={plainButton}>Dig at its pick</button>
        )}
        {shown && <button type="button" onClick={onDone} className={primaryButton}>Play the game</button>}
        {step === 'band' && <button type="button" onClick={() => goTo({ step: 'update', guesses, setting })} className={plainButton}>Back</button>}
        {step === 'next' && <button type="button" onClick={() => goTo({ step: 'band', guesses, setting, answer: null })} className={plainButton}>Back</button>}
        {step !== 'prior' && <button type="button" onClick={startOver} className={plainButton}>Start over</button>}
      </div>

      {step !== 'prior' && <Legend show={['you', 'curves', ...(step === 'update' ? [] : ['mean', 'sd'] as const), ...(step === 'next' && showTruth ? ['truth'] as const : [])]} />}

      {step === 'next' && (
        <div className="space-y-3 border-t border-muted-foreground/30 pt-4 text-sm">
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={showTruth} onChange={(e) => setShowTruth(e.target.checked)} className={`h-4 w-4 accent-primary ${focusRing}`} />
            Show the true curve
          </label>
          <details>
            <summary className={`cursor-pointer rounded font-medium ${focusRing}`}>Extra: change what it assumes</summary>
            <div className="mt-2 space-y-2">
              <label className="block">
                How smooth is the real curve? Holes within about {length} metres should hold similar amounts.
                <input
                  type="range" min="4" max="20" value={length} aria-valuetext={`${length} metres`}
                  onChange={(e) => setLength(Number(e.target.value))}
                  className={`mt-2 block w-full rounded accent-primary ${focusRing}`}
                />
              </label>
              <p className="text-muted-foreground">
                Left: wiggly, so each hole only teaches it about nearby spots. Right: smooth, so each hole teaches it about a wide stretch, but it can be sure and wrong. Show the true curve to compare.
              </p>
              <p className="text-xs text-muted-foreground"><strong className="font-semibold text-foreground">Length scale:</strong> this setting of the Gaussian process. In the game it is fixed.</p>
            </div>
          </details>
        </div>
      )}
      <p className="text-xs text-muted-foreground">The gold amounts are made up.</p>
    </div>
  );
}
