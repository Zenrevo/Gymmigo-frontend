import { beforeEach, describe, expect, it } from 'vitest';
import { webRouteFor } from '../../../api/notifications';
import type { CommunityEvent, Post } from '../../../api/community';
import { communityNav } from '../../../layouts/navConfig';
import { icsFor, toIso } from '../calendar';
import { patchDeep } from '../hooks';
import { draftError, eventWhen, mergePages, rsvpAction, timeAgo, toMedia, type Pick } from '../logic';
import { hasCommunity, isCommunityPath, lastMode, rememberMode } from '../mode';

const post = (id: string) => ({ id, like_count: 0, liked_by_me: false }) as Post;
const img = (x: Partial<Pick> = {}): Pick => ({ uri: 'blob:a', mime: 'image/jpeg', size: 1000, ...x });
const vid = (x: Partial<Pick> = {}): Pick => ({ uri: 'blob:v', mime: 'video/mp4', size: 1000, durationMs: 20000, ...x });

describe('feed', () => {
  it('merges pages without duplicates', () => {
    expect(mergePages([{ items: [post('a'), post('b')] }, { items: [post('b'), post('c')] }]).map(p => p.id)).toEqual(['a', 'b', 'c']);
  });
  it('patches every cached copy of a post', () => {
    const cache = { pages: [{ items: [post('a'), post('b')] }], one: post('a') };
    const next = patchDeep(cache, o => o.id === 'a' && 'like_count' in o, o => ({ ...o, like_count: 3 }));
    expect(next.pages[0].items[0].like_count).toBe(3);
    expect(next.one.like_count).toBe(3);
    expect(next.pages[0].items[1]).toBe(cache.pages[0].items[1]);
  });
});

describe('composer', () => {
  it('follows the server rules', () => {
    expect(draftError('post', '', [])).toMatch(/Write something/);
    expect(draftError('post', '', [vid(), img()])).toMatch(/one video/);
    expect(draftError('post', '', [vid({ durationMs: 70000 })])).toMatch(/60 seconds/);
    expect(draftError('transformation', '', [img()])).toMatch(/before and an after/);
    expect(draftError('transformation', '', [img(), img()])).toBeNull();
  });
  it('labels transformation photos before / after', () => {
    expect(toMedia('transformation', [img(), img()], ['a', 'b']).map(m => m.label)).toEqual(['before', 'after']);
  });
});

describe('events', () => {
  const ev = (x: Partial<CommunityEvent> = {}) =>
    ({ id: 'e1', title: 'Run, fast; now', description: '', state: 'upcoming', is_host: false, my_status: null, spots_left: 2, can_start_run: false,
      run_room_id: null, starts_at: '2026-12-05T01:00:00.000Z', ends_at: null, venue_name: 'Marine Drive', city: 'Mumbai', ...x }) as CommunityEvent;
  it('shows the right button', () => {
    expect(rsvpAction(ev()).label).toBe('Join');
    expect(rsvpAction(ev({ spots_left: 0 })).label).toBe('Join waitlist');
    expect(rsvpAction(ev({ my_status: 'going' })).action).toBe('leave');
    expect(rsvpAction(ev({ is_host: true, can_start_run: true })).label).toBe('Start run');
  });
  it('reads times naturally', () => {
    const now = new Date(2026, 11, 1, 9, 0);
    expect(eventWhen(new Date(2026, 11, 2, 6, 0).toISOString(), now)).toMatch(/^Tomorrow · 6:00 am$/i);
    expect(timeAgo(new Date(now.getTime() - 3 * 3600_000).toISOString(), now)).toBe('3h');
    expect(new Date(toIso('2026-12-05', '06:30')).getHours()).toBe(6);
  });
  it('makes a calendar file (one hour when there is no end)', () => {
    const ics = icsFor(ev(), 'https://gymmigo.in/app/community/e/e1');
    expect(ics).toContain('DTSTART:20261205T010000Z');
    expect(ics).toContain('DTEND:20261205T020000Z');
    expect(ics).toContain('SUMMARY:Run\\, fast\\; now');
    expect(ics).toContain('LOCATION:Marine Drive\\, Mumbai');
  });
});

describe('mode and navigation', () => {
  beforeEach(() => localStorage.clear());
  it('Community has its own bottom bar with Create in the centre', () => {
    const nav = communityNav();
    expect(nav.tabs.map(t => t.label)).toEqual(['Feed', 'Discover', 'Create', 'Events', 'Me']);
    expect(nav.tabs.find(t => t.center)?.to).toBe('/app/community/new');
  });
  it('knows Community pages and remembers the last mode', () => {
    expect(isCommunityPath('/app/community')).toBe(true);
    expect(isCommunityPath('/app/community/p/1')).toBe(true);
    expect(isCommunityPath('/app/communityx')).toBe(false);
    expect(hasCommunity('user') && hasCommunity('trainer') && !hasCommunity('gym_owner')).toBe(true);
    expect(lastMode()).toBe('fitness');
    rememberMode('community');
    expect(lastMode()).toBe('community');
  });
  it('community notifications open the right page', () => {
    expect(webRouteFor({ type: 'post_comment', data: { post_id: 'p1' } } as never)).toBe('/app/community/p/p1');
    expect(webRouteFor({ type: 'waitlist_promoted', data: { event_id: 'e1' } } as never)).toBe('/app/community/e/e1');
    expect(webRouteFor({ type: 'challenge_ending', data: { challenge_id: 'c1' } } as never)).toBe('/app/community/c/c1');
    expect(webRouteFor({ type: 'event_reminder', data: {} } as never)).toBe('/app/community/events');
  });
});
