import { useState } from 'react';
import { GUESSES, bestOf, makeCurve, runAlgorithm } from '@/lib/peak-game';
import { showTab } from '@/lib/show-tab';
import { Legend, PeakChart, plainButton, primaryButton } from './PeakChart';

const newDemo = (seed: number) => {
  const curve = makeCurve(seed);
  return { curve, run: runAlgorithm((setting) => Math.round(curve[setting])), step: 0 };
};

/** Bayesian optimization on a made-up curve, one test per press. The race against it is in the Research tab. */
export function PeakDemo({ seed }: { seed: number }) {
  // step 0 ──Run the next test──▶ … ──▶ step 5 ──Try another curve──▶ step 0
  const [demo, setDemo] = useState(() => newDemo(seed));
  const { guesses, next, ...belief } = demo.run[demo.step];
  const last = guesses[guesses.length - 1];
  const best = bestOf(guesses);
  const another = () => setDemo(newDemo(Math.floor(Math.random() * 2 ** 32)));

  return (
    <div>
      <PeakChart
        label={`Chart of result against recipe. The algorithm has tested ${guesses.map((g) => `recipe ${g.setting}, result ${g.score}`).join('; ')}. The best possible recipe is ${demo.curve.indexOf(100)}.`}
        you={[]} algorithm={guesses} belief={belief} truth={demo.curve}
        markers={next ? [{ setting: next.setting, text: 'next test' }] : []}
      />
      <div className="mt-3 space-y-4">
        <Legend show={['truth', 'algorithm', 'mean', 'sd']} />
        {/* Room for the longest sentence, so the buttons stay put. */}
        <p aria-live="polite" className="min-h-[4.5rem] text-sm text-foreground sm:min-h-10">
          <strong className="font-semibold">Test {guesses.length} of {GUESSES}:</strong> recipe {last.setting} scored {last.score}.{' '}
          {!next ? `Its best is ${best.score} out of 100, after ${GUESSES} tests. Trying every recipe would take 101.`
            : next.why === 'explore' ? 'Next it tries an area it is still unsure about.'
              : 'Next it looks close to its best result so far.'}
        </p>
        <div className="flex flex-wrap gap-2">
          {/* One button for both, so focus stays on it after the last test. */}
          <button type="button" className={primaryButton} onClick={() => (next ? setDemo({ ...demo, step: demo.step + 1 }) : another())}>
            {next ? 'Run the next test' : 'Try another curve'}
          </button>
          <a href="#research" onClick={() => showTab('research')} className={plainButton}>Play against it</a>
        </div>
      </div>
    </div>
  );
}
