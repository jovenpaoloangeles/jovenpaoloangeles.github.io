import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, it, vi } from 'vitest';
import { Research } from '../Research';

beforeEach(() => {
  vi.stubGlobal('matchMedia', () => ({ matches: false, addListener() {}, addEventListener() {} }));
  vi.stubGlobal('IntersectionObserver', class { observe() {} unobserve() {} disconnect() {} });
});

it('shows awards on talks, and filters to first-author ones', async () => {
  render(<Research />);
  expect(await screen.findByText('Best Scientific Poster')).toBeInTheDocument();
  expect(screen.getByText(/Investigation of water/)).toBeInTheDocument();
  await userEvent.click(screen.getByLabelText('Only where I am first author'));
  await waitFor(() => expect(screen.queryByText(/Investigation of water/)).toBeNull()); // it folds away first
  expect(screen.getByText('Best Scientific Presentation Award')).toBeInTheDocument();
});

it('shows every talk on request, and none of the hidden manuscripts', async () => {
  render(<Research />);
  await userEvent.click(await screen.findByRole('button', { name: 'Show all 17' }));
  expect(screen.getByText(/Spray-Pyrolized Zinc Oxide/)).toBeInTheDocument();
  expect(screen.queryByText('Submitted')).toBeNull();
  expect(screen.queryByText('In preparation')).toBeNull();
});
