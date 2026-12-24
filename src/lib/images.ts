// Originals live under public/{photography,creative_coding}/. `npm run thumbs:generate`
// mirrors that tree into thumbs/ (gallery tiles) and large/ (fullscreen viewer).
export function imageVariant(src: string, variant: 'thumbs' | 'large'): string {
  return src.replace(/^\/(photography|creative_coding)\//, `/${variant}/$1/`);
}
