import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { About } from '../About';
import { ContactInfo } from '../ContactInfo';
import { PeakDemo } from '../PeakDemo';

vi.mock('react-github-calendar', () => ({ GitHubCalendar: () => null }));

it('links each kind of visitor to their tab', () => {
  vi.stubGlobal('matchMedia', () => ({ matches: false, addListener() {}, addEventListener() {} }));
  vi.stubGlobal('IntersectionObserver', class { observe() {} unobserve() {} disconnect() {} });
  render(<About />);
  for (const [name, tab] of [['See my research', '#research'], ['See my projects', '#projects'], ['See my photographs', '#photography']]) {
    expect(screen.getByRole('link', { name })).toHaveAttribute('href', tab);
  }
});

it('opens email from any part of the address', () => {
  render(<ContactInfo />);
  expect(screen.getByRole('link', { name: 'jovenpaoloangeles@gmail.com' })).toHaveAttribute('href', 'mailto:jovenpaoloangeles@gmail.com');
});

it('runs six tests, then offers another curve', async () => {
  render(<PeakDemo seed={12} />);
  expect(screen.getByText('Test 1 of 6:')).toBeInTheDocument();
  for (let i = 0; i < 5; i++) await userEvent.click(screen.getByRole('button', { name: 'Run the next test' }));
  expect(screen.getByText(/Its best is 100 out of 100/)).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Try another curve' }));
  expect(screen.getByText('Test 1 of 6:')).toBeInTheDocument();
});
