/**
 * Call from a link to `#tab`. The hash itself switches the tab (App listens for
 * hashchange); this brings the opened one into view from further down the page.
 */
export const showTab = (tab: string) =>
  setTimeout(() => document.getElementById(`tab-${tab}`)?.scrollIntoView({ block: 'start' }), 50);
