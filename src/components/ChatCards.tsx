import { CHAT_CARDS, type ChatCard } from '@/content/chat-cards';
import { imageVariant } from '@/lib/images';

const linkClass = 'rounded text-xs font-semibold text-foreground underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';

// The hash link itself switches the tab (App listens for hashchange). On phones
// the tabs sit below the profile, so bring the opened one into view.
const showTab = (tab: ChatCard['tab']) =>
  setTimeout(() => document.getElementById(`tab-${tab}`)?.scrollIntoView({ block: 'start' }), 50);

// The model sometimes forgets the marker. If its finished reply names exactly one
// project or creative-coding piece, show that card. Photo galleries are left out:
// their titles ("Street", "Series") are ordinary words.
const namedCard = (text: string) => {
  const named = CHAT_CARDS.filter((c) => (c.tab === 'projects' || c.tab === 'creative-coding') && text.includes(c.title));
  return named.length === 1 ? [named[0].id] : [];
};

/** `text` is the finished reply, or empty while it is still streaming. */
export default function ChatCards({ ids, text = '', onOpenTab }: { ids: string[]; text?: string; onOpenTab: () => void }) {
  // Unknown ids are dropped, so a made-up one shows nothing.
  const cards = (ids.length ? ids : namedCard(text)).flatMap((id) => CHAT_CARDS.find((c) => c.id === id) ?? []).slice(0, 3);
  return (
    <>
      {cards.map((card) => (
        <article key={card.id} aria-label={card.title} className="mt-2 flex gap-3 rounded-md border border-border bg-card p-3">
          {card.image && (
            <img src={imageVariant(card.image, 'thumbs')} alt="" loading="lazy" className="h-14 w-14 shrink-0 rounded object-cover" />
          )}
          <div className="min-w-0 space-y-1">
            <p className="text-sm font-semibold text-foreground">{card.title}</p>
            {card.lines.map((line) => (
              <p key={line} className="line-clamp-3 text-xs text-muted-foreground">{line}</p>
            ))}
            <p className="flex flex-wrap gap-x-4 gap-y-1 pt-1">
              <a href={`#${card.tab}`} onClick={() => { onOpenTab(); showTab(card.tab); }} className={linkClass}>{card.tabLabel}</a>
              {card.external && (
                <a href={card.external.url} target="_blank" rel="noopener noreferrer" className={linkClass}>{card.external.label}</a>
              )}
            </p>
          </div>
        </article>
      ))}
    </>
  );
}
