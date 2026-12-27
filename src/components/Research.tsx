import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { MedalIcon } from '@/components/icons';
import { reveal } from '@/lib/motion';
import { showTab } from '@/lib/show-tab';
import { useAsync } from '@/hooks/useAsync';
import {
  loadResearchContent,
  visiblePublications,
  type ResearchConference,
  type ResearchBook,
} from '@/lib/content';
import { focusRing, plainButton } from './PeakChart';
import { RecipeSearch } from './RecipeSearch';
import { Section, textLink } from './Section';
import { Skeleton } from './Skeleton';

const FIRST_TALKS = 6;
const ME = /(J\. P\. D\. Angeles|J\. Angeles)/;

const Authors = ({ names }: { names: string }) => (
  <p className="mt-1 text-sm">
    {names.split(ME).map((part, i) => (ME.test(part) ? <strong key={i} className="font-semibold text-foreground">{part}</strong> : part))}
  </p>
);

function Manuscripts({ title, papers }: { title: string; papers: { title: string; authors: string; journal: string }[] }) {
  if (!papers.length) return null;
  return (
    <div>
      <h4 className="text-sm font-medium text-foreground">{title}</h4>
      <ul className="mt-3 space-y-5">
        {papers.map((p) => (
          <li key={p.title}>
            <p className="font-medium leading-snug text-foreground">{p.title}</p>
            <Authors names={p.authors} />
            <p className="mt-0.5 text-sm italic">{p.journal}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Publications({ papers, books }: { papers: ReturnType<typeof visiblePublications>; books: ResearchBook[] }) {
  const { peerReviewed, submitted, inPreparation } = papers;
  return (
    <Section id="research-publications" title="Publications">
      <ul className="mt-5 space-y-7">
        {peerReviewed.map((p) => (
          <li key={p.doi}>
            <h4 className="font-medium leading-snug text-foreground">{p.title}</h4>
            <Authors names={p.authors} />
            <p className="mt-0.5 text-sm"><em>{p.journal}</em> {p.volume}({p.issue}), {p.pages}, {p.month} {p.year}</p>
            <a href={p.doi} target="_blank" rel="noopener noreferrer" className={`mt-1 inline-block text-sm ${textLink}`}>Read the paper</a>
          </li>
        ))}
        {books.map((b) => (
          <li key={b.url}>
            <h4 className="font-medium leading-snug text-foreground">{b.title}</h4>
            <p className="mt-1 text-sm">Book, {b.publisher}, {b.year}. My role: {b.roles.join(', ')}.</p>
            <p className="mt-1 max-w-[70ch] text-sm leading-relaxed">{b.description}</p>
            <details className="mt-1 text-sm">
              <summary className={`cursor-pointer rounded py-1 text-foreground ${focusRing}`}>{b.authors.split(/, (?:and )?/).length} authors</summary>
              <Authors names={b.authors} />
            </details>
            <a href={b.url} target="_blank" rel="noopener noreferrer" className={`mt-1 inline-block text-sm ${textLink}`}>See the book</a>
          </li>
        ))}
      </ul>
      {submitted.length + inPreparation.length > 0 && (
        <div className="mt-8 grid gap-8 md:grid-cols-2 md:gap-10">
          <Manuscripts title="Submitted" papers={submitted} />
          <Manuscripts title="In preparation" papers={inPreparation} />
        </div>
      )}
    </Section>
  );
}

const yearOf = (c: ResearchConference) => c.date.slice(-4);

function Talks({ talks }: { talks: ResearchConference[] }) {
  const [firstAuthor, setFirstAuthor] = useState(false);
  const [all, setAll] = useState(false);
  const matching = firstAuthor ? talks.filter((t) => t.authors.search(ME) === 0) : talks;
  const shown = all ? matching : matching.slice(0, FIRST_TALKS);
  return (
    <Section id="research-talks" title="Conference papers and talks">
      <label className="mt-3 inline-flex items-center gap-2 py-1 text-sm text-foreground">
        <input type="checkbox" checked={firstAuthor} onChange={(e) => setFirstAuthor(e.target.checked)} className={`h-4 w-4 accent-primary ${focusRing}`} />
        Only where I am first author
      </label>
      <ol className="mt-3">
        {/* Talks fold away and open up, so the ones that stay glide to their new place. */}
        <AnimatePresence initial={false}>
        {shown.map((t, i) => {
          const newYear = i === 0 || yearOf(shown[i - 1]) !== yearOf(t);
          return (
            <motion.li
              key={t.title}
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1, transition: { duration: 0.3, ease: [0.22, 1, 0.36, 1], delay: all && !firstAuthor ? Math.max(0, i - FIRST_TALKS) * 0.03 : 0 } }}
              exit={{ height: 0, opacity: 0, transition: { duration: 0.25, ease: [0.22, 1, 0.36, 1] } }}
              className="overflow-hidden"
            >
            <div className={`grid gap-x-6 py-3 sm:grid-cols-[3rem_1fr] ${newYear ? 'border-t border-muted-foreground/30' : ''}`}>
              <p className={`text-sm font-medium tabular-nums text-foreground ${newYear ? '' : 'sr-only sm:not-sr-only sm:invisible'}`}>{yearOf(t)}</p>
              <div className="min-w-0">
                <p className="font-medium leading-snug text-foreground">{t.title}</p>
                {t.award && (
                  <p className="mt-1.5 inline-flex items-center gap-1.5 rounded-full bg-primary px-2.5 py-0.5 text-xs font-medium text-primary-foreground">
                    <MedalIcon className="h-3.5 w-3.5" aria-hidden="true" /> {t.award}
                  </p>
                )}
                <Authors names={t.authors} />
                <p className="mt-0.5 text-sm">
                  {[t.venue, t.location, t.date].filter(Boolean).join(' · ')}
                  {t.reference && <> · <span className="whitespace-nowrap">Paper {t.reference}</span></>}
                </p>
              </div>
            </div>
            </motion.li>
          );
        })}
        </AnimatePresence>
      </ol>
      {matching.length > FIRST_TALKS && (
        <button type="button" aria-expanded={all} onClick={() => setAll(!all)} className={`mt-3 ${plainButton}`}>
          {all ? 'Show fewer' : `Show all ${matching.length}`}
        </button>
      )}
    </Section>
  );
}

export function Research() {
  const research = useAsync(loadResearchContent);

  if (research.status === 'loading') return <Skeleton label="Loading research content…" />;
  if (research.status === 'error') {
    return <p className="text-destructive">Unable to load research content. Please try again later.</p>;
  }

  const papers = visiblePublications(research.data.publications);
  const { books, conferences } = research.data;

  return (
    <motion.div variants={reveal} initial="hidden" whileInView="show" viewport={{ once: true }} className="text-muted-foreground sm:p-2">
      <h2 className="max-w-[24ch] text-balance font-display text-[length:var(--step-h2)] font-medium leading-[1.12] tracking-tight text-foreground sm:max-w-[30ch]">
        How do you find the right nanoparticle recipe without testing them all?
      </h2>
      <p className="mt-4 max-w-[62ch] leading-relaxed">
        That is the question behind my PhD in Materials Science at the University of the Philippines. I use Bayesian optimization: an algorithm learns from each experiment and suggests the next one worth running.
      </p>
      <RecipeSearch />
      <a href="#about" onClick={() => showTab('about', 'about-game')} className={`mt-4 inline-block ${textLink}`}>Try the idea in a short game</a>

      <Publications papers={papers} books={books} />
      <Talks talks={conferences} />
    </motion.div>
  );
}
