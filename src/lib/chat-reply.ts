// The model sometimes drops the "card:" part, so it is optional.
const MARKER = /\[\[(?:card:)?([a-z0-9:-]+)\]\]/g;
// The start of a marker whose end has not streamed in yet.
const UNFINISHED = /\[\[[^\]]*\]?$|\[$/;

/** Separates a reply's text from the [[card:id]] markers in it. */
export function splitReply(content: string): { text: string; cardIds: string[] } {
  const cardIds = [...new Set([...content.matchAll(MARKER)].map((m) => m[1]))];
  const text = content.replace(MARKER, '').replace(UNFINISHED, '').trim();
  return { text, cardIds };
}
