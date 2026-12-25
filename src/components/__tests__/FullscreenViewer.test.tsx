import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { FullscreenViewer } from '../FullscreenViewer';

const images = ['/a.webp', '/b.webp', '/c.webp'];
const description = 'Life on the street.';

describe('FullscreenViewer', () => {
  it('renders nothing when closed and ignores keys', () => {
    const onChange = vi.fn();
    render(<FullscreenViewer state={null} onChange={onChange} />);
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
    fireEvent.keyDown(window, { key: 'ArrowRight' });
    expect(onChange).not.toHaveBeenCalled();
  });

  it('wraps navigation and closes on Escape', () => {
    const onChange = vi.fn();
    render(<FullscreenViewer state={{ title: 'Street', description, images, index: 0 }} onChange={onChange} />);
    fireEvent.keyDown(window, { key: 'ArrowLeft' });
    expect(onChange).toHaveBeenLastCalledWith({ title: 'Street', description, images, index: 2 });
    fireEvent.click(screen.getByRole('button', { name: /next image/i }));
    expect(onChange).toHaveBeenLastCalledWith({ title: 'Street', description, images, index: 1 });
    // The browser turns Escape into the dialog's close event; jsdom does not.
    fireEvent(screen.getByRole('dialog', { name: 'Street gallery' }), new Event('close'));
    expect(onChange).toHaveBeenLastCalledWith(null);
  });

  it('loads the resized copy, not the original', () => {
    render(<FullscreenViewer state={{ title: 'Street', description, images: ['/photography/Street/x.webp'], index: 0 }} onChange={vi.fn()} />);
    expect(screen.getByRole('img', { name: 'Street, image 1 of 1' })).toHaveAttribute('src', '/large/photography/Street/x.webp');
  });

  it('names the gallery, the place in it and what it is about', () => {
    render(<FullscreenViewer state={{ title: 'Street', description, images, index: 1 }} onChange={vi.fn()} />);
    expect(screen.getByText('· 2 of 3')).toBeInTheDocument();
    expect(screen.getByText(description)).toBeInTheDocument();
  });

  it('moves on a sideways swipe, but not on a scroll or a pinch', () => {
    const onChange = vi.fn();
    render(<FullscreenViewer state={{ title: 'Street', description, images, index: 0 }} onChange={onChange} />);
    const img = screen.getByRole('img');
    const drag = (from: number[][], to: number[]) => {
      const touch = ([clientX, clientY]: number[]) => ({ clientX, clientY });
      fireEvent.touchStart(img, { touches: from.map(touch) });
      fireEvent.touchEnd(img, { changedTouches: [touch(to)] });
    };
    drag([[300, 400]], [290, 200]);
    drag([[300, 400], [100, 400]], [200, 400]);
    expect(onChange).not.toHaveBeenCalled();
    drag([[300, 400]], [100, 410]);
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ index: 1 }));
    drag([[100, 400]], [300, 410]);
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ index: 2 }));
  });

  it('adds one history entry while open and takes it off when closed', () => {
    const push = vi.spyOn(window.history, 'pushState');
    const back = vi.spyOn(window.history, 'back').mockImplementation(() => {});
    const at = (index: number) => <FullscreenViewer state={{ title: 'Street', description, images, index }} onChange={vi.fn()} />;
    const { rerender } = render(at(0));
    rerender(at(1));
    expect(push).toHaveBeenCalledOnce();
    rerender(<FullscreenViewer state={null} onChange={vi.fn()} />);
    expect(back).toHaveBeenCalledOnce();
    vi.restoreAllMocks();
  });
});
