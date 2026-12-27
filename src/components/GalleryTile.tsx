import { useEffect, useRef, useState } from 'react';
import { motion, useInView } from 'framer-motion';
import { PlayIcon } from '@/components/icons';
import Carousel from './Carousel';
import { imageVariant } from '@/lib/images';
import { reducedMotion, reveal } from '@/lib/motion';

interface GalleryTileProps {
  title: string;
  description: string;
  images: string[];
  index: number;
  /** Fills a whole row where there are two columns. */
  wide?: boolean;
  /** Stops the slideshow. */
  paused?: boolean;
  /** Called with the image on show. */
  onOpen: (imageIndex: number, tile: HTMLElement) => void;
  /** Opens the live version. Leave out for galleries without one. */
  onPlay?: (tile: HTMLElement) => void;
  /** Steps through the pictures once when pointed at, or on touch screens when it comes into view. */
  preview?: boolean;
}

const PREVIEW_MS = 650;

export function GalleryTile({ title, description, images, index, wide, paused, onOpen, onPlay, preview }: GalleryTileProps) {
  const [shown, setShown] = useState(0);
  const tile = useRef<HTMLDivElement>(null);
  const inView = useInView(tile, { once: true, amount: 0.7 });
  // still ──start──▶ playing ──back at the first picture, or stop──▶ still
  const [playing, setPlaying] = useState(false);
  const start = () => {
    if (preview && !paused && images.length > 1 && !reducedMotion()) setPlaying(true);
  };

  useEffect(() => {
    if (!playing) return;
    let timer: ReturnType<typeof setTimeout>;
    let stopped = false;
    const stop = () => { stopped = true; clearTimeout(timer); };
    // Every picture first, or a step could show an empty tile.
    void Promise.allSettled(images.map((src) => {
      const img = new Image();
      img.src = imageVariant(src, wide ? 'large' : 'thumbs');
      return img.decode();
    })).then(() => {
      let left = images.length;
      const step = () => {
        if (stopped) return;
        if (left-- === 0) return setPlaying(false);
        setShown((i) => (i + 1) % images.length);
        timer = setTimeout(step, PREVIEW_MS);
      };
      step();
    });
    return stop;
  }, [playing, images, wide]);

  const startOnTouch = useRef(start);
  useEffect(() => {
    if (inView && window.matchMedia?.('(hover: none)').matches) startOnTouch.current();
  }, [inView]);

  return (
    <motion.div
      ref={tile}
      onPointerEnter={(e) => e.pointerType !== 'touch' && start()}
      onPointerLeave={(e) => e.pointerType !== 'touch' && setPlaying(false)}
      variants={reveal}
      custom={index}
      initial="hidden"
      whileInView="show"
      viewport={{ once: true, margin: '-12%' }}
      className={`group relative overflow-hidden rounded-xl bg-muted aspect-[4/3] ${wide ? 'md:col-span-2 md:aspect-[8/3]' : ''}`}
    >
      <Carousel images={images} size={wide ? 'large' : 'thumbs'} index={shown} onIndexChange={setShown} paused={paused || playing} quick={playing} />
      <div className="absolute bottom-0 left-0 right-0 caption-shade p-6 pt-16 text-white">
        <h3 className="text-lg font-semibold text-white">{title}</h3>
        {/* Takes no height until hover or focus, so the shade covers little of the picture. */}
        <div className="grid grid-rows-[0fr] opacity-0 transition-all duration-300 motion-reduce:transition-none group-hover:grid-rows-[1fr] group-hover:opacity-100 group-focus-within:grid-rows-[1fr] group-focus-within:opacity-100">
          <p className="overflow-hidden text-sm text-gray-300">{description}</p>
        </div>
      </div>
      <button
        type="button"
        onClick={() => tile.current && onOpen(shown, tile.current)}
        aria-label={`Open the ${title} gallery, ${images.length} images`}
        className="absolute inset-0 rounded-xl focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-inset focus-visible:ring-white"
      />
      {onPlay && (
        <button
          type="button"
          onClick={() => tile.current && onPlay(tile.current)}
          aria-label={`Play with ${title}`}
          className="absolute right-3 top-3 inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-2 text-sm font-medium text-black shadow transition-colors hover:bg-gray-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-black"
        >
          <PlayIcon weight="fill" className="act-nudge h-3.5 w-3.5" aria-hidden /> Play
        </button>
      )}
    </motion.div>
  );
}
