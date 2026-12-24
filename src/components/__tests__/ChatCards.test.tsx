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
