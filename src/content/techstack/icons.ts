export type ToolLevel = 'sig' | 'sup' | 'chip';
export type IconSpec = ['local', string] | ['mono', string];

// Icon-spec helpers — readable replacements for the raw tuple syntax:
//   local('icons/python.svg') -> served from public/
//   mono('Ab')                -> 1–2 char text fallback (no image rendered)
export const local = (path: string): IconSpec => ['local', path];
export const mono = (text: string): IconSpec => ['mono', text];

type WithIcon = { icon: IconSpec };
type WithNameAndIcon = { name: string; icon: IconSpec };

export function iconSrc(tool: WithIcon): string {
  const [kind, val] = tool.icon;
  if (kind === 'mono') return '';
  return '/' + val; // local -> served from public root
}

export function monogram(tool: WithNameAndIcon): string {
  const [kind, val] = tool.icon;
  if (kind === 'mono') return val;
  return tool.name.replace(/[^A-Za-z0-9+]/g, '').slice(0, 2);
}
