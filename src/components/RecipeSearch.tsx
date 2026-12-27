import { useRef } from 'react';
import { useInView } from 'framer-motion';

const COLS = 14;
const ROWS = 7;
/** Grid places tested, in order. The last is the best recipe. */
const TESTS = [[2, 5], [7, 5], [12, 4], [9, 1], [11, 3], [10, 2]];
const BEST = TESTS[TESTS.length - 1];
const at = (n: number) => 12 + n * 24;
/** How good a recipe is, 0 to 1: one smooth hill around the best. */
const score = (x: number, y: number) => Math.exp(-(((x - BEST[0]) / 3.2) ** 2 + ((y - BEST[1]) / 2) ** 2));

/** The thesis question as a picture: a few tests, then the search closes in on the best recipe. Plays once. */
export function RecipeSearch() {
  const ref = useRef<HTMLElement>(null);
  const awake = useInView(ref, { once: true, amount: 0.6 });
  return (
    <figure ref={ref} className={`mt-6 max-w-md ${awake ? 'recipe-awake' : ''}`}>
      <svg viewBox={`0 0 ${COLS * 24} ${ROWS * 24}`} role="img" aria-label={`A field of ${COLS * ROWS} dots, one per possible recipe. ${TESTS.length} are tested, and the last one is the best.`} className="block w-full">
        {Array.from({ length: COLS * ROWS }, (_, i) => {
          const x = i % COLS;
          const y = Math.floor(i / COLS);
          const s = score(x, y);
          return (
            <circle key={i} cx={at(x)} cy={at(y)} r={2.2 + 5 * s} className="recipe-dot fill-foreground" fillOpacity={0.15 + 0.2 * s}
              style={{ animationDelay: `${2200 + 60 * Math.hypot(x - BEST[0], y - BEST[1])}ms` }} />
          );
        })}
        {TESTS.map(([x, y], i) => (
          <circle key={i} cx={at(x)} cy={at(y)} r={i === TESTS.length - 1 ? 9 : 7} style={{ animationDelay: `${200 + i * 360}ms` }}
            className={`recipe-test ${i === TESTS.length - 1 ? 'fill-gold' : 'fill-foreground'}`} />
        ))}
        <circle cx={at(BEST[0])} cy={at(BEST[1])} r="16" strokeWidth="2" className="recipe-ring fill-none stroke-gold" />
      </svg>
      <figcaption className="mt-2 text-xs">
        Each dot is a possible recipe. The search tests {TESTS.length}, not all {COLS * ROWS}. This is an illustration, not my data.
      </figcaption>
    </figure>
  );
}
