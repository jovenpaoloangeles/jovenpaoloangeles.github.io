import { useState } from 'react';
import { motion } from 'framer-motion';
import Carousel from './Carousel';
import { reveal } from '@/lib/motion';

interface GalleryTileProps {
  title: string;
  description: string;
  images: string[];
  index: number;
  /** Called with the image on show. */
  onOpen: (imageIndex: number) => void;
}

export function GalleryTile({ title, description, images, index, onOpen }: GalleryTileProps) {
  const [shown, setShown] = useState(0);
  return (
    <motion.div
      variants={reveal}
      custom={index}
      initial="hidden"
      whileInView="show"
      viewport={{ once: true, margin: '-12%' }}
      className="group relative overflow-hidden rounded-xl bg-muted aspect-[4/3]"
    >
      <Carousel images={images} index={shown} onIndexChange={setShown} />
      <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/85 via-black/60 via-75% to-transparent p-6 pt-12 text-white">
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
    </motion.div>
  );
}
