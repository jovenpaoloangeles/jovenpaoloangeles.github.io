import { afterEach, describe, expect, it, vi } from 'vitest';
import { SITE_CODE, countEvent, countTab, countUrl, linkName } from './visits';

const link = (html: string) => {
  document.body.innerHTML = html;
  return document.querySelector('a')!;
};

describe('visits', () => {
  afterEach(() => { document.body.innerHTML = ''; vi.restoreAllMocks(); });

  it('builds a GoatCounter request', () => {
    const url = new URL(countUrl('me', { path: '/#projects', title: 'Projects', referrer: 'https://a.example/x', screen: '390,844,3' }));
    expect(url.origin + url.pathname).toBe('https://me.goatcounter.com/count');
    expect(Object.fromEntries(url.searchParams)).toMatchObject({ p: '/#projects', t: 'Projects', r: 'https://a.example/x', s: '390,844,3' });
    expect(url.searchParams.has('e')).toBe(false);
    expect(new URL(countUrl('me', { path: 'play: Loom', title: 'x', event: true })).searchParams.get('e')).toBe('true');
  });

  it('names links without their query, and leaves out tabs and the chat', () => {
    expect(linkName(link('<a href="https://acabai.ph/a/?q=secret#x">x</a>'))).toBe('link: acabai.ph/a');
    expect(linkName(link('<a href="mailto:me@example.com">x</a>'))).toBe('link: email');
    expect(linkName(link('<a href="/Angeles_CV.pdf">x</a>'))).toBe('download: Angeles_CV.pdf');
    expect(linkName(link('<a href="#projects">x</a>'))).toBeNull();
    expect(linkName(link('<div data-no-count><a href="https://acabai.ph">x</a></div>'))).toBeNull();
  });

  it('sends nothing away from the live site', () => {
    const beacon = vi.fn(() => true);
    Object.defineProperty(navigator, 'sendBeacon', { value: beacon, configurable: true });
    countTab('about', 'About');
    countEvent('chat: open');
    expect(beacon).not.toHaveBeenCalled();
  });

  it('has a valid site code, or none yet', () => expect(SITE_CODE).toMatch(/^[a-z0-9-]*$/));
});
