import { ABOUT_CONTACT, ABOUT_DOORS, ABOUT_HOME_LAB, ABOUT_INTRO, ABOUT_NOW, ABOUT_PATH } from './about';
import activities from './activities.json';
import { AWARDS } from './awards';
import { CHAT_CARDS } from './chat-cards';
import { CREATIVE_GALLERIES, PHOTO_GALLERIES } from './galleries';
import { PROJECTS } from './projects';
import research from './research.json';
import { visiblePublications } from '@/lib/content';
import { TECHSTACK_DOMAINS, toolsByDomain } from './techstack';

// Turns the site's content into the text the chat answers from. Only
// scripts/build-chat-knowledge.mjs imports this; it is not in the site bundle.

const section = (title: string, lines: string[]) => (lines.length ? `## ${title}\n${lines.join('\n')}` : '');

const aboutText = (): string[] => [
  ABOUT_INTRO.headline,
  ABOUT_INTRO.text,
  ...ABOUT_DOORS.map((d) => `- ${d.title}: ${d.text}`),
  `- His path: ${ABOUT_PATH.text} ${ABOUT_PATH.stops.map((p) => `${p.when} ${p.title}: ${p.text}`).join(' ')}`,
  `- What he is doing now (${ABOUT_NOW.updated}): ${ABOUT_NOW.items.join(' ')}`,
  `- Home lab: ${ABOUT_HOME_LAB.text} ${ABOUT_HOME_LAB.rooms.map((r) => `${r.title}: ${r.uses.map((u) => `${u.name} (${u.note})`).join(', ')}.`).join(' ')}`,
  '- PRINT3D.MNL website: https://print3dmnl.vercel.app/',
  ABOUT_CONTACT,
];

export function buildKnowledge(): string {
  const pubs = visiblePublications(research.publications);
  const tools = toolsByDomain();
  return [
    section('About', aboutText()),
    section('Work and research experience (Experience tab)', research.experiences.map((e) =>
      [`- ${e.title}, ${[e.project, e.organization].filter(Boolean).join(', ')} (${e.dateRange})`, e.keyAchievements ?? (e.details ? '' : 'The website does not describe his duties in this role yet'), e.techniques && `Techniques: ${e.techniques}`, ...(e.details ?? [])]
        .filter(Boolean).join(' | '))),
    section('Peer-reviewed publications', pubs.peerReviewed.map((p) =>
      `- "${p.title}", ${p.authors}, ${p.journal} ${p.volume}(${p.issue}) ${p.pages}, ${p.month} ${p.year}, ${p.doi}`)),
    section('Unpublished manuscripts (titles only)', [...pubs.submitted, ...pubs.inPreparation].map((p) =>
      `- "${p.title}", ${p.authors}, ${p.journal}, ${p.status}`)),
    section('Conference presentations', research.conferences.map((c) =>
      `- "${c.title}", ${c.authors}, ${c.venue}, ${c.date}${c.award ? `. ${c.award}` : ''}`)),
    section('Books', research.books.map((b) =>
      `- "${b.title}", ${b.publisher} ${b.year}, role: ${b.roles.join(', ')}. ${b.description} ${b.url}`)),
    section('Certifications (Experience tab)', research.certifications.map((c) =>
      `- ${c.title}${c.courses ? `, ${c.details}: ${c.courses.map((x) => `${x.name} (${x.date})`).join('; ')}` : ''}`)),
    section('Projects', [
      ...PROJECTS.map((p) =>
        [`- ${p.title} (${p.group} project): ${p.description}`, p.role && `His role: ${p.role}`, p.stack && `Stack: ${p.stack}.`, p.url]
          .filter(Boolean).join(' ')),
      '- Find the Peak: a short lesson and a small game in the About tab, under "Try the idea behind my research". The lesson uses a made-up search for buried gold to show Bayesian updating, Gaussian processes and expected improvement in four steps. In the game the visitor has 6 guesses to find the highest point of a hidden curve, then sees how a Bayesian optimization algorithm spent its 6 guesses on the same curve. The curves are simulated; it is a toy, not his research data.',
    ]),
    section('Academic awards', AWARDS.academic.map((a) =>
      `- ${a.title}, ${a.organization}. ${a.description}. ${a.period ?? a.periods?.join('; ')}`)),
    section('Photography awards (exact results)', AWARDS.photography.international.map((a) =>
      `- ${a.title}: ${a.achievement ?? a.achievements?.join('; ')}`)),
    section('Photography exhibitions', AWARDS.photography.exhibitions.map((e) => `- ${e.title}: ${e.details}`)),
    section('Photography galleries', PHOTO_GALLERIES.map((g) => `- ${g.title}: ${g.description}`)),
    section('Creative coding', CREATIVE_GALLERIES.map((g) => `- ${g.title}: ${g.description}${g.sketch ? ' Press Play on its tile for a live version that reacts to the cursor.' : ''}`)),
    section('Tech stack', TECHSTACK_DOMAINS.map((d) =>
      `- ${d.name}: ${tools[d.id].map((t) => t.name).join(', ')}`)),
    section('Activity timeline, newest first', [...activities]
      .sort((a, b) => b.timestamp.localeCompare(a.timestamp))
      .map((a) => `- ${a.timestamp.slice(0, 7)}: ${a.title}. ${a.content}`)),
    section('Cards you can show', CHAT_CARDS.map((c) => `- [[card:${c.id}]] ${c.title}`)),
  ].filter(Boolean).join('\n\n');
}
