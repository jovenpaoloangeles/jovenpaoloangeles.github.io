import { useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { LENGTH, bestOf, chooseNext, possibleCurves, predict } from '@/lib/peak-game';
import type { Guess } from '@/lib/peak-game';
import { Legend, PeakChart, focusRing, plainButton, primaryButton } from './PeakChart';

// prior ──first bake──▶ update ──Next──▶ band ──Next──▶ next ──▶ the game
//   ▲                    │  ▲             │  ▲            │  ▲ │
//   └──── Start over ────┘  └─── Back ────┘  └── Back ────┘  └─┘ bake its pick
type Lesson =
  | { step: 'prior' | 'update'; guesses: Guess[]; setting: number }
  /** `answer` is the setting the visitor checked, null before that. */
  | { step: 'band' | 'next'; guesses: Guess[]; setting: number; answer: number | null };

const START: Lesson = { step: 'prior', guesses: [], setting: 50 };
const BAKES = 3;
const MAX_BAKES = 8;

// Made up: raw dough is fairly nice, 12.2 minutes is best, then it burns.
const bump = (x: number, at: number, width: number) => Math.exp(-((x - at) ** 2) / (2 * width ** 2));
const TASTE = Array.from({ length: 101 }, (_, x) => 4 + 92 * bump(x, 61, 11) + 42 * bump(x, 20, 8));
const minutes = (setting: number) => String(setting / 5);

const TEXT: Record<Lesson['step'], { title: string; body: string; term: string; meaning: string }> = {
  prior: {
    title: 'Step 1 of 4: before any bake',
    body: 'You want the oven time that makes the tastiest cookies, in as few bakes as possible. Nothing is baked yet, so many curves could be the real one. Here are 20 of them. The only assumption is that similar times taste similar.',
    term: 'Prior', meaning: 'what you believe before you see any data.',
  },
  update: {
    title: 'Step 2 of 4: a bake changes your belief',
    body: 'Only curves that pass through your dot can still be true, so all 20 now do. Near the dot they agree. Far from it they are still spread out.',
    term: 'Bayesian updating', meaning: 'old belief + new evidence = new belief. The new belief is called the posterior.',
  },
  band: {
    title: 'Step 3 of 4: sum up the curves',
    body: 'There are too many possible curves to draw, so sum them up. The dashed line is their average: the best guess. The band shows how far they usually stray from it.',
    term: 'Gaussian process', meaning: 'a bell curve of likely scores at every oven time. The line is its centre, and the band is one standard deviation each way.',
  },
  next: {
    title: 'Step 4 of 4: choose the next bake',
    body: 'A good next bake is one that could beat your best. That can be where the line is high, or where the band is wide. Where would you bake?',
    term: 'Expected improvement', meaning: 'how many points a bake should beat your best by, averaged over all possible curves. Falling short counts as 0. Bayesian optimization repeats this: update, then bake where it is highest.',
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
  const tasted = last && `${minutes(last.setting)} minutes tasted ${last.score}.`;
  const tested = guesses.some((g) => g.setting === setting);
  const bakesLeft = BAKES - guesses.length;

  const pick = (to: number) => setLesson({ ...lesson, setting: to });
  const withBake = (at: number) => [...guesses, { setting: at, score: Math.round(TASTE[at]) }];
  /** The button pressed may be gone in the next step, so move focus to the step's title. */
  const goTo = (to: Lesson) => {
    flushSync(() => setLesson(to));
    heading.current?.focus();
  };
  const bake = () => {
    if (!tested && bakesLeft > 0) setLesson({ step: 'update', guesses: withBake(setting), setting });
  };
  const bakeItsPick = () => {
    if (!choice) return;
    const at = choice.next.setting;
    flushSync(() => setLesson({ step: 'next', guesses: withBake(at), setting: at, answer: null }));
    slider.current?.focus();
  };
  const startOver = () => {
    setLength(LENGTH);
    setShowTruth(false);
    goTo(START);
  };

  const status = (): string => {
    if (step === 'prior') return 'Pick an oven time on the chart or the slider, then bake.';
    if (step === 'update') return `${tasted} ${bakesLeft > 0 ? `Move to another time and bake ${bakesLeft} more.` : 'See how the curves pinch at every dot.'}`;
    if (step === 'band') {
      if (answer === null) return 'Where is it least sure? Pick a time, then check.';
      const widest = belief.sd.indexOf(Math.max(...belief.sd));
      const here = `At ${minutes(answer)} minutes the band is ${Math.round(belief.sd[answer])} points each way.`;
      return belief.sd[answer] >= 0.9 * belief.sd[widest]
        ? `Yes. ${here} That is about as wide as it gets, because no bake is close.`
        : `Not quite. ${here} At ${minutes(widest)} minutes it is ${Math.round(belief.sd[widest])}, because no bake is close.`;
    }
    const best = `Your best so far is ${bestOf(guesses).score}.`;
    if (!shown || answer === null) return guesses.length > BAKES ? `${tasted} ${best} Where next?` : best;
    const { gain, next } = shown;
    const why = belief.mean[next.setting] > bestOf(guesses).score ? 'its best guess there already beats your best.'
      : next.why === 'explore' ? 'it is still unsure there.' : 'that is close to your best so far.';
    return Math.abs(answer - next.setting) <= 3
      ? `Good pick. The algorithm would bake at ${minutes(next.setting)} minutes: ${why}`
      : `At ${minutes(answer)} minutes you can expect to gain ${gain[answer].toFixed(1)} points. The algorithm would bake at ${minutes(next.setting)} minutes and expects ${gain[next.setting].toFixed(1)}: ${why}`;
  };

  const label = `Chart of taste against oven time. ${guesses.length
    ? `Your bakes: ${guesses.map((g) => `${minutes(g.setting)} minutes tasted ${g.score}`).join(', ')}.` : 'No bakes yet.'}`;
  // Leave out the visitor's label where the two would run into each other.
  const markers = [
    { setting, text: shown && Math.abs(setting - shown.next.setting) < 18 ? '' : `${minutes(setting)} min` },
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
        label={label} you={guesses} curves={curves} markers={markers} format={minutes} onPick={pick}
        belief={step === 'band' || step === 'next' ? belief : undefined}
        truth={step === 'next' && showTruth ? TASTE : undefined} gain={shown?.gain}
      />
      <div className="pl-6 pr-1">
        <input
          ref={slider} type="range" min="0" max="100" value={setting} aria-label="Oven time" aria-valuetext={`${minutes(setting)} minutes`}
          onChange={(e) => pick(Number(e.target.value))}
          className={`block w-full rounded accent-primary ${focusRing}`}
        />
        <p className="mt-1 text-center text-xs text-muted-foreground">Across: oven minutes. Up: taste.</p>
      </div>

      {/* Room for a longer answer, so the buttons below stay put. */}
      <p aria-live="polite" className="min-h-[5rem] text-sm font-medium sm:min-h-10">{status()}</p>

      <div className="flex flex-wrap items-center gap-2">
        {'answer' in lesson ? (
          <button type="button" onClick={() => setLesson({ ...lesson, answer: setting })} className={answer === null ? primaryButton : plainButton}>Check my pick</button>
        ) : (
          <button type="button" onClick={bake} aria-disabled={tested || bakesLeft <= 0} className={bakesLeft > 0 ? primaryButton : plainButton}>
            {bakesLeft <= 0 ? `${guesses.length} bakes done` : tested ? 'Already baked' : 'Bake and taste'}
          </button>
        )}
        {step === 'update' && bakesLeft <= 0 && (
          <button type="button" onClick={() => goTo({ step: 'band', guesses, setting, answer: null })} className={primaryButton}>Next step</button>
        )}
        {step === 'band' && (
          <button type="button" onClick={() => goTo({ step: 'next', guesses, setting, answer: null })} className={answer === null ? plainButton : primaryButton}>Next step</button>
        )}
        {shown && guesses.length < MAX_BAKES && (
          <button type="button" onClick={bakeItsPick} className={plainButton}>Bake its pick</button>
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
                How smooth is the real curve? Bakes within about {minutes(length)} minutes should taste alike.
                <input
                  type="range" min="4" max="20" value={length} aria-valuetext={`${minutes(length)} minutes`}
                  onChange={(e) => setLength(Number(e.target.value))}
                  className={`mt-2 block w-full rounded accent-primary ${focusRing}`}
                />
              </label>
              <p className="text-muted-foreground">
                Left: wiggly, so each bake only teaches it about nearby times. Right: smooth, so each bake teaches it about many times, but it can be sure and wrong. Show the true curve to compare.
              </p>
              <p className="text-xs text-muted-foreground"><strong className="font-semibold text-foreground">Length scale:</strong> this setting of the Gaussian process. In the game it is fixed.</p>
            </div>
          </details>
        </div>
      )}
      <p className="text-xs text-muted-foreground">The cookie scores are made up.</p>
    </div>
  );
}
