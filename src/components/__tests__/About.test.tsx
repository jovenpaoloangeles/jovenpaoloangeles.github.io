import { render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { About } from '../About';

vi.mock('react-github-calendar', () => ({ GitHubCalendar: () => null }));

it('links each kind of visitor to their tab and holds the game', () => {
  vi.stubGlobal('matchMedia', () => ({ matches: false, addListener() {}, addEventListener() {} }));
  vi.stubGlobal('IntersectionObserver', class { observe() {} unobserve() {} disconnect() {} });
  render(<About />);
  for (const [name, tab] of [['See my research', '#research'], ['See my projects', '#projects'], ['See my photographs', '#photography']]) {
    expect(screen.getByRole('link', { name })).toHaveAttribute('href', tab);
  }
  expect(screen.getByRole('button', { name: 'Learn and play' })).toBeInTheDocument();
});
