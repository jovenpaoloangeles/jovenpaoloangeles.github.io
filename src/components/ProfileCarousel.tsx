import { useEffect, useState } from 'react';
import { reducedMotion } from '@/lib/motion';

const profileImages = [
  {
    src: '/profile_pictures/profile-photo.webp',
    alt: 'Portrait of Joven Paolo Angeles smiling outdoors'
  },
  {
    src: '/profile_pictures/profileart.png',
    alt: 'Illustrated self-portrait of Joven Paolo Angeles in geometric style'
  }
];

const SHOW_MS = 5000;

/** The photo gives way to the drawing once, then comes back and stays. After that, point at it or tap it. */
export function ProfileCarousel() {
  const [currentImageIndex, setCurrentImageIndex] = useState(0);

  useEffect(() => {
    if (reducedMotion()) return;
    const there = setTimeout(() => setCurrentImageIndex(1), SHOW_MS);
    const back = setTimeout(() => setCurrentImageIndex(0), 2 * SHOW_MS);
    return () => {
      clearTimeout(there);
      clearTimeout(back);
    };
  }, []);

  return (
    <div
      className="relative w-40 h-40 mx-auto mb-4 rounded-full border-4 border-primary overflow-hidden"
      role="region"
      aria-label="Profile photo carousel"
      aria-roledescription="carousel"
      onPointerEnter={() => setCurrentImageIndex(1)}
      onPointerLeave={() => setCurrentImageIndex(0)}
    >

      {profileImages.map((image, index) => {
        const isActive = index === currentImageIndex;
        return (
          <div
            key={image.src}
            className={`absolute inset-0 transition-opacity duration-1000 ${
              isActive ? 'opacity-100' : 'opacity-0'
            }`}
            role="group"
            aria-roledescription="slide"
            aria-label={`${index + 1} of ${profileImages.length}`}
            aria-hidden={!isActive}
          >
            <img
              src={image.src}
              alt={image.alt}
              className="w-full h-full object-cover"
              loading={index !== 0 ? "lazy" : undefined}
            />
          </div>
        );
      })}
    </div>
  );
}
