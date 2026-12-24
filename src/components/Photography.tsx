import { useState } from 'react';
import { motion } from 'framer-motion';
import { Camera } from 'lucide-react';
import { GalleryTile } from './GalleryTile';
import { FullscreenViewer, type ViewerState } from './FullscreenViewer';
import { PHOTO_GALLERIES } from '@/content/galleries';
import { reveal } from '@/lib/motion';

export function Photography() {
  const [viewer, setViewer] = useState<ViewerState>(null);

  return (
    <motion.div
      variants={reveal}
      initial="hidden"
      whileInView="show"
      viewport={{ once: true, margin: '-12%' }}
      className="space-y-8"
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Camera className="w-5 h-5 text-primary" />
          <h2 className="font-display tracking-tight leading-[1.05] text-[length:var(--step-h2)] text-foreground">Photography Portfolio</h2>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-2 gap-6">
        {PHOTO_GALLERIES.map((category, categoryIndex) => (
          <GalleryTile
            key={category.title}
            {...category}
            index={categoryIndex}
            onOpen={() => setViewer({ title: category.title, images: category.images, index: 0 })}
          />
        ))}
      </div>

      <FullscreenViewer state={viewer} onChange={setViewer} />

      <div className="text-center">
        <p className="text-muted-foreground text-sm">
          All images are available for licensing. Contact for inquiries.
        </p>
      </div>
    </motion.div>
  );
}
