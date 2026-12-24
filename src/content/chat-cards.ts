import { AWARDS } from './awards';
import { CREATIVE_GALLERIES, PHOTO_GALLERIES, type Gallery } from './galleries';
import { PROJECTS } from './projects';

// Cards the chat can show. The model only names an id, as [[card:<id>]]; every
// word and link on the card comes from the site's own content below.
export interface ChatCard {
  id: string;
  title: string;
  lines: readonly string[];
  image?: string;
  /** Tab the card's main link opens, and that link's text. */
  tab: 'projects' | 'awards' | 'photography' | 'creative-coding';
  tabLabel: string;
  external?: { url: string; label: string };
}

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

const galleryCard = (tab: 'photography' | 'creative-coding', tabLabel: string) => (g: Gallery): ChatCard => ({
  id: `gallery:${slug(g.title)}`,
  title: g.title,
  lines: [g.description],
  image: g.images[0],
  tab,
  tabLabel,
});

export const CHAT_CARDS: readonly ChatCard[] = [
  ...PROJECTS.map((p): ChatCard => ({
    id: `project:${slug(p.title)}`,
    title: p.title,
    lines: [p.description],
    image: p.media.webp ?? p.media.png,
    tab: 'projects',
    tabLabel: 'Open Projects',
    external: { url: p.url, label: p.ctaLabel },
  })),
  ...AWARDS.photography.international.map((a): ChatCard => ({
    id: `award:${slug(a.title)}`,
    title: a.title,
    lines: a.achievements ?? [a.achievement],
    tab: 'awards',
    tabLabel: 'Open Awards',
  })),
  ...PHOTO_GALLERIES.map(galleryCard('photography', 'Open Photography')),
  ...CREATIVE_GALLERIES.map(galleryCard('creative-coding', 'Open Creative Coding')),
];
