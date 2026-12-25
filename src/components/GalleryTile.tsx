import { useState } from 'react';
import { motion } from 'framer-motion';
import { Play } from 'lucide-react';
import Carousel from './Carousel';
import { reveal } from '@/lib/motion';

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
  onOpen: (imageIndex: number) => void;
  /** Opens the live version. Leave out for galleries without one. */
  onPlay?: () => void;
}

export function GalleryTile({ title, description, images, index, wide, paused, onOpen, onPlay }: GalleryTileProps) {
  const [shown, setShown] = useState(0);
  return (
    <motion.div
      variants={reveal}
      custom={index}
      initial="hidden"
      whileInView="show"
      viewport={{ once: true, margin: '-12%' }}
      className={`group relative overflow-hidden rounded-xl bg-muted aspect-[4/3] ${wide ? 'md:col-span-2 md:aspect-[8/3]' : ''}`}
    >
      <Carousel images={images} size={wide ? 'large' : 'thumbs'} index={shown} onIndexChange={setShown} paused={paused} />
      <div className="absolute bottom-0 left-0 right-0 caption-shade p-6 pt-16 text-white">
        <h3 className="text-lg font-semibold text-white">{title}</h3>
        {/* Takes no height until hover or focus, so the shade covers little of the picture. */}
        <div className="grid grid-rows-[0fr] opacity-0 transition-all duration-300 motion-reduce:transition-none group-hover:grid-rows-[1fr] group-hover:opacity-100 group-focus-within:grid-rows-[1fr] group-focus-within:opacity-100">
          <p className="overflow-hidden text-sm text-gray-300">{description}</p>
        </div>
      </div>
      <button
        type="button"
        onClick={() => onOpen(shown)}
        aria-label={`Open the ${title} gallery, ${images.length} images`}
        className="absolute inset-0 rounded-xl focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-inset focus-visible:ring-white"
      />
      {onPlay && (
        <button
          type="button"
          onClick={onPlay}
          aria-label={`Play with ${title}`}
          className="absolute right-3 top-3 inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-2 text-sm font-medium text-black shadow transition-colors hover:bg-gray-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-black"
        >
          <Play className="h-3.5 w-3.5 fill-current" aria-hidden /> Play
        </button>
      )}
    </motion.div>
  );
}
