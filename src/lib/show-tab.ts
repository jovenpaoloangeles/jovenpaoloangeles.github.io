/**
 * Call from a link to `#tab`. The hash itself switches the tab (App listens for
 * hashchange); this brings the opened one into view from further down the page, or
 * the element with `id` inside it (only for About, which needs no download).
 */
export const showTab = (tab: string, id = `tab-${tab}`) =>
  setTimeout(() => document.getElementById(id)?.scrollIntoView({ block: 'start' }), 50);
