import { existsSync } from 'node:fs';
import { describe, it, expect } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { Projects } from '../Projects';
import { PROJECTS } from '@/content/projects';

describe('Projects', () => {
  it('lists every project once, under Work or Personal', () => {
    render(<Projects />);
    for (const [name, group] of [['Work', 'work'], ['Personal', 'personal']]) {
      const links = within(screen.getByRole('region', { name })).getAllByRole('link');
      expect(links.map((a) => a.getAttribute('href'))).toEqual(PROJECTS.filter((p) => p.group === group).map((p) => p.url));
    }
    expect(screen.getAllByRole('link')).toHaveLength(PROJECTS.length);
  });

  it('has a file for every picture', () => {
    for (const { media } of PROJECTS) expect(existsSync(`public${media.src}`), media.src).toBe(true);
  });
});
