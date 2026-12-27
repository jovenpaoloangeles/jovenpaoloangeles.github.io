import { useRef, useState } from 'react';
import { EnvelopeSimpleIcon, GithubLogoIcon, InstagramLogoIcon } from '@/components/icons';
import { Badge } from './ui/Badge';

export function ContactInfo() {
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const partRefs = useRef<Record<string, HTMLAnchorElement | null>>({});
  // The line under the address grows to the end of the part pointed at: handle, handle, whole email.
  const reached = hoveredId ? partRefs.current[hoveredId] : null;

  const contactParts = [
    {
      id: 'instagram',
      text: 'jovenpaolo',
      icon: InstagramLogoIcon,
      href: 'https://www.instagram.com/jovenpaolo/',
    },
    {
      id: 'github',
      text: 'angeles',
      icon: GithubLogoIcon,
      href: 'https://github.com/jovenpaoloangeles',
    },
    {
      id: 'email',
      text: '@gmail.com',
      icon: EnvelopeSimpleIcon,
      href: 'mailto:jovenpaoloangeles@gmail.com',
    },
  ];

  const getOpacity = (id: string) => {
    if (!hoveredId) return 'opacity-100';

    if (hoveredId === 'email') {
      return 'opacity-100';
    }

    if (hoveredId === 'github') {
      return id === 'email' ? 'opacity-30' : 'opacity-100';
    }

    if (hoveredId === 'instagram') {
      return id === 'instagram' ? 'opacity-100' : 'opacity-30';
    }

    return 'opacity-100';
  };

  const HoverIcon = () => {
    if (!hoveredId) return null;
    const Icon = contactParts.find((p) => p.id === hoveredId)?.icon;
    if (!Icon) return null;
    return (
      <div className="absolute -left-6 top-1/2 -translate-y-1/2 transition-all duration-200 opacity-100 scale-100">
        <Icon className="w-4 h-4 text-primary" />
      </div>
    );
  };

  return (
    <div className="space-y-2">
      <h3 className="font-mono text-xs font-medium uppercase tracking-wider text-muted-foreground">Contact</h3>

      {/* Email Address */}
      <div className="flex justify-center">
        <div
          className="text-medium relative inline-flex items-center group"
          onMouseLeave={() => setHoveredId(null)}
        >
          <HoverIcon />
          <span aria-hidden="true" className="absolute -bottom-1 left-0 h-0.5 bg-gold transition-[width] duration-300 motion-reduce:transition-none" style={{ width: reached ? reached.offsetLeft + reached.offsetWidth : 0 }} />
          {contactParts.map((part) => (
            <a
              key={part.id}
              ref={(node) => { partRefs.current[part.id] = node; }}
              onFocus={() => setHoveredId(part.id)}
              onBlur={() => setHoveredId(null)}
              href={part.href}
              target="_blank"
              rel="noopener noreferrer"
              className={`relative cursor-pointer text-foreground transition-opacity duration-200 hover:text-primary ${getOpacity(
                part.id
              )}`}
              onMouseEnter={() => setHoveredId(part.id)}
            >
              {part.text}
            </a>
          ))}
        </div>
      </div>

      {/* Badges */}
      <div
        className="flex flex-wrap justify-center gap-2"
        onMouseLeave={() => setHoveredId(null)}
      >
        {contactParts.map((part) => (
          <a
            key={part.id}
            href={part.href}
            target="_blank"
            rel="noopener noreferrer"
            className={`transition-all duration-200 text-foreground ${getOpacity(part.id)}`}
            onMouseEnter={() => setHoveredId(part.id)}
          >
            <Badge>
              {part.id.charAt(0).toUpperCase() + part.id.slice(1)}
            </Badge>
          </a>
        ))}
      </div>
    </div>
  );
}
