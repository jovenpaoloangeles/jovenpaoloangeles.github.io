import { useRef } from 'react';
import { motion, useInView } from 'framer-motion';
import { CaretDownIcon, DownloadSimpleIcon, EnvelopeSimpleIcon } from '@/components/icons';
import { reveal } from '@/lib/motion';
import { useAsync } from '@/hooks/useAsync';
import { loadResearchContent, type Certification, type ResearchExperience } from '@/lib/content';
import { focusRing, plainButton, primaryButton } from './PeakChart';
import { Fold } from './Fold';
import { Section } from './Section';
import { Skeleton } from './Skeleton';

/** The newest jobs start open, so a recruiter sees what he does now without a click. */
const OPEN_JOBS = 2;

const summary = `flex cursor-pointer list-none items-start gap-3 rounded py-4 [&::-webkit-details-marker]:hidden ${focusRing}`;
const Arrow = () => <CaretDownIcon className="mt-1 h-4 w-4 shrink-0 transition-transform group-open:rotate-180 group-data-[closing]:!rotate-0 motion-reduce:transition-none" aria-hidden="true" />;

const placeOf = (job: ResearchExperience) => [job.organization, job.project].filter(Boolean).join(' · ');

/** `nested`: under a heading that already names the place. */
const Job = ({ job, nested = false, open }: { job: ResearchExperience; nested?: boolean; open: boolean }) => (
  <Fold open={open} className={nested ? '' : 'border-t border-muted-foreground/30'} summaryClass={summary} summary={
    <>
      <span className="grid min-w-0 flex-1 gap-x-6 sm:grid-cols-[1fr_auto]">
        <span className="font-medium text-foreground">{job.title}</span>
        <span className="order-last text-sm tabular-nums sm:order-none sm:max-w-[16rem] sm:text-right">{job.dateRange}</span>
        {!nested && <span className="text-sm sm:col-span-2">{placeOf(job)}</span>}
        {/* Readable without opening. */}
        {job.keyAchievements && <span className="order-last mt-2 text-sm leading-relaxed text-foreground sm:order-none sm:col-span-2">{job.keyAchievements}</span>}
      </span>
      <Arrow />
    </>
  }>
    <div className="space-y-3 pb-5 pr-7 text-sm leading-relaxed">
      {job.details && <ul className="list-disc space-y-1 pl-5">{job.details.map((d) => <li key={d}>{d}</li>)}</ul>}
      {job.techniques && <p><span className="font-medium text-foreground">Methods:</span> {job.techniques}</p>}
    </div>
  </Fold>
);

/** Several roles in one project, newest first: one heading, then a line that joins the roles. */
const Roles = ({ jobs, isOpen }: { jobs: ResearchExperience[]; isOpen: (job: ResearchExperience) => boolean }) => {
  const ref = useRef<HTMLDivElement>(null);
  const seen = useInView(ref, { once: true, amount: 0.3 });
  return (
  <div ref={ref} className={`border-t border-muted-foreground/30 pb-2 pt-4 ${seen ? 'career-in' : ''}`}>
    <p className="font-medium text-foreground">{jobs[0].project}</p>
    <p className="text-sm">{jobs[0].organization} · {jobs[jobs.length - 1].dateRange.split(' - ')[0]} - {jobs[0].dateRange.split(' - ')[1]}</p>
    <ol className="ml-1 mt-2">
      {jobs.map((job, i) => (
        <li key={job.dateRange} className="relative pl-6">
          <span aria-hidden="true" style={{ animationDelay: `${i * 350}ms` }} className={`career-line absolute left-0 w-px bg-muted-foreground/50 ${i === 0 ? 'top-7' : 'top-0'} ${i === jobs.length - 1 ? 'h-7' : 'bottom-0'}`} />
          <span aria-hidden="true" style={{ animationDelay: `${i * 350}ms` }} className="career-stop absolute -left-1 top-6 h-[9px] w-[9px] rounded-full bg-primary" />
          <Job job={job} nested open={isOpen(job)} />
        </li>
      ))}
    </ol>
  </div>
  );
};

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
    <Fold className="border-t border-muted-foreground/30" summaryClass={summary} summary={
      <>
        {heading}
        <span className="shrink-0 text-sm">{courses.length} courses</span>
        <Arrow />
      </>
    }>
      <ul className="grid gap-x-8 gap-y-3 pb-5 text-sm sm:grid-cols-2">
        {courses.map((c) => (
          <li key={c.license}>
            <span className="block text-foreground">{c.name}</span>
            <span className="text-xs">{c.date} · License {c.license}</span>
          </li>
        ))}
      </ul>
    </Fold>
  );
};

export function Experience() {
  const research = useAsync(loadResearchContent);

  if (research.status === 'loading') return <Skeleton label="Loading work experience…" />;
  if (research.status === 'error') {
    return <p className="text-destructive">Unable to load work experience. Please try again later.</p>;
  }

  const { experiences, certifications = [] } = research.data;
  const isOpen = (job: ResearchExperience) => experiences.indexOf(job) < OPEN_JOBS;

  return (
    <motion.div variants={reveal} initial="hidden" whileInView="show" viewport={{ once: true }} className="text-muted-foreground sm:p-2">
      <h2 className="max-w-[24ch] text-balance font-display text-[length:var(--step-h2)] font-medium leading-[1.12] tracking-tight text-foreground sm:max-w-[30ch]">
        Senior AI Engineer with 10+ years in research and development
      </h2>
      <p className="mt-4 max-w-[62ch] leading-relaxed">
        I build AI systems for government at the DOST Advanced Science and Technology Institute. Before that, I worked in materials science laboratories.
      </p>
      <div className="mt-6 flex flex-wrap gap-3">
        <a href="/Angeles_CV.pdf" download="Joven-Paolo-Angeles-Academic-CV.pdf" className={`inline-flex items-center gap-2 ${primaryButton}`}>
          <DownloadSimpleIcon className="act-drop h-4 w-4" aria-hidden="true" /> Download CV
        </a>
        <a href="mailto:jovenpaoloangeles@gmail.com" className={`inline-flex items-center gap-2 ${plainButton}`}>
          <EnvelopeSimpleIcon className="act-lift h-4 w-4" aria-hidden="true" /> Email me
        </a>
      </div>

      {JOB_GROUPS.map((group) => (
        <Section key={group.id} id={`experience-${group.id}`} title={group.title}>
          <div className="mt-5">
            {byPlace(experiences.filter((job) => job.group === group.id)).map((jobs) => (
              jobs.length > 1
                ? <Roles key={jobs[0].dateRange} jobs={jobs} isOpen={isOpen} />
                : <Job key={jobs[0].dateRange} job={jobs[0]} open={isOpen(jobs[0])} />
            ))}
          </div>
        </Section>
      ))}

      {certifications.length > 0 && (
        <Section id="experience-certifications" title="Certifications">
          <div className="mt-5">{certifications.map((c) => <Certificate key={c.title} certification={c} />)}</div>
        </Section>
      )}
    </motion.div>
  );
}
