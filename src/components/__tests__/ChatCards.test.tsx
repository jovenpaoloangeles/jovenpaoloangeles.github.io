import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import ChatCards from '../ChatCards';
import { CHAT_CARDS } from '@/content/chat-cards';
import { splitReply } from '@/lib/chat-reply';

describe('splitReply', () => {
  it('takes markers out of the text, once each', () => {
    expect(splitReply('It plots peaks.\n[[card:project:xrd-analyzer]]\n[[card:project:xrd-analyzer]]'))
      .toEqual({ text: 'It plots peaks.', cardIds: ['project:xrd-analyzer'] });
  });

  it('never shows a marker that is still streaming in', () => {
    const full = 'Hi\n[[card:gallery:street]]';
    for (let i = 3; i <= full.length; i++) expect(splitReply(full.slice(0, i)).text).toBe('Hi');
  });

  it('accepts a marker without the card: part', () => {
    expect(splitReply('Hi [[project:itanong]]')).toEqual({ text: 'Hi', cardIds: ['project:itanong'] });
  });

  it('leaves links alone', () => {
    expect(splitReply('See [the site](https://a.b) now').text).toBe('See [the site](https://a.b) now');
  });
});

describe('ChatCards', () => {
  it('has unique ids that the marker format can carry', () => {
    const ids = CHAT_CARDS.map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(splitReply(`[[card:${id}]]`).cardIds).toEqual([id]);
  });

  it('falls back to the one card a reply names when the marker is missing', () => {
    const shown = (text: string, ids: string[] = []) => {
      const { unmount } = render(<ChatCards ids={ids} text={text} onOpenTab={() => {}} />);
      const names = screen.queryAllByRole('article').map((a) => a.getAttribute('aria-label'));
      unmount();
      return names;
    };
    expect(shown('FloraWeave is generative art.')).toEqual(['FloraWeave']);
    expect(shown('He made FloraWeave and SigilCraft.')).toEqual([]);
    expect(shown('Street food in a Series of photos.')).toEqual([]);
    expect(shown('FloraWeave, like SigilCraft', ['gallery:sigilcraft'])).toEqual(['SigilCraft']);
  });

  it('draws the card from site content and ignores unknown ids', async () => {
    const onOpenTab = vi.fn();
    render(<ChatCards ids={['project:made-up', 'project:xrd-analyzer']} onOpenTab={onOpenTab} />);
    expect(screen.getAllByRole('article')).toHaveLength(1);
    expect(screen.getByText(/X-ray diffraction analyzer/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Launch analyzer' })).toHaveAttribute('href', 'https://jovenpaoloangeles.github.io/xrd-analyzer/');
    const tab = screen.getByRole('link', { name: 'Open Projects' });
    expect(tab).toHaveAttribute('href', '#projects');
    await userEvent.click(tab);
    expect(onOpenTab).toHaveBeenCalled();
  });
});
