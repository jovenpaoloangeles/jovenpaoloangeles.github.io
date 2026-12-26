import { useState } from 'react';
import { motion } from 'framer-motion';
import { Award, ChevronDown } from 'lucide-react';
import { reveal } from '@/lib/motion';
import { showTab } from '@/lib/show-tab';
import { useAsync } from '@/hooks/useAsync';
import {
  loadResearchContent,
  visiblePublications,
  type Certification,
  type ResearchConference,
  type ResearchBook,
  type ResearchExperience,
} from '@/lib/content';
import { focusRing, plainButton } from './PeakChart';
import { Section, textLink } from './Section';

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

const publicationsTitle = (papers: ReturnType<typeof visiblePublications>) =>
  Object.values(papers).some((group) => group.length) ? 'Publications' : 'Book';

function Publications({ papers, books }: { papers: ReturnType<typeof visiblePublications>; books: ResearchBook[] }) {
  const { peerReviewed, submitted, inPreparation } = papers;
  return (
    <Section id="research-publications" title={publicationsTitle(papers)}>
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
        {shown.map((t, i) => {
          const newYear = i === 0 || yearOf(shown[i - 1]) !== yearOf(t);
          return (
            <li key={t.title} className={`grid gap-x-6 py-3 sm:grid-cols-[3rem_1fr] ${newYear ? 'border-t border-muted-foreground/30' : ''}`}>
              <p className={`text-sm font-medium tabular-nums text-foreground ${newYear ? '' : 'sr-only sm:not-sr-only sm:invisible'}`}>{yearOf(t)}</p>
              <div className="min-w-0">
                <p className="font-medium leading-snug text-foreground">{t.title}</p>
                {t.award && (
                  <p className="mt-1.5 inline-flex items-center gap-1.5 rounded-full bg-primary px-2.5 py-0.5 text-xs font-medium text-primary-foreground">
                    <Award className="h-3.5 w-3.5" aria-hidden="true" /> {t.award}
                  </p>
                )}
                <Authors names={t.authors} />
                <p className="mt-0.5 text-sm">
                  {[t.venue, t.location, t.date].filter(Boolean).join(' · ')}
                  {t.reference && <> · <span className="whitespace-nowrap">Paper {t.reference}</span></>}
                </p>
              </div>
            </li>
          );
        })}
      </ol>
      {matching.length > FIRST_TALKS && (
        <button type="button" aria-expanded={all} onClick={() => setAll(!all)} className={`mt-3 ${plainButton}`}>
          {all ? 'Show fewer' : `Show all ${matching.length}`}
        </button>
      )}
    </Section>
  );
}

const summary = `flex cursor-pointer list-none items-start gap-3 rounded py-4 [&::-webkit-details-marker]:hidden ${focusRing}`;
const Arrow = () => <ChevronDown className="mt-1 h-4 w-4 shrink-0 transition-transform group-open:rotate-180 motion-reduce:transition-none" aria-hidden="true" />;

const placeOf = (job: ResearchExperience) => [job.organization, job.project].filter(Boolean).join(' · ');

/** `nested`: under a heading that already names the place. */
const Job = ({ job, nested = false }: { job: ResearchExperience; nested?: boolean }) => (
  <details className={`group ${nested ? '' : 'border-t border-muted-foreground/30'}`}>
    <summary className={summary}>
      <span className="grid min-w-0 flex-1 gap-x-6 sm:grid-cols-[1fr_auto]">
        <span className="font-medium text-foreground">{job.title}</span>
        <span className="order-last text-sm tabular-nums sm:order-none sm:max-w-[16rem] sm:text-right">{job.dateRange}</span>
        {!nested && <span className="text-sm sm:col-span-2">{placeOf(job)}</span>}
      </span>
      <Arrow />
    </summary>
    <div className="space-y-3 pb-5 pr-7 text-sm leading-relaxed">
      {job.keyAchievements && <p className="text-foreground">{job.keyAchievements}</p>}
      {job.details && <ul className="list-disc space-y-1 pl-5">{job.details.map((d) => <li key={d}>{d}</li>)}</ul>}
      {job.techniques && <p><span className="font-medium text-foreground">Methods:</span> {job.techniques}</p>}
    </div>
  </details>
);

/** Several roles in one project, newest first: one heading, then a line that joins the roles. */
const Roles = ({ jobs }: { jobs: ResearchExperience[] }) => (
  <div className="border-t border-muted-foreground/30 pb-2 pt-4">
    <p className="font-medium text-foreground">{jobs[0].project}</p>
    <p className="text-sm">{jobs[0].organization} · {jobs[jobs.length - 1].dateRange.split(' - ')[0]} - {jobs[0].dateRange.split(' - ')[1]}</p>
    <ol className="ml-1 mt-2">
      {jobs.map((job, i) => (
        <li key={job.dateRange} className="relative pl-6">
          <span aria-hidden="true" className={`absolute left-0 w-px bg-muted-foreground/50 ${i === 0 ? 'top-7' : 'top-0'} ${i === jobs.length - 1 ? 'h-7' : 'bottom-0'}`} />
          <span aria-hidden="true" className="absolute -left-1 top-6 h-[9px] w-[9px] rounded-full bg-primary" />
          <Job job={job} nested />
        </li>
      ))}
    </ol>
  </div>
);

/** Neighboring jobs at the same place, together. */
const byPlace = (jobs: ResearchExperience[]) =>
  jobs.reduce<ResearchExperience[][]>((places, job) => {
    const last = places[places.length - 1];
    if (last && placeOf(last[0]) === placeOf(job)) last.push(job);
    else places.push([job]);
    return places;
  }, []);

const JOB_GROUPS = [
  { id: 'ai', title: 'AI and data' },
  { id: 'lab', title: 'Laboratory research' },
] as const satisfies readonly { id: ResearchExperience['group']; title: string }[];

const Certificate = ({ certification: { title, details, courses } }: { certification: Certification }) => {
  const heading = (
    <span className="min-w-0 flex-1">
      <span className="block font-medium text-foreground">{title}</span>
      <span className="block text-sm">{details}</span>
    </span>
  );
  if (!courses) return <div className="border-t border-muted-foreground/30 py-4">{heading}</div>;
  return (
    <details className="group border-t border-muted-foreground/30">
      <summary className={summary}>
        {heading}
        <span className="shrink-0 text-sm">{courses.length} courses</span>
        <Arrow />
      </summary>
      <ul className="grid gap-x-8 gap-y-3 pb-5 text-sm sm:grid-cols-2">
        {courses.map((c) => (
          <li key={c.license}>
            <span className="block text-foreground">{c.name}</span>
            <span className="text-xs">{c.date} · License {c.license}</span>
          </li>
        ))}
      </ul>
    </details>
  );
};

export function Research() {
  const research = useAsync(loadResearchContent);

  if (research.status === 'loading') return <p className="text-muted-foreground">Loading research content…</p>;
  if (research.status === 'error') {
    return <p className="text-destructive">Unable to load research content. Please try again later.</p>;
  }

  const papers = visiblePublications(research.data.publications);
  const { books, conferences, experiences, certifications = [] } = research.data;
  const contents = [
    ['research-talks', 'Papers and talks', conferences.length],
    // Published work only; the manuscripts are listed but not counted.
    ['research-publications', publicationsTitle(papers), papers.peerReviewed.length + books.length],
    ['research-experience', 'Experience', experiences.length],
    ['research-certifications', 'Certifications', certifications.length],
  ] as const;

  return (
    <motion.div variants={reveal} initial="hidden" whileInView="show" viewport={{ once: true }} className="text-muted-foreground sm:p-2">
      <h2 className="max-w-[24ch] text-balance font-display text-[length:var(--step-h2)] font-medium leading-[1.12] tracking-tight text-foreground sm:max-w-[30ch]">
        How do you find the right nanoparticle recipe without testing them all?
      </h2>
      <p className="mt-4 max-w-[62ch] leading-relaxed">
        That is the question behind my PhD in Materials Science at the University of the Philippines. I use Bayesian optimization: an algorithm learns from each experiment and suggests the next one worth running.
      </p>
      <a href="#about" onClick={() => showTab('about', 'about-game')} className={`mt-4 inline-block ${textLink}`}>Try the idea in a short game</a>

      {/* Buttons, not links: the page's hash names the tab. */}
      <nav aria-label="Research sections" className="mt-8 flex flex-wrap gap-2">
        {contents.map(([id, label, count]) => (
          <button key={id} type="button" onClick={() => document.getElementById(id)?.scrollIntoView({ block: 'start' })} className={plainButton}>
            {label} <span className="tabular-nums text-muted-foreground">{count}</span>
          </button>
        ))}
      </nav>

      <Talks talks={conferences} />
      <Publications papers={papers} books={books} />

      <Section id="research-experience" title="Experience">
        {JOB_GROUPS.map((group) => (
          <div key={group.id} className="mt-6 border-b border-muted-foreground/30">
            <h4 className="pb-3 text-sm font-medium text-foreground">{group.title}</h4>
            {byPlace(experiences.filter((job) => job.group === group.id)).map((jobs) => (
              jobs.length > 1 ? <Roles key={jobs[0].dateRange} jobs={jobs} /> : <Job key={jobs[0].dateRange} job={jobs[0]} />
            ))}
          </div>
        ))}
      </Section>

      {certifications.length > 0 && (
        <Section id="research-certifications" title="Certifications">
          <div className="mt-5">{certifications.map((c) => <Certificate key={c.title} certification={c} />)}</div>
        </Section>
      )}
    </motion.div>
  );
}
