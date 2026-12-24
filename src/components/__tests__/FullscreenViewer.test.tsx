import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { FullscreenViewer } from '../FullscreenViewer';

const images = ['/a.webp', '/b.webp', '/c.webp'];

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
    render(<FullscreenViewer state={{ title: 'Street', images, index: 0 }} onChange={onChange} />);
    fireEvent.keyDown(window, { key: 'ArrowLeft' });
    expect(onChange).toHaveBeenLastCalledWith({ title: 'Street', images, index: 2 });
    fireEvent.click(screen.getByRole('button', { name: /next image/i }));
    expect(onChange).toHaveBeenLastCalledWith({ title: 'Street', images, index: 1 });
    // The browser turns Escape into the dialog's close event; jsdom does not.
    fireEvent(screen.getByRole('dialog', { name: 'Street gallery' }), new Event('close'));
    expect(onChange).toHaveBeenLastCalledWith(null);
  });

  it('loads the resized copy, not the original', () => {
    render(<FullscreenViewer state={{ title: 'Street', images: ['/photography/Street/x.webp'], index: 0 }} onChange={vi.fn()} />);
    expect(screen.getByRole('img', { name: 'Street, image 1 of 1' })).toHaveAttribute('src', '/large/photography/Street/x.webp');
  });
});
