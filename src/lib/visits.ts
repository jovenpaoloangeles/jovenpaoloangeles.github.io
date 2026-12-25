// Counts visits with GoatCounter (https://www.goatcounter.com). The numbers are on the
// owner's private dashboard only. It uses no cookies and none of GoatCounter's code: each
// count is one small request, built below. Nothing a visitor types, draws or shows the
// camera is ever counted, and links inside the chat are left out.

/** The `name` in name.goatcounter.com. While empty, nothing is counted and no note is shown. */
export const SITE_CODE = '';

const HOME = 'jovenpaoloangeles.github.io';
/** Opening the site once with ?dontcount turns counting off in that browser; ?docount turns it on again. */
const SKIP_KEY = 'dont-count-visits';

export function countUrl(code: string, what: { path: string; title: string; event?: boolean; referrer?: string; screen?: string }): string {
  const query = new URLSearchParams({ p: what.path, t: what.title });
  if (what.event) query.set('e', 'true');
  if (what.referrer) query.set('r', what.referrer);
  if (what.screen) query.set('s', what.screen);
  query.set('rnd', Math.random().toString(36).slice(2, 7)); // so no copy is served from a cache
  return `https://${code}.goatcounter.com/count?${query}`;
}

/** What to call a click on a link, or null if it is not counted. */
export function linkName(link: HTMLAnchorElement): string | null {
  if (link.closest('[data-no-count]')) return null;
  if (link.protocol === 'mailto:') return 'link: email';
  if (!/^https?:$/.test(link.protocol)) return null;
  if (link.origin === window.location.origin) return link.pathname.endsWith('.pdf') ? `download: ${link.pathname.slice(1)}` : null;
  return `link: ${link.host}${link.pathname.replace(/\/$/, '')}`;
}

function wanted(): boolean {
  // Not on localhost or previews, and not for automated browsers.
  if (!SITE_CODE || window.location.hostname !== HOME || navigator.webdriver) return false;
  try {
    const asked = new URLSearchParams(window.location.search);
    if (asked.has('dontcount')) localStorage.setItem(SKIP_KEY, '1');
    if (asked.has('docount')) localStorage.removeItem(SKIP_KEY);
    return !localStorage.getItem(SKIP_KEY);
  } catch {
    return true; // storage is blocked
  }
}

function send(what: Parameters<typeof countUrl>[1]) {
  try {
    if (!wanted()) return;
    const url = countUrl(SITE_CODE, { ...what, screen: [window.screen.width, window.screen.height, window.devicePixelRatio || 1].join(',') });
    // Survives leaving the page. If it is blocked, the count is lost and the site carries on.
    if (!navigator.sendBeacon?.(url)) new Image().src = url;
  } catch { /* counting must never break the site */ }
}

let arrived = false;
export function countTab(tab: string, title: string) {
  // Only the first tab says which site the visitor came from.
  send({ path: `/#${tab}`, title, referrer: arrived ? undefined : document.referrer });
  arrived = true;
}

export const countEvent = (name: string) => send({ path: name, title: name, event: true });

/** Counts clicks on links to other sites, email and downloads. Returns the undo. */
export function countLinks(): () => void {
  const onClick = (e: MouseEvent) => {
    const link = e.target instanceof Element ? e.target.closest<HTMLAnchorElement>('a[href]') : null;
    const name = link && linkName(link);
    if (name) countEvent(name);
  };
  document.addEventListener('click', onClick);
  return () => document.removeEventListener('click', onClick);
}
