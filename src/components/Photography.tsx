import { useState } from 'react';
import { motion } from 'framer-motion';
import { ApertureIcon, PauseIcon, PlayIcon } from '@/components/icons';
import { GalleryTile } from './GalleryTile';
import { FullscreenViewer, type ViewerState } from './FullscreenViewer';
import { PHOTO_GALLERIES } from '@/content/galleries';
import { reveal } from '@/lib/motion';

export function Photography() {
  const [viewer, setViewer] = useState<ViewerState>(null);
  const [paused, setPaused] = useState(false);

  return (
    <motion.div
      variants={reveal}
      initial="hidden"
      whileInView="show"
      viewport={{ once: true, margin: '-12%' }}
      className="space-y-8"
    >
      <div className="flex items-center justify-between">
        <div className="act-host flex items-center gap-3">
          <ApertureIcon className="act-turn w-5 h-5 text-primary" />
          <h2 className="font-display tracking-tight leading-[1.05] text-[length:var(--step-h2)] text-foreground">Photography Portfolio</h2>
        </div>
        {/* Under reduced motion the tiles never move, so there is nothing to pause. */}
        <button
          type="button"
          onClick={() => setPaused(!paused)}
          aria-label={paused ? 'Play slideshows' : 'Pause slideshows'}
          title={paused ? 'Play slideshows' : 'Pause slideshows'}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:hidden"
        >
          {paused ? <PlayIcon className="h-4 w-4" aria-hidden /> : <PauseIcon className="h-4 w-4" aria-hidden />}
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-2 gap-6">
        {PHOTO_GALLERIES.map((category, categoryIndex) => (
          <GalleryTile
            key={category.title}
            {...category}
            index={categoryIndex}
            // Still behind the open picture, so it shrinks back onto itself.
            paused={paused || viewer !== null}
            onOpen={(index, tile) => setViewer({ ...category, index, from: { tile, index } })}
          />
        ))}
      </div>

      <FullscreenViewer state={viewer} onChange={setViewer} />

      <div className="text-center">
        <p className="text-muted-foreground text-sm">
          All images are available for licensing.{' '}
          <a href="mailto:jovenpaoloangeles@gmail.com?subject=Photo%20licensing" className="text-primary underline underline-offset-4">Contact for inquiries</a>.
        </p>
      </div>
    </motion.div>
  );
}
