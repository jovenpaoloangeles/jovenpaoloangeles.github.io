import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Awards } from '@/components/Awards';

// jsdom has no IntersectionObserver; framer-motion's whileInView needs it.
vi.stubGlobal('IntersectionObserver', class {
  observe() {}
  unobserve() {}
  disconnect() {}
  takeRecords() { return []; }
});

describe('Awards', () => {
  it('renders both section triggers', () => {
    render(<Awards />);
    expect(screen.getByText('Academic Awards')).toBeInTheDocument();
    expect(screen.getByText('Photography Awards')).toBeInTheDocument();
  });

  it('shows both sections open from the start, with no "undefined" text', () => {
    render(<Awards />);
    expect(screen.getByText('ASTHRDP-NSC PhD Scholar')).toBeInTheDocument();
    expect(screen.getByText('Siena International Photo Awards 2020')).toBeInTheDocument();
    expect(screen.queryByText(/undefined/i)).toBeNull();
  });

  it('still collapses a section on click', async () => {
    const user = userEvent.setup();
    render(<Awards />);
    await user.click(screen.getByText('Academic Awards'));
    expect(screen.queryByText('ASTHRDP-NSC PhD Scholar')).toBeNull();
  });
});
