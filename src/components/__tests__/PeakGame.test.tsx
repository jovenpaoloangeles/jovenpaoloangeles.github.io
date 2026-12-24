import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Projects } from '../Projects';
import { PeakGame } from '../PeakGame';
import { makeCurve } from '@/lib/peak-game';

const curve = makeCurve(2 ** 31); // the seed that Math.random() = 0.5 gives
const peak = curve.indexOf(100);
const slider = () => screen.getByRole('slider', { name: 'Setting' });

/** Tests six settings with the keyboard only: the slider's value, then Tab and Enter. */
async function play(settings: number[]) {
  const user = userEvent.setup();
  for (const setting of settings) {
    slider().focus();
    // jsdom does not move a range with the arrow keys, so set what they would.
    fireEvent.change(slider(), { target: { value: String(setting) } });
    await user.tab();
    expect(screen.getByRole('button', { name: 'Test this setting' })).toHaveFocus();
    await user.keyboard('{Enter}');
  }
  return user;
}
const SIX = [...[0, 20, 40, 60, 80, 100].filter((x) => x !== peak).slice(0, 5), peak];

beforeEach(() => { vi.spyOn(Math, 'random').mockReturnValue(0.5); });
afterEach(() => { vi.restoreAllMocks(); vi.useRealTimers(); });

describe('PeakGame', () => {
  it('plays through by keyboard, steps through the algorithm, then resets', async () => {
    const { container } = render(<PeakGame />);
    const live = container.querySelector('[aria-live]')!;
    await play([0]);
    expect(live).toHaveTextContent(`Setting 0 scored ${Math.round(curve[0])}. 5 guesses left.`);
    expect(screen.queryByText('True curve')).toBeNull();

    // Testing the same setting again does not cost a guess.
    await userEvent.click(screen.getByRole('button', { name: 'Already tested' }));
    expect(live).toHaveTextContent('5 guesses left.');

    const user = await play(SIX.slice(1));
    const heading = screen.getByRole('heading', { name: /Your best: 100\. Algorithm's best: \d+\.$/ });
    expect(heading).toHaveFocus();
    expect(live).toBeInTheDocument();
    expect(live).toHaveTextContent(`Setting ${peak} scored 100. That was your last guess.`);
    expect(live).toHaveTextContent('guess 1: setting 50');
    expect(screen.getByText('True curve')).toBeInTheDocument();
    expect(screen.getByText(/^Score so far/)).toHaveTextContent(/(you 1, algorithm 0, ties 0|you 0, algorithm 0, ties 1)/);

    const next = screen.getByRole('button', { name: 'Next' });
    for (let i = 0; i < 6; i++) await user.click(next); // one more than there are steps
    expect(live).toHaveTextContent('guess 6:');
    expect(live).toHaveTextContent('That was its last guess.');
    expect(next).toHaveFocus();
    await user.click(screen.getByRole('button', { name: 'Back' }));
    expect(live).toHaveTextContent('guess 5:');

    await user.click(screen.getByRole('button', { name: 'New curve' }));
    expect(slider()).toHaveFocus();
    expect(live).toHaveTextContent('You have 6 guesses.');
    expect(screen.queryByText('True curve')).toBeNull();
    expect(within(screen.getByRole('table')).queryByRole('rowheader', { name: 'Algorithm' })).toBeNull();
    expect(screen.getByText(/^Score so far/)).not.toHaveTextContent('you 0, algorithm 0, ties 0');
  });

  it('plays the steps by itself and stops at the last one', async () => {
    const { container } = render(<PeakGame />);
    await play(SIX);
    vi.useFakeTimers();
    fireEvent.click(screen.getByRole('button', { name: 'Play steps' }));
    for (let i = 0; i < 5; i++) act(() => { vi.advanceTimersByTime(3500); });
    expect(container.querySelector('[aria-live]')).toHaveTextContent('guess 6:');
    expect(screen.getByRole('button', { name: 'Play steps' })).toBeInTheDocument();
  });

  it('does not say a higher score may exist once the algorithm has 100', async () => {
    vi.spyOn(Math, 'random').mockReturnValue(10 / 2 ** 32); // seed 10 scores 100 at 50, its first guess
    const { container } = render(<PeakGame />);
    await play([0, 20, 40, 60, 80, 100]);
    expect(container.querySelector('[aria-live]')).toHaveTextContent(/setting 50 scored 100\. It does not know that 100 is the top score.* Next it tries \d+\.$/);
  });

  it('picks a setting from a click on the chart', () => {
    render(<PeakGame />);
    const chart = screen.getByRole('img', { name: /No guesses yet/ });
    chart.getBoundingClientRect = () => ({ left: 100, width: 200 }) as DOMRect;
    fireEvent.click(chart, { clientX: 150 });
    expect(slider()).toHaveValue('25');
  });
});

it('opens inside the first project card, keeping focus and the game when closed', async () => {
  render(<Projects />);
  expect(screen.getAllByRole('heading', { level: 3 })[0]).toHaveTextContent('Find the Peak');
  await userEvent.click(screen.getByRole('button', { name: 'Play' }));
  await screen.findByRole('slider', { name: 'Setting' });
  const close = screen.getByRole('button', { name: 'Close game' });
  expect(close).toHaveFocus();
  await play([10]);
  await userEvent.click(close);
  expect(screen.queryByRole('slider')).toBeNull();
  await userEvent.click(screen.getByRole('button', { name: 'Play' }));
  expect(screen.getByText(/5 guesses left/)).toBeInTheDocument();
});
