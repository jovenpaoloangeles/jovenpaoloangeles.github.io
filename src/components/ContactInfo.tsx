import { Github, Instagram } from 'lucide-react';

const LINKS = [
  { label: 'GitHub', href: 'https://github.com/jovenpaoloangeles', Icon: Github },
  { label: 'Hugging Face', href: 'https://huggingface.co/jovenpaolo' },
  { label: 'Instagram', href: 'https://www.instagram.com/jovenpaolo/', Icon: Instagram },
];

export function ContactInfo() {
  return (
    <div className="space-y-2 text-center">
      <a href="mailto:jovenpaoloangeles@gmail.com" className="inline-block py-1 text-foreground underline-offset-4 hover:underline">
        jovenpaoloangeles@gmail.com
      </a>
      <ul className="flex flex-wrap justify-center gap-2">
        {LINKS.map(({ label, href, Icon }) => (
          <li key={label}>
            <a
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-full border border-muted-foreground/40 px-3 py-1.5 text-xs font-medium text-foreground hover:bg-muted"
            >
              {Icon && <Icon className="h-3.5 w-3.5" aria-hidden="true" />}
              {label}
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}
