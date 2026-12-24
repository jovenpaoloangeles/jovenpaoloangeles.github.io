import { AWARDS } from './awards';
import { PROJECTS } from './projects';

// Answers shown at once, without calling the AI. Facts come from the site's own
// content; update these when the About text or the roles change.
export interface ChatAnswer {
  question: string;
  /** Other wordings that get the same answer. Case and punctuation are ignored. */
  also: readonly string[];
  answer: string;
}

const list = (items: readonly string[]) => items.map((i) => `- ${i}`).join('\n');

export const CHAT_ANSWERS: readonly ChatAnswer[] = [
  {
    question: 'What does Joven do?',
    also: ['Who is Joven?', 'Who is he?', 'What does he do?', 'What is his job?', 'Tell me about Joven', 'Tell me about him'],
    answer:
      'Joven is a Senior AI Engineer at DOST-ASTI and a PhD candidate in Materials Science at the University of the Philippines. ' +
      'He builds retrieval-augmented generation (RAG) and multi-agent systems for government use, and uses Bayesian optimization to speed up nanoparticle synthesis. ' +
      'He is also a photographer and creative coder.',
  },
  {
    question: 'What is his research about?',
    also: ['What is his research?', 'What does he research?', "What is Joven's research about?", 'What is his thesis about?', 'What is his PhD about?'],
    answer:
      'His PhD thesis is on a Bayesian optimization framework for accelerated nanoparticle synthesis. ' +
      'The goal is to reach the material you want with fewer experiments, so research costs less time and money. ' +
      'The [Research tab](#research) lists his publications and conference talks.',
  },
  {
    question: 'What has he built?',
    also: ['What projects has he built?', 'What are his projects?', 'What are his projects', 'Show me his projects', 'What did he build?', 'What projects does he have?'],
    answer: `The [Projects tab](#projects) shows:\n${list(PROJECTS.map((p) => p.title))}\n\nAsk me about any of them.`,
  },
  {
    question: 'What photography awards does he have?',
    also: ['What awards does he have?', 'What are his awards?', 'What are his photography awards?', 'Did he win any awards?'],
    answer:
      `International photography awards:\n${list(AWARDS.photography.international.map((a) => `**${a.title}:** ${(a.achievements ?? [a.achievement]).join('; ')}`))}` +
      '\n\nHis scholarships and exhibits are in the [Awards tab](#awards).',
  },
  {
    question: 'How can I contact him?',
    also: ['How can I contact Joven?', 'How do I contact him?', 'How do I contact Joven?', 'How do I reach him?', 'Contact', 'What is his email?', 'Can I work with him?', 'Is he open to collaboration?', 'How can I collaborate with him?'],
    answer:
      'Email him at [jovenpaoloangeles@gmail.com](mailto:jovenpaoloangeles@gmail.com), or use **Message him** at the top of this chat. ' +
      'He welcomes collaborations. He is also on [GitHub](https://github.com/jovenpaoloangeles) and [Instagram](https://instagram.com/jovenpaolo).',
  },
  {
    question: 'Can I see his CV?',
    also: ["Can I see Joven's CV?", 'Where is his CV?', 'CV', 'Resume', 'Can I see his resume?', 'Download CV'],
    answer: 'Yes: [open his CV (PDF)](/Angeles_CV.pdf).',
  },
];

const key = (s: string) => s.toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
const BY_KEY = new Map(CHAT_ANSWERS.flatMap((a) => [a.question, ...a.also].map((q) => [key(q), a.answer])));

/** The prepared answer when the whole question matches one, else undefined. */
export const instantAnswer = (question: string): string | undefined => BY_KEY.get(key(question));
