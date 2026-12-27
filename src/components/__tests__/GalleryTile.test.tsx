import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { GalleryTile } from '../GalleryTile';

const open = () => {
  const onOpen = vi.fn();
  render(<GalleryTile title="Street" description="" images={['/a.webp', '/b.webp', '/c.webp']} index={0} onOpen={onOpen} />);
  act(() => { vi.advanceTimersByTime(5000); });
  fireEvent.click(screen.getByRole('button', { name: /open the street gallery/i }));
  return onOpen;
};

describe('GalleryTile', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal('IntersectionObserver', class { observe() {} unobserve() {} disconnect() {} });
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it('opens on the image it is showing', () => {
    expect(open()).toHaveBeenCalledWith(1, expect.any(HTMLElement));
  });

  it('offers Play only when there is a live version', () => {
    const onPlay = vi.fn();
    const onOpen = vi.fn();
    const tile = { title: 'Street', description: '', images: ['/a.webp'], index: 0, onOpen };
    const { rerender } = render(<GalleryTile {...tile} />);
    expect(screen.queryByRole('button', { name: 'Play with Street' })).not.toBeInTheDocument();
    rerender(<GalleryTile {...tile} onPlay={onPlay} />);
    fireEvent.click(screen.getByRole('button', { name: 'Play with Street' }));
    expect(onPlay).toHaveBeenCalledOnce();
    expect(onOpen).not.toHaveBeenCalled();
  });

  it('holds still while paused', () => {
    const onOpen = vi.fn();
    render(<GalleryTile title="Street" description="" images={['/a.webp', '/b.webp']} index={0} paused onOpen={onOpen} />);
    act(() => { vi.advanceTimersByTime(20000); });
    fireEvent.click(screen.getByRole('button', { name: /open the street gallery/i }));
    expect(onOpen).toHaveBeenCalledWith(0, expect.any(HTMLElement));
  });

  it('loads one picture ahead, not the whole gallery', () => {
    const { container } = render(<GalleryTile title="Street" description="" images={['/a.webp', '/b.webp', '/c.webp', '/d.webp']} index={0} onOpen={vi.fn()} />);
    expect(container.querySelectorAll('img')).toHaveLength(2);
    act(() => { vi.advanceTimersByTime(5000); });
    expect(container.querySelectorAll('img')).toHaveLength(3);
  });

  it('previews every picture once when pointed at, then rests on the first', async () => {
    vi.stubGlobal('Image', class { src = ''; decode = () => Promise.resolve(); });
    const onOpen = vi.fn();
    const { container } = render(<GalleryTile title="Street" description="" images={['/a.webp', '/b.webp']} index={0} preview onOpen={onOpen} />);
    fireEvent.pointerEnter(container.firstElementChild!, { pointerType: 'mouse' });
    await act(async () => { await vi.advanceTimersByTimeAsync(100); });
    const openButton = screen.getByRole('button', { name: /open the street gallery/i });
    fireEvent.click(openButton);
    expect(onOpen).toHaveBeenLastCalledWith(1, expect.any(HTMLElement));
    await act(async () => { await vi.advanceTimersByTimeAsync(2000); });
    fireEvent.click(openButton);
    expect(onOpen).toHaveBeenLastCalledWith(0, expect.any(HTMLElement));
  });

  it('holds still under reduced motion', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    expect(open()).toHaveBeenCalledWith(0, expect.any(HTMLElement));
  });
});
