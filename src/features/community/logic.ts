import type { Challenge, CommunityEvent, MediaItem, NewPost, Post } from '../../api/communityTypes';

export const MAX_IMAGES = 10;
export const MAX_IMAGE_MB = 10;
export const MAX_VIDEO_MB = 50;
export const MAX_VIDEO_SECONDS = 60;
export const MAX_TEXT = 2000;

/** Infinite feed pages → one list without duplicates (a boosted post can show up again further down). */
export function mergePages(pages: { items: Post[] }[] | undefined): Post[] {
  const seen = new Set<string>();
  const out: Post[] = [];
  for (const p of pages ?? []) {
    for (const post of p.items) {
      if (seen.has(post.id)) continue;
      seen.add(post.id);
      out.push(post);
    }
  }
  return out;
}

/** A local pick (photo or video) before upload. */
export type Pick = { uri: string; mime: string; size?: number; width?: number; height?: number; durationMs?: number };

/** What's wrong with a draft, or null when it can be posted. Mirrors the server rules. */
export function draftError(kind: NewPost['kind'], text: string, picks: Pick[]): string | null {
  const videos = picks.filter(p => p.mime.startsWith('video/'));
  const images = picks.filter(p => p.mime.startsWith('image/'));
  if (text.trim().length > MAX_TEXT) return `Keep it under ${MAX_TEXT} characters.`;
  if (videos.length > 1 || (videos.length === 1 && picks.length > 1)) return 'Post one video, or up to 10 photos.';
  if (images.length > MAX_IMAGES) return `Up to ${MAX_IMAGES} photos per post.`;
  for (const v of videos) {
    if ((v.durationMs ?? 0) / 1000 > MAX_VIDEO_SECONDS + 0.5) return `Videos can be up to ${MAX_VIDEO_SECONDS} seconds.`;
    if ((v.size ?? 0) > MAX_VIDEO_MB * 1024 * 1024) return `Videos can be up to ${MAX_VIDEO_MB} MB.`;
  }
  for (const i of images) if ((i.size ?? 0) > MAX_IMAGE_MB * 1024 * 1024) return `Photos can be up to ${MAX_IMAGE_MB} MB.`;
  if (kind === 'transformation' && (images.length !== 2 || videos.length)) return 'Add a before and an after photo.';
  if (kind === 'post' && !text.trim() && !picks.length) return 'Write something or add a photo or video.';
  return null;
}

/** Uploaded picks → the post's media list (transformations get before/after labels in order). */
export function toMedia(kind: NewPost['kind'], picks: Pick[], urls: string[], dates?: (string | undefined)[]): MediaItem[] {
  return picks.map((p, i) => {
    const video = p.mime.startsWith('video/');
    const m: MediaItem = { url: urls[i], type: video ? 'video' : 'image' };
    if (p.width) m.w = Math.round(p.width);
    if (p.height) m.h = Math.round(p.height);
    if (video) m.duration_s = Math.round((p.durationMs ?? 0) / 100) / 10 || 1;
    if (kind === 'transformation') {
      m.label = i === 0 ? 'before' : 'after';
      if (dates?.[i]) m.taken_on = dates[i];
    }
    return m;
  });
}

/** "now", "5m", "3h", "2d", then "12 Mar". */
export function timeAgo(iso: string, now: Date = new Date()): string {
  const t = new Date(iso).getTime();
  const s = Math.max(0, Math.round((now.getTime() - t) / 1000));
  if (s < 60) return 'now';
  if (s < 3600) return `${Math.floor(s / 60)}m`;
  if (s < 86400) return `${Math.floor(s / 3600)}h`;
  if (s < 7 * 86400) return `${Math.floor(s / 86400)}d`;
  return new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

/** "Today · 6:30 am", "Tomorrow · 7:00 pm", "Sat, 14 Dec · 6:00 am" (device time zone). */
export function eventWhen(iso: string, now: Date = new Date()): string {
  const d = new Date(iso);
  const time = d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' }).toLowerCase();
  const day = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diff = Math.round((day(d) - day(now)) / 86400000);
  const label = diff === 0 ? 'Today' : diff === 1 ? 'Tomorrow' : d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
  return `${label} · ${time}`;
}

/** The main button on an event card. */
export function rsvpAction(e: CommunityEvent): { label: string; action: 'rsvp' | 'leave' | 'open' | null; tone: 'primary' | 'secondary' } {
  if (e.state === 'cancelled') return { label: 'Cancelled', action: null, tone: 'secondary' };
  if (e.state === 'done') return { label: 'Ended', action: null, tone: 'secondary' };
  if (e.is_host) return { label: e.can_start_run && !e.run_room_id ? 'Start run' : 'Manage', action: 'open', tone: 'primary' };
  if (e.my_status === 'going' || e.my_status === 'checked_in') return { label: 'Going ✓', action: 'leave', tone: 'secondary' };
  if (e.my_status === 'waitlist') return { label: 'On waitlist', action: 'leave', tone: 'secondary' };
  if (e.spots_left === 0) return { label: 'Join waitlist', action: 'rsvp', tone: 'primary' };
  return { label: 'Join', action: 'rsvp', tone: 'primary' };
}

export function progressPct(c: Pick2<Challenge, 'my_progress' | 'target'>): number {
  if (c.my_progress == null || !c.target) return 0;
  return Math.max(0, Math.min(1, c.my_progress / c.target));
}
type Pick2<T, K extends keyof T> = { [P in K]: T[P] };

export function compact(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  if (n >= 1000) return `${(n / 1000).toFixed(1).replace(/\.0$/, '')}k`;
  return String(Math.round(n * 10) / 10);
}

export const EVENT_KIND_LABEL: Record<CommunityEvent['kind'], string> = {
  group_run: 'Group run',
  class: 'Class',
  meetup: 'Meetup',
  race: 'Race',
  other: 'Event',
};

export const METRIC_LABEL: Record<Challenge['metric'], string> = {
  checkins: 'Gym check-ins',
  workouts: 'Workout days',
  active_minutes: 'Active minutes',
  distance_km: 'Distance (km)',
  steps: 'Steps',
  logs: 'Logs (meals, workouts)',
  custom: 'Daily tick (I did it)',
};
