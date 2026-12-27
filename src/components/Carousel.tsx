import React, { useEffect, useRef, useState } from 'react';
import { imageVariant } from '@/lib/images';

interface CarouselProps {
  images: string[];
  size: 'thumbs' | 'large';
  /** The image on show. The tile owns it, so opening the viewer starts on the same one. */
  index: number;
  onIndexChange: React.Dispatch<React.SetStateAction<number>>;
  paused?: boolean;
  /** Fades fast, for a preview. */
  quick?: boolean;
}

const Carousel: React.FC<CarouselProps> = ({ images, size, index: currentImageIndex, onIndexChange, paused, quick }) => {
  const carouselRef = useRef<HTMLDivElement | null>(null);
  const isVisible = useRef(true);
  // Pictures join the page one ahead of the slideshow, so a tile never downloads its whole gallery up front.
  const [furthest, setFurthest] = useState(currentImageIndex);
  if (currentImageIndex > furthest) setFurthest(currentImageIndex);

  useEffect(() => {
    if (paused || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;

    // Set up intersection observer to pause carousel when not visible
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          isVisible.current = entry.isIntersecting;
        });
      },
      { threshold: 0.1 }
    );

    if (carouselRef.current) {
      observer.observe(carouselRef.current);
    }

    // Only cycle images when visible
    const interval = setInterval(() => {
      if (isVisible.current) {
        onIndexChange((prevIndex) =>
          prevIndex === images.length - 1 ? 0 : prevIndex + 1
        );
      }
    }, 5000);

    return () => {
      clearInterval(interval);
      observer.disconnect();
    };
  }, [images.length, onIndexChange, paused]);

  return (
    <div ref={carouselRef} className="relative w-full h-full overflow-hidden">
      {images.slice(0, furthest + 2).map((image, index) => (
        <div
          key={index}
          className={`absolute inset-0 transition-opacity ${quick ? 'duration-300' : 'duration-1000'} ${
            index === currentImageIndex ? 'opacity-100' : 'opacity-0'
          }`}
        >
          <img
            src={imageVariant(image, size)}
            alt="" // decorative here: the tile's button and heading name the gallery
            className="w-full h-full object-cover"
            loading="lazy"
            width="800"
            height="600"
          />
        </div>
      ))}
    </div>
  );
};

export default Carousel;
