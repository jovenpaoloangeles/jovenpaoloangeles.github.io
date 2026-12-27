import { useState } from 'react';
import { motion } from 'framer-motion';
import { BezierCurveIcon } from '@/components/icons';
import { GalleryTile } from './GalleryTile';
import { FullscreenViewer, type ViewerState } from './FullscreenViewer';
import { LiveSketch, type LiveState } from './LiveSketch';
import { CREATIVE_GALLERIES } from '@/content/galleries';
import { reveal } from '@/lib/motion';

export function CreativeCoding() {
  const [viewer, setViewer] = useState<ViewerState>(null);
  const [live, setLive] = useState<LiveState>(null);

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
          <BezierCurveIcon className="w-5 h-5 text-primary" />
          <h2 className="font-display tracking-tight leading-[1.05] text-[length:var(--step-h2)] text-foreground">Creative Coding Portfolio</h2>
        </div>
      </div>
      <p className="!mt-3 text-sm text-muted-foreground">Pieces made with code. Press Play to try them.</p>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {CREATIVE_GALLERIES.map(({ sketch, ...project }, projectIndex) => (
          <GalleryTile
            key={project.title}
            {...project}
            index={projectIndex}
            preview
            paused={viewer !== null || live !== null}
            onOpen={(index, tile) => setViewer({ ...project, index, from: { tile, index } })}
            wide={projectIndex === 0 && CREATIVE_GALLERIES.length % 2 === 1}
            onPlay={sketch && ((tile) => setLive({ title: project.title, sketch, tile }))}
          />
        ))}
      </div>

      <FullscreenViewer state={viewer} onChange={setViewer} />
      <LiveSketch state={live} onClose={() => setLive(null)} />

      <div className="text-center">
        <p className="text-muted-foreground text-sm">
          All projects are available for collaboration. Contact for inquiries.
        </p>
      </div>
    </motion.div>
  );
}
