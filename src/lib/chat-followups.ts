import { CHAT_CARDS } from '@/content/chat-cards';
import { CHAT_ANSWERS, instantAnswer } from '@/content/chat-answers';
import { splitReply } from '@/lib/chat-reply';

/**
 * Up to three next questions for a reply. Chosen here, not by the AI: no extra
 * wait, and each one is something the site can answer.
 */
export function followUps(reply: string, asked: readonly string[]): string[] {
  const { cardIds, text } = splitReply(reply);
  const card = CHAT_CARDS.find((c) => cardIds.includes(c.id)) ??
    CHAT_CARDS.find((c) => c.tab === 'projects' && text.includes(c.title) && cardIds.length === 0);
  const about: Record<string, string[]> = {
    projects: card ? [`What is ${card.title} built with?`, 'What has he built?'] : [],
    'creative-coding': ['What is creative coding?'],
    photography: ['What photography awards does he have?'],
    awards: ['What does he photograph?'],
  };
  const candidates = [...(card ? about[card.tab] : []), ...CHAT_ANSWERS.map((a) => a.question)];
  // Two wordings of one prepared question share an answer, so compare those.
  const same = (q: string) => instantAnswer(q) ?? q.toLowerCase();
  const done = new Set([...asked.map(same), reply]);
  return [...new Set(candidates)].filter((q) => !done.has(same(q))).slice(0, 3);
}
