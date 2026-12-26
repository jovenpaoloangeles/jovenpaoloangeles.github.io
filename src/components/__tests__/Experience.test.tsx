import { render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { Experience } from '../Experience';

it('puts two roles in one program under one heading, with the newest jobs open', async () => {
  vi.stubGlobal('matchMedia', () => ({ matches: false, addListener() {}, addEventListener() {} }));
  vi.stubGlobal('IntersectionObserver', class { observe() {} unobserve() {} disconnect() {} });
  const { container } = render(<Experience />);
  expect(await screen.findAllByText('PROPEL Program')).toHaveLength(1);
  expect(screen.getByText(/March 2025 - October 2026/)).toBeInTheDocument();
  expect(container.querySelectorAll('details[open]')).toHaveLength(2);
});
