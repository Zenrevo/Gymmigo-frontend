import { beforeEach, describe, expect, it } from 'vitest';
import type { Comment, PeopleTag, Story } from '../../../api/communityTypes';
import { draftHasContent, loadDrafts, MAX_DRAFTS, removeDraft, saveDraft, upsertDraft, type PostDraft } from '../drafts';
import {
  canEditComment,
  countdownLabel,
  draftError,
  firstUnseen,
  followLabel,
  followState,
  insertMention,
  likeLabel,
  MAX_IMAGES,
  mentionQuery,
  moveItem,
  remapTags,
  richParts,
  songProvider,
  storyDuration,
  storyStep,
  tagPoint,
  tagsOn,
  thread,
  toMedia,
  workoutLine,
} from '../logic';
import { createStore } from '../store';

const img = (i: number) => ({ uri: `file:///p${i}.jpg`, mime: 'image/jpeg', size: 1000 });

describe('Community v2 logic', () => {
  it('allows 20 photos, like Instagram', () => {
    expect(MAX_IMAGES).toBe(20);
    expect(draftError('post', '', Array.from({ length: 20 }, (_, i) => img(i)))).toBeNull();
    expect(draftError('post', '', Array.from({ length: 21 }, (_, i) => img(i)))).toMatch(/20/);
  });

  it('keeps alt text and the video cover in media', () => {
    const video = { uri: 'file:///v.mp4', mime: 'video/mp4', durationMs: 12_300 };
    const out = toMedia('post', [video], ['https://cdn/v.mp4'], undefined, [{ alt: ' Squats ', thumbUrl: 'https://cdn/t.jpg' }]);
    expect(out[0]).toMatchObject({ type: 'video', alt: 'Squats', thumb_url: 'https://cdn/t.jpg', duration_s: 12.3 });
    expect(toMedia('post', [img(1)], ['https://cdn/1.jpg'])[0].alt).toBeUndefined();
  });

  it('splits text into tags and mentions', () => {
    expect(richParts('Leg day with @priya_fit and #squats! mail@x.com')).toEqual([
      { kind: 'text', text: 'Leg day with ' },
      { kind: 'mention', text: '@priya_fit' },
      { kind: 'text', text: ' and ' },
      { kind: 'tag', text: '#squats' },
      { kind: 'text', text: '! mail@x.com' },
    ]);
    expect(richParts('#5 and @ab').every(p => p.kind === 'text')).toBe(true);
    expect(richParts('Run with @arjun.k.').map(p => p.text)).toEqual(['Run with ', '@arjun.k', '.']);
  });

  it('finds and inserts the @mention being typed', () => {
    expect(mentionQuery('Great set @pri')).toEqual({ query: 'pri', start: 10 });
    expect(mentionQuery('mail@x')).toBeNull();
    expect(mentionQuery('done')).toBeNull();
    expect(insertMention('Great set @pri', 14, 'priya_fit')).toEqual({ text: 'Great set @priya_fit ', cursor: 21 });
  });

  it('comment edits close after 15 minutes', () => {
    const now = new Date('2026-12-04T10:00:00Z');
    expect(canEditComment('2026-12-04T09:46:00Z', now)).toBe(true);
    expect(canEditComment('2026-12-04T09:44:00Z', now)).toBe(false);
  });

  it('labels follow state and hidden likes', () => {
    expect(followLabel('requested', false)).toBe('Requested');
    expect(followLabel('following', true)).toBe('Following');
    expect(followLabel('none', false, true)).toBe('Follow back');
    expect(likeLabel({ like_count: null, likes_hidden: true, liked_by_me: true })).toBe('Liked');
    expect(likeLabel({ like_count: 1200, liked_by_me: false })).toBe('1.2k');
  });

  it('reorders photos and moves their tags with them', () => {
    expect(moveItem(['a', 'b', 'c'], 0, 2)).toEqual(['b', 'c', 'a']);
    expect(moveItem(['a'], 0, 3)).toEqual(['a']);
    const tags = [{ user_id: 'u1', media_index: 0 }, { user_id: 'u2', media_index: 2 }];
    expect(remapTags(tags, [1, 2, 0])).toEqual([{ user_id: 'u1', media_index: 2 }, { user_id: 'u2', media_index: 1 }]);
    expect(remapTags(tags, [2])).toEqual([{ user_id: 'u2', media_index: 0 }]);
  });

  it('places tags inside the photo and hides pending ones from others', () => {
    expect(tagPoint(150, 400, 300, 375)).toEqual({ x: 0.5, y: 0.98 });
    const tags: PeopleTag[] = [
      { user_id: 'a', media_index: 0, x: 0.2, y: 0.3, pending: false },
      { user_id: 'b', media_index: 0, x: 0.5, y: 0.5, pending: true },
      { user_id: 'c', media_index: 1, x: 0.5, y: 0.5, pending: false },
    ];
    expect(tagsOn(tags, 0, 'z').map(t => t.user_id)).toEqual(['a']);
    expect(tagsOn(tags, 0, 'b').map(t => t.user_id)).toEqual(['a', 'b']);
    expect(tagsOn(tags, 0, 'z', true)).toHaveLength(2);
  });

  it('accepts music links only from supported apps', () => {
    expect(songProvider('https://open.spotify.com/track/abc')).toBe('Spotify');
    expect(songProvider('https://www.jiosaavn.com/song/x')).toBe('JioSaavn');
    expect(songProvider('https://music.youtube.com/watch?v=1')).toBe('YouTube Music');
    expect(songProvider('http://open.spotify.com/track/abc')).toBeNull();
    expect(songProvider('https://evil.example/song')).toBeNull();
  });

  it('summarises a workout card', () => {
    expect(workoutLine({ source: 'run', id: '1', kind: 'run', title: 'Run', minutes: 31, distance_km: 5.234, pace_s_per_km: 356, kcal_burned: 320 }))
      .toBe('31 min · 5.23 km · 5:56 /km · 320 kcal');
  });
});

describe('Stories', () => {
  const s = (seen: boolean, type: 'image' | 'video' = 'image', duration_s?: number) => ({ seen, media: { url: 'u', type, duration_s } }) as unknown as Story;

  it('opens at the first unseen story and times videos by length', () => {
    expect(firstUnseen([s(true), s(false), s(false)])).toBe(1);
    expect(firstUnseen([s(true), s(true)])).toBe(0);
    expect(storyDuration(s(false))).toBe(6);
    expect(storyDuration(s(false, 'video', 14))).toBe(14);
    expect(storyDuration(s(false, 'video', 300))).toBe(60);
  });

  it('steps through stories and authors', () => {
    expect(storyStep({ author: 0, story: 0 }, [2, 3], 1)).toEqual({ author: 0, story: 1 });
    expect(storyStep({ author: 0, story: 1 }, [2, 3], 1)).toEqual({ author: 1, story: 0 });
    expect(storyStep({ author: 1, story: 0 }, [2, 3], -1)).toEqual({ author: 0, story: 1 });
    expect(storyStep({ author: 1, story: 2 }, [2, 3], 1)).toBeNull();
    expect(storyStep({ author: 0, story: 0 }, [2], -1)).toEqual({ author: 0, story: 0 });
  });

  it('counts down to an event', () => {
    const now = new Date('2026-12-04T10:00:00Z');
    expect(countdownLabel('2026-12-06T14:30:00Z', now)).toBe('2d 4h');
    expect(countdownLabel('2026-12-04T10:35:00Z', now)).toBe('35m');
    expect(countdownLabel('2026-12-04T09:00:00Z', now)).toBe('Ended');
  });
});

describe('Drafts (this browser)', () => {
  const d = (id: string, text = 'x'): Omit<PostDraft, 'savedAt'> => ({
    id, kind: 'post', text, visibility: null, tags: [], place: null, music: null, workout: null, commentPolicy: null, hideLikes: false, collab: null, mediaCount: 0,
  });
  beforeEach(() => localStorage.clear());

  it('keeps the newest first, replaces by id and caps the list', () => {
    let list: PostDraft[] = [];
    for (let i = 0; i < 12; i++) list = upsertDraft(list, d(`d${i}`));
    expect(list).toHaveLength(MAX_DRAFTS);
    expect(list[0].id).toBe('d11');
    list = upsertDraft(list, d('d5', 'edited'));
    expect(list[0]).toMatchObject({ id: 'd5', text: 'edited' });
    expect(list.filter(x => x.id === 'd5')).toHaveLength(1);
  });

  it('only keeps drafts with something in them (photos count too)', () => {
    expect(draftHasContent(d('a', '  '))).toBe(false);
    expect(draftHasContent({ ...d('a', ''), place: { name: 'Marine Drive' } })).toBe(true);
    expect(draftHasContent({ ...d('a', ''), mediaCount: 2 })).toBe(true);
  });

  it('survives a reload and can be thrown away', () => {
    saveDraft(d('a', 'Leg day'));
    saveDraft(d('b', 'Run'));
    expect(loadDrafts().map(x => x.id)).toEqual(['b', 'a']);
    expect(removeDraft('b').map(x => x.id)).toEqual(['a']);
    localStorage.setItem('gymmigo_post_drafts', '{broken');
    expect(loadDrafts()).toEqual([]);
  });
});

describe('Follow state, comment threads and the sheet store', () => {
  it('reads follow state from new and old cards', () => {
    expect(followState({ follow_status: 'requested', is_following: false })).toBe('requested');
    expect(followState({ is_following: true })).toBe('following');
    expect(followState({ is_following: false })).toBe('none');
  });

  it('puts replies under their comment and keeps orphans', () => {
    const c = (id: string, parent_id: string | null = null) => ({ id, parent_id }) as unknown as Comment;
    expect(thread([c('a'), c('b'), c('r1', 'a'), c('r2', 'b'), c('r3', 'a'), c('o', 'gone')]).map(x => x.id)).toEqual(['a', 'r1', 'r3', 'b', 'r2', 'o']);
  });

  it('merges updates and tells subscribers', () => {
    const s = createStore({ menu: null as string | null, save: 0 });
    let calls = 0;
    const off = s.subscribe(() => calls++);
    s.set({ menu: 'p1' });
    expect(s.get()).toEqual({ menu: 'p1', save: 0 });
    off();
    s.set({ save: 1 });
    expect(calls).toBe(1);
  });
});
