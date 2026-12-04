import type { Challenge, Comment, CommunityEvent, FollowStatus, MediaItem, NewPost, PeopleTag, Post, Sticker, Story, WorkoutCard } from '../../api/communityTypes';

export const MAX_IMAGES = 20;
export const MAX_ALT = 200;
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
  if (videos.length > 1 || (videos.length === 1 && picks.length > 1)) return `Post one video, or up to ${MAX_IMAGES} photos.`;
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

/**
 * Uploaded picks → the post's media list (transformations get before/after labels in order).
 * `extra[i]` carries the alt text and, for a video, the uploaded cover image.
 */
export function toMedia(
  kind: NewPost['kind'],
  picks: Pick[],
  urls: string[],
  dates?: (string | undefined)[],
  extra?: ({ alt?: string; thumbUrl?: string } | undefined)[],
): MediaItem[] {
  return picks.map((p, i) => {
    const video = p.mime.startsWith('video/');
    const m: MediaItem = { url: urls[i], type: video ? 'video' : 'image' };
    const alt = extra?.[i]?.alt?.trim();
    if (alt) m.alt = alt.slice(0, MAX_ALT);
    if (video && extra?.[i]?.thumbUrl) m.thumb_url = extra[i]!.thumbUrl;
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


// ─── v2: mentions, tags, comments, follow state ─────────────────────────────

/** Text → plain / #tag / @mention pieces (same rules as the server: tags 2–40, usernames 3–30). */
export type RichPart = { kind: 'text' | 'tag' | 'mention'; text: string };
export function richParts(text: string): RichPart[] {
  const out: RichPart[] = [];
  const re = /(^|[^A-Za-z0-9_@.])([#@])([A-Za-z0-9_][A-Za-z0-9_.]{1,39})/g;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    const start = m.index + m[1].length;
    let word = m[3].replace(/\.+$/, '');
    if (m[2] === '#') word = word.replace(/\./g, '');
    const ok = m[2] === '#' ? /^[A-Za-z0-9_]{2,40}$/.test(word) && !/^\d+$/.test(word) : word.length >= 3 && word.length <= 30;
    if (!ok) continue;
    if (start > last) out.push({ kind: 'text', text: text.slice(last, start) });
    out.push({ kind: m[2] === '#' ? 'tag' : 'mention', text: `${m[2]}${word}` });
    last = start + 1 + word.length;
    re.lastIndex = last;
  }
  if (last < text.length) out.push({ kind: 'text', text: text.slice(last) });
  return out;
}

/** The @word being typed at the cursor (for autocomplete), or null. */
export function mentionQuery(text: string, cursor: number = text.length): { query: string; start: number } | null {
  const before = text.slice(0, cursor);
  const m = /(^|\s)@([A-Za-z0-9_.]{0,30})$/.exec(before);
  return m ? { query: m[2], start: before.length - m[2].length - 1 } : null;
}

/** Replace the @word at the cursor with the chosen username (and a space). */
export function insertMention(text: string, cursor: number, username: string): { text: string; cursor: number } {
  const q = mentionQuery(text, cursor);
  if (!q) return { text, cursor };
  const next = `${text.slice(0, q.start)}@${username} ${text.slice(cursor).replace(/^\s+/, '')}`;
  return { text: next, cursor: q.start + username.length + 2 };
}

export const COMMENT_EDIT_MINUTES = 15;
/** Comments can be edited for 15 minutes (like Instagram). */
export function canEditComment(createdAt: string, now: Date = new Date()): boolean {
  return now.getTime() - new Date(createdAt).getTime() <= COMMENT_EDIT_MINUTES * 60_000;
}

/** Follow button label for a card or profile. */
/** One follow state from a card (older cards only have is_following). */
export function followState(u: { follow_status?: FollowStatus; is_following: boolean }): FollowStatus {
  return u.follow_status ?? (u.is_following ? 'following' : 'none');
}

export function followLabel(status: FollowStatus | undefined, isFollowing: boolean, followsYou = false): string {
  if (status === 'requested') return 'Requested';
  if (status === 'following' || isFollowing) return 'Following';
  return followsYou ? 'Follow back' : 'Follow';
}

/** Like count as shown: hidden counts become "Liked by others". */
export function likeLabel(post: Pick3<Post, 'like_count' | 'likes_hidden' | 'liked_by_me'>): string {
  if (post.like_count == null) return post.liked_by_me ? 'Liked' : 'Like';
  return post.like_count ? compact(post.like_count) : 'Like';
}
type Pick3<T, K extends keyof T> = { [P in K]: T[P] };

/** Move one item (reorder photos). Out-of-range moves return the list as is. */
export function moveItem<T>(list: T[], from: number, to: number): T[] {
  if (from === to || from < 0 || to < 0 || from >= list.length || to >= list.length) return list;
  const out = list.slice();
  const [x] = out.splice(from, 1);
  out.splice(to, 0, x);
  return out;
}

/** New photo order (old indexes) → tags follow their photo; tags on removed photos go. */
export function remapTags<T extends { media_index: number }>(tags: T[], order: number[]): T[] {
  return tags.flatMap(t => {
    const i = order.indexOf(t.media_index);
    return i < 0 ? [] : [{ ...t, media_index: i }];
  });
}

/** A tap on a photo → tag position 0..1 (kept inside the frame). */
export function tagPoint(x: number, y: number, w: number, h: number): { x: number; y: number } {
  const c = (v: number) => Math.round(Math.max(0.02, Math.min(0.98, v)) * 1000) / 1000;
  return { x: c(w ? x / w : 0.5), y: c(h ? y / h : 0.5) };
}

/** Tags shown on one photo (pending ones only to the tagged person and the author). */
export function tagsOn(tags: PeopleTag[] | undefined, index: number, viewerId?: string, isAuthor = false): PeopleTag[] {
  return (tags ?? []).filter(t => t.media_index === index && t.x != null && (!t.pending || isAuthor || t.user_id === viewerId));
}

/** Allowed music-link hosts (mirrors the server). */
const SONG_HOSTS: [RegExp, string][] = [
  [/(^|\.)open\.spotify\.com$|(^|\.)spotify\.link$/, 'Spotify'],
  [/(^|\.)music\.youtube\.com$/, 'YouTube Music'],
  [/(^|\.)(www\.)?youtube\.com$|(^|\.)youtu\.be$/, 'YouTube'],
  [/(^|\.)jiosaavn\.com$/, 'JioSaavn'],
  [/(^|\.)music\.apple\.com$/, 'Apple Music'],
  [/(^|\.)gaana\.com$/, 'Gaana'],
  [/(^|\.)wynk\.in$/, 'Wynk'],
];
/** "Now training to" link → provider name, or null if it isn't a supported music link. */
export function songProvider(url: string): string | null {
  const m = /^https:\/\/([^/?#]+)/i.exec(url.trim());
  if (!m) return null;
  const host = m[1].toLowerCase();
  return SONG_HOSTS.find(([re]) => re.test(host))?.[1] ?? null;
}

/** 0:42, 3:05 */
export function clock(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** One line for a workout card: "45 min · 5.2 km · 380 kcal". */
export function workoutLine(w: WorkoutCard): string {
  const parts: string[] = [];
  if (w.minutes) parts.push(`${Math.round(w.minutes)} min`);
  if (w.distance_km) parts.push(`${Math.round(w.distance_km * 100) / 100} km`);
  if (w.pace_s_per_km) parts.push(`${clock(w.pace_s_per_km)} /km`);
  const kcal = w.kcal_burned ?? w.kcal;
  if (kcal && w.kind !== 'meal') parts.push(`${Math.round(kcal)} kcal`);
  if (w.kind === 'meal' && w.kcal) parts.push(`${Math.round(w.kcal)} kcal`);
  if (w.protein_g) parts.push(`${Math.round(w.protein_g)} g protein`);
  if (w.gym_name && w.source === 'checkin') parts.push(w.gym_name);
  return parts.join(' · ');
}

// ─── v2: stories ────────────────────────────────────────────────────────────

export const STORY_SECONDS = 6;
export const STORY_REACTIONS = ['🔥', '💪', '👏', '😍', '😮', '🙌', '💯', '❤️'];

/** How long one story plays (videos: their length, capped at 60 s). */
export function storyDuration(s: Pick3<Story, 'media'>): number {
  return s.media.type === 'video' ? Math.min(60, Math.max(1, s.media.duration_s ?? STORY_SECONDS)) : STORY_SECONDS;
}

/** The first story to open for an author: the first unseen, else the first. */
export function firstUnseen(stories: Pick3<Story, 'seen'>[]): number {
  const i = stories.findIndex(s => !s.seen);
  return i < 0 ? 0 : i;
}

/** Tap left / right in the viewer → the next position (null = close; author change when it runs off either end). */
export function storyStep(
  pos: { author: number; story: number },
  counts: number[],
  dir: 1 | -1,
): { author: number; story: number } | null {
  const n = counts[pos.author] ?? 0;
  const next = pos.story + dir;
  if (next >= 0 && next < n) return { author: pos.author, story: next };
  const a = pos.author + dir;
  if (a < 0) return { author: pos.author, story: 0 };
  if (a >= counts.length) return null;
  return { author: a, story: dir === 1 ? 0 : Math.max(0, (counts[a] ?? 1) - 1) };
}

/** "Ends in 2d 4h", "Ends in 35m", "Ended". */
export function countdownLabel(endsAt: string, now: Date = new Date()): string {
  const ms = new Date(endsAt).getTime() - now.getTime();
  if (ms <= 0) return 'Ended';
  const m = Math.floor(ms / 60000);
  const d = Math.floor(m / 1440);
  const h = Math.floor((m % 1440) / 60);
  if (d) return `${d}d ${h}h`;
  if (h) return `${h}h ${m % 60}m`;
  return `${m}m`;
}

/** Hours left on a story ("23h", "40m"). */
export function storyLeft(expiresAt: string, now: Date = new Date()): string {
  const m = Math.max(0, Math.round((new Date(expiresAt).getTime() - now.getTime()) / 60000));
  return m >= 60 ? `${Math.floor(m / 60)}h` : `${m}m`;
}

/** A sticker as one line for screen readers. */
export function stickerLabel(s: Sticker): string {
  switch (s.type) {
    case 'poll': return `Poll: ${s.question ?? ''} ${s.options?.join(' or ') ?? ''}`.trim();
    case 'question': return `Question: ${s.prompt ?? ''}`;
    case 'workout': return s.card ? `Workout: ${s.card.title}. ${workoutLine(s.card)}` : 'Workout';
    case 'countdown': return `Countdown: ${s.title ?? ''}`;
    case 'challenge': return `Challenge: ${s.title ?? ''}`;
    case 'mention': return `@${s.username ?? s.name ?? ''}`;
    case 'gym': return `At ${s.name ?? ''}`;
    case 'hashtag': return `#${s.tag ?? ''}`;
    default: return s.text ?? '';
  }
}

/** Top-level comments, each followed by its replies (orphans at the end). */
export function thread(all: Comment[]): Comment[] {
  const top = all.filter(c => !c.parent_id);
  return top.flatMap(t => [t, ...all.filter(c => c.parent_id === t.id)]).concat(all.filter(c => c.parent_id && !top.some(t => t.id === c.parent_id)));
}

const CATEGORY_LABEL: Record<string, string> = {
  lifter: 'Lifter', powerlifter: 'Powerlifter', bodybuilder: 'Bodybuilder', runner: 'Runner', cyclist: 'Cyclist', swimmer: 'Swimmer',
  yogi: 'Yogi', calisthenics: 'Calisthenics', crossfit: 'CrossFit', martial_artist: 'Martial artist', dancer: 'Dancer', athlete: 'Athlete',
  walker: 'Walker', beginner: 'Just starting', coach: 'Coach', nutritionist: 'Nutritionist', physio: 'Physio', gym: 'Gym',
};
/** Fitness category shown under a profile name ("Lifter", "Just starting"). */
export const categoryLabel = (c: string | null | undefined) => (c ? CATEGORY_LABEL[c] ?? c : null);

/** Training stats a member can show on their profile (computed by the server). */
export const STAT_LABEL: Record<string, string> = {
  goal: 'Goal',
  home_gym: 'Home gym',
  streak: 'Streak',
  checkins: 'Gym sessions',
  workouts_30d: 'Workout days (30 days)',
  active_minutes_30d: 'Active minutes (30 days)',
  longest_run_km: 'Longest run',
  total_run_km: 'Total km run',
};

/** "/app/community/stories?authors=a,b&start=b" */
export const storiesUrl = (authors: string[], start: string) => `/app/community/stories?authors=${authors.map(encodeURIComponent).join(',')}&start=${encodeURIComponent(start)}`;
