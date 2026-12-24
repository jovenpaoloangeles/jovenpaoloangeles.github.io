export interface Gallery {
  title: string;
  images: string[];
  description: string;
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
    title: 'FloraWeave',
    images: [
      '/creative_coding/Flowers/flowers1590372371741.png',
      '/creative_coding/Flowers/screen-0310.png'
    ],
    description: 'A generative art project exploring the organic complexity of floral patterns, developed through unique algorithmic processes that mimic the randomness and beauty found in nature.'
  },
  {
    title: 'Mondrian',
    images: [
      '/creative_coding/Mondrian/829.png',
      '/creative_coding/Mondrian/935.png',
      '/creative_coding/Mondrian/1551.png',
      '/creative_coding/Mondrian/5225.png',
      '/creative_coding/Mondrian/9965.png'
    ],
    description: 'Inspired by Piet Mondrian, this series transforms his geometric abstraction style into a digital form, using randomized algorithms to generate dynamic compositions that honor his iconic approach.'
  },
  {
    title: 'SigilCraft',
    images: [
      '/creative_coding/Runes/DifferentColorRunes1202.png',
      '/creative_coding/Runes/DifferentColorRunes4158.png',
      '/creative_coding/Runes/DifferentColorRunes5632.png'
    ],
    description: 'Exploring the symbolic meanings behind runes, this project uses vibrant colors and patterns to reinterpret these ancient symbols in a modern digital context.'
  },
  {
    title: 'Skin of Code',
    images: [
      '/creative_coding/Textures/sketch_200525a_1590394972841.png',
      '/creative_coding/Textures/texture_1590395011079.png',
      '/creative_coding/Textures/texture_1590395016662.png'
    ],
    description: 'This project dives into the world of textures, creating intricate patterns and surfaces through generative algorithms that mimic various tactile experiences.'
  },
  {
    title: 'Drift Cycle',
    images: [
      '/creative_coding/Waveclock/waveclock1590457783786.png',
      '/creative_coding/Waveclock/waveclock1590458552313.png',
      '/creative_coding/Waveclock/waveclock1590458572198.png'
    ],
    description: 'A time-based visual art piece that illustrates the passage of time through oscillating wave patterns, providing a visual rhythm that mirrors the concept of a clock.'
  }
];
