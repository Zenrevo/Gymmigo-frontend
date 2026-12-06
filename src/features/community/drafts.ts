import { safeStorage } from '../today/store';
import type { CommentPolicy, NewPost, PeopleTagInput, PostMusicInput, Visibility, WorkoutCard } from '../../api/communityTypes';

/**
 * A post being written, kept in this browser until it's shared or thrown away (like Instagram drafts).
 * Photos and videos can't be kept by the browser, so a draft holds the words and settings; add media again.
 */
export type PostDraft = {
  id: string;
  kind: NewPost['kind'];
  text: string;
  visibility: Visibility | null;
  tags: (PeopleTagInput & { name?: string })[];
  place: { gym_id?: string; name: string } | null;
  music: (PostMusicInput & { label?: string }) | null;
  workout: WorkoutCard | null;
  commentPolicy: CommentPolicy | null;
  hideLikes: boolean;
  collab: { user_id: string; name: string } | null;
  mediaCount: number;
  savedAt: string;
};

export const MAX_DRAFTS = 10;
const KEY = 'gymmigo_post_drafts';

/** Newest first; saving the same id replaces it; at most 10 kept. */
export function upsertDraft(list: PostDraft[], d: Omit<PostDraft, 'savedAt'>, now: Date = new Date()): PostDraft[] {
  const next = { ...d, savedAt: now.toISOString() };
  return [next, ...list.filter(x => x.id !== d.id)].slice(0, MAX_DRAFTS);
}

/** Worth keeping: has words, media or attachments. */
export function draftHasContent(d: Pick<PostDraft, 'text' | 'mediaCount' | 'tags' | 'place' | 'music' | 'workout'>): boolean {
  return !!(d.text.trim() || d.mediaCount || d.tags.length || d.place || d.music || d.workout);
}

export function loadDrafts(): PostDraft[] {
  try {
    const v = JSON.parse(safeStorage.get(KEY) ?? '[]');
    return Array.isArray(v) ? (v as PostDraft[]).filter(d => d && typeof d.id === 'string') : [];
  } catch {
    return [];
  }
}

export function saveDraft(d: Omit<PostDraft, 'savedAt'>): PostDraft[] {
  const next = upsertDraft(loadDrafts(), d);
  safeStorage.set(KEY, JSON.stringify(next));
  return next;
}

export function removeDraft(id: string): PostDraft[] {
  const next = loadDrafts().filter(d => d.id !== id);
  safeStorage.set(KEY, JSON.stringify(next));
  return next;
}
