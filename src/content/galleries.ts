import type { SketchId } from '@/components/LiveSketch';

export interface Gallery {
  title: string;
  images: string[];
  description: string;
  /** The live version, if there is one. */
  sketch?: SketchId;
}

export const PHOTO_GALLERIES: Gallery[] = [
  {
    title: "Astrophotography",
    images: [
      "/photography/Astrophotography/_DSC3965-Edit-Edit_1.webp",
      "/photography/Astrophotography/_JOV5275.webp"
    ],
    description: "Capturing the beauty of the night sky."
  },
  {
    title: "Infrared",
    images: [
      "/photography/Infrared/_DSC1389_1.webp",
      "/photography/Infrared/_DSC4083-Recovered.webp",
      "/photography/Infrared/_DSC4084-Edit.webp",
      "/photography/Infrared/_DSC4957.webp",
      "/photography/Infrared/_DSC6812.webp",
      "/photography/Infrared/_DSC7116.webp",
      "/photography/Infrared/DSC00476-Pano_1.webp"
    ],
    description: "Exploring the world in infrared."
  },
  {
    title: "Landscapes",
    images: [
      "/photography/Landscapes/_DSC2202.webp",
      "/photography/Landscapes/_JOV1325.webp",
      "/photography/Landscapes/_MG_0010_001.webp",
      "/photography/Landscapes/2016_Alimuom.webp",
      "/photography/Landscapes/DSC01397_1.webp",
      "/photography/Landscapes/DSC04120.webp",
      "/photography/Landscapes/DSC08476-Pano.webp",
      "/photography/Landscapes/DSC09027.webp",
      "/photography/Landscapes/DSC09556.webp",
      "/photography/Landscapes/Swan Lake1-12.webp"
    ],
    description: "Scenic views from around the world."
  },
  {
    title: "Minimalism",
    images: [
      "/photography/Minimalism/_DSC7125.webp",
      "/photography/Minimalism/_DSC7195_3.webp",
      "/photography/Minimalism/_DSC7238_1_001.webp",
      "/photography/Minimalism/DSC02609.webp",
      "/photography/Minimalism/DSC06181.webp",
      "/photography/Minimalism/DSC06234.webp",
      "/photography/Minimalism/DSC08217_1.webp",
      "/photography/Minimalism/DSC08818.webp"
    ],
    description: "The art of simplicity."
  },
  {
    title: "Series",
    images: [
      "/photography/Series/Nanay/_DSC4989.webp",
      "/photography/Series/Nanay/_DSC4995.webp",
      "/photography/Series/Nanay/_DSC5000.webp",
      "/photography/Series/Nanay/_DSC5019.webp",
      "/photography/Series/Nanay/_DSC5395.webp",
      "/photography/Series/Nanay/_DSC5654.webp",
      "/photography/Series/Nanay/_DSC5753.webp",
      "/photography/Series/Nanay/_DSC5883.webp",
      "/photography/Series/Nanay/_DSC5898.webp",
      "/photography/Series/Nanay/_DSC5923.webp",
      "/photography/Series/Rooftop/DSC00387.webp",
      "/photography/Series/Rooftop/DSC01731.webp",
      "/photography/Series/Rooftop/DSC03333.webp",
      "/photography/Series/Rooftop/DSC04119.webp",
      "/photography/Series/Rooftop/DSC04292-Pano.webp",
      "/photography/Series/Rooftop/DSC05648.webp",
      "/photography/Series/Rooftop/DSC06151.webp",
      "/photography/Series/Rooftop/DSC06199.webp",
      "/photography/Series/Rooftop/DSC06215-Edit.webp",
      "/photography/Series/Rooftop/DSC07099.webp",
      "/photography/Series/Rooftop/DSC09614.webp",
      "/photography/Series/Rooftop/DSC09835.webp",
      "/photography/Series/Rooftop/StarStaX_DSC06571-DSC06634_gap_filling_00000063.webp",
      "/photography/Series/Tekkadan/DSC03476_Panorama.webp",
      "/photography/Series/Tekkadan/DSC09325.webp",
      "/photography/Series/Tekkadan/DSC09334.webp",
      "/photography/Series/Tekkadan/DSC09336.webp",
      "/photography/Series/Tekkadan/DSC09337.webp",
      "/photography/Series/Tekkadan/DSC09338.webp",
      "/photography/Series/Tekkadan/DSC09339.webp"
    ],
    description: "A collection of themed series."
  },
  {
    title: "Street",
    images: [
      "/photography/Street/_DSC0779.webp",
      "/photography/Street/_DSC0811.webp",
      "/photography/Street/_DSC1828_1.webp",
      "/photography/Street/_DSC2191.webp",
      "/photography/Street/_DSC2642.webp",
      "/photography/Street/_DSC2716.webp",
      "/photography/Street/_DSC6326.webp",
      "/photography/Street/_DSC6877.webp",
      "/photography/Street/_JOV0537.webp",
      "/photography/Street/DSC00419.webp",
      "/photography/Street/DSC04867.webp",
      "/photography/Street/DSC07748_2.webp",
      "/photography/Street/DSC08080.webp",
      "/photography/Street/DSC09488.webp",
      "/photography/Street/DSC09965.webp"
    ],
    description: "Capturing the essence of urban life."
  }
];

export const CREATIVE_GALLERIES: Gallery[] = [
  {
    title: 'Glass Brain',
    sketch: 'brain',
    images: [
      '/creative_coding/GlassBrain/cat.webp',
      '/creative_coding/GlassBrain/broken.webp'
    ],
    description: 'Draw a doodle, or hold one up to the camera, and watch a neural network recognize it. Every light is a neuron at work, and you can switch them off until it fails. The network is DoodleNet by Yining Shi, trained on Quick, Draw! by Google.'
  },
  {
    title: '1,670 Faces',
    sketch: 'faces',
    images: [
      '/creative_coding/Faces/blend.webp',
      '/creative_coding/Faces/crowd.webp'
    ],
    description: 'A crowd of faces, each drawn by someone in the Philippines in under 20 seconds. Laid on top of each other, they turn out to be smiling. Drawings from Quick, Draw! by Google, CC BY 4.0.'
  },
  {
    title: 'Hot Spots',
    sketch: 'sers',
    images: [
      '/creative_coding/HotSpots/gap.webp',
      '/creative_coding/HotSpots/stars.webp'
    ],
    description: 'How surface-enhanced Raman scattering (SERS) works, from my research on gold nanoparticles. Light piles up between gold particles, and a molecule there sends out millions of times more signal. The field is calculated live with a simplified 2D model.'
  },
  {
    title: 'Loom',
    sketch: 'loom',
    images: [
      '/creative_coding/Loom/kaleidoscope.webp',
      '/creative_coding/Loom/quarter-turn.webp',
      '/creative_coding/Loom/half-turn.webp'
    ],
    description: 'Draw a thread and a symmetry rule repeats it across the whole cloth. Inspired by research I worked on about symmetry in Cordillera textiles, but the patterns are random or yours, not traditional designs.'
  },
  {
    title: 'Grains',
    sketch: 'grains',
    images: [
      '/creative_coding/Grains/growing.webp',
      '/creative_coding/Grains/solid.webp',
      '/creative_coding/Grains/hot.webp',
      '/creative_coding/Grains/settled.webp'
    ],
    description: 'Crystals grow in molten metal until they touch, and the walls between them form a Voronoi pattern. Heat the metal and large grains swallow the small ones, by the rule John von Neumann found for real metals.'
  }
];
