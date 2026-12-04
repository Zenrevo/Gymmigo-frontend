import { http } from '../../api/envelope';

/**
 * How the member uses the site, for Migo: page names and a few key actions (never content), sent in batches.
 * The member can turn this off in Profile; the server then ignores it for Migo.
 */
export type ActivityItem = { event: 'screen_view' | 'action'; name: string; at: string; platform?: 'web' };

const FLUSH_MS = 30_000;
const MAX = 50;
let queue: ActivityItem[] = [];
let last = '';
let timer: ReturnType<typeof setInterval> | null = null;
let enabled = false;

/** "/app/community/p/123e…" → "/app/community/p/:id" (no ids or query strings leave the browser). */
export function screenName(path: string): string {
  return path
    .split('?')[0]
    .replace(/\/[0-9a-f]{8}-[0-9a-f-]{27,}/gi, '/:id')
    .replace(/\/\d{4}-\d{2}-\d{2}/g, '/:date')
    .replace(/\/[A-Z0-9]{6,}(?=\/|$)/g, '/:code')
    .replace(/[^A-Za-z0-9_:./-]/g, '')
    .slice(0, 60);
}

/** Pure: add an item, skipping repeats of the same page and keeping the queue bounded. */
export function enqueue(q: ActivityItem[], item: ActivityItem, lastScreen: string): { queue: ActivityItem[]; last: string } {
  if (!item.name) return { queue: q, last: lastScreen };
  if (item.event === 'screen_view' && item.name === lastScreen) return { queue: q, last: lastScreen };
  return { queue: [...q, item].slice(-MAX * 4), last: item.event === 'screen_view' ? item.name : lastScreen };
}

function push(event: ActivityItem['event'], name: string) {
  if (!enabled) return;
  const r = enqueue(queue, { event, name, at: new Date().toISOString(), platform: 'web' }, last);
  queue = r.queue;
  last = r.last;
}

export const trackPage = (path: string) => push('screen_view', screenName(path));
/** Key moments only, e.g. "log:meal", "post:create". */
export const trackAction = (name: string) => push('action', name.replace(/[^A-Za-z0-9_:./-]/g, '').slice(0, 60));

export async function flushActivity() {
  if (!queue.length) return;
  const batch = queue.slice(0, MAX);
  queue = queue.slice(MAX);
  try {
    await http.post('/members/me/activity', { items: batch });
  } catch {
    queue = [...batch, ...queue].slice(-MAX * 4);
  }
}

const onHide = () => document.visibilityState === 'hidden' && void flushActivity();

export function startActivity() {
  if (enabled) return;
  enabled = true;
  timer = setInterval(flushActivity, FLUSH_MS);
  document.addEventListener('visibilitychange', onHide);
}

export function stopActivity() {
  enabled = false;
  queue = [];
  last = '';
  if (timer) clearInterval(timer);
  timer = null;
  document.removeEventListener('visibilitychange', onHide);
}
