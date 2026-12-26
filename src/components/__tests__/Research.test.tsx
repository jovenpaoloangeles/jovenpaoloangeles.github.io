import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, it, vi } from 'vitest';
import { loadResearchContent, visiblePublications } from '@/lib/content';
import { Publications, Research } from '../Research';

beforeEach(() => {
  vi.stubGlobal('matchMedia', () => ({ matches: false, addListener() {}, addEventListener() {} }));
  vi.stubGlobal('IntersectionObserver', class { observe() {} unobserve() {} disconnect() {} });
});

it('shows awards on talks, and filters to first-author ones', async () => {
  render(<Research />);
  expect(await screen.findByText('Best Scientific Poster')).toBeInTheDocument();
  expect(screen.getByText(/Investigation of water/)).toBeInTheDocument();
  await userEvent.click(screen.getByLabelText('Only where I am first author'));
  expect(screen.queryByText(/Investigation of water/)).toBeNull();
  expect(screen.getByText('Best Scientific Presentation Award')).toBeInTheDocument();
});

it('shows every talk on request, and none of the hidden papers', async () => {
  render(<Research />);
  await userEvent.click(await screen.findByRole('button', { name: 'Show all 17' }));
  expect(screen.getByText(/Spray-Pyrolized Zinc Oxide/)).toBeInTheDocument();
  expect(screen.queryByText(/Fabrication of plasma-reduced silver/)).toBeNull();
  expect(screen.queryByText('Submitted')).toBeNull();
  expect(screen.queryByText('In preparation')).toBeNull();
});

it('copies a citation when papers are shown', async () => {
  const user = userEvent.setup();
  const { publications, books } = await loadResearchContent();
  render(<Publications papers={visiblePublications({ ...publications, hidden: [] })} books={books} />);
  await user.click(screen.getByRole('button', { name: 'Copy citation' }));
  expect(await navigator.clipboard.readText()).toContain('10.1116/6.0002510');
});
