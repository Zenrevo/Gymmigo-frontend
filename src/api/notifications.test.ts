import { describe, expect, test, vi } from 'vitest';

vi.mock('../utils/api', () => ({ default: {} }));
import { timeAgo, webRouteFor } from './notifications';

describe('notification links on the web', () => {
  test('owner alerts open the gym tab only for owners and managers', () => {
    const low = { type: 'gym_low_stock', data: { gym_id: 'g1', screen: 'OwnerPos' } };
    expect(webRouteFor(low, 'gym_owner')).toBe('/app/gym-owner/gyms/g1/pos');
    expect(webRouteFor(low, 'gym_manager')).toBe('/app/gym-owner/gyms/g1/pos');
    expect(webRouteFor(low, 'user')).toBeNull();
    expect(webRouteFor({ type: 'member_applied', data: { gym_id: 'g1' } }, 'gym_owner')).toBe('/app/gym-owner/gyms/g1/members');
  });
  test('member money and sessions', () => {
    expect(webRouteFor({ type: 'payment_received', data: { gym_id: 'g1' } }, 'user')).toBe('/app/memberships');
    expect(webRouteFor({ type: 'invoice_created', data: { share_url: 'https://x/inv' } }, 'user')).toBe('https://x/inv');
    expect(webRouteFor({ type: 'invoice_created', data: { share_url: 'https://x/inv', pay_path: '/pay/tok123' } }, 'user')).toBe('/pay/tok123');
    expect(webRouteFor({ type: 'coins_earned', data: {} }, 'user')).toBeNull(); // clubs removed: old pushes open nothing
    expect(webRouteFor({ type: 'session_reminder', data: { session_id: 's1' } }, 'user')).toBe('/app/sessions/s1');
    expect(webRouteFor({ type: 'new_follower', data: {} }, 'user')).toBeNull();
  });
  test('community v2: mentions, tags, requests and stories', () => {
    expect(webRouteFor({ type: 'mention', data: { post_id: 'p1' } }, 'user')).toBe('/app/community/p/p1');
    expect(webRouteFor({ type: 'comment_like', data: { post_id: 'p1', comment_id: 'c1' } }, 'user')).toBe('/app/community/p/p1');
    expect(webRouteFor({ type: 'post_tag', data: { post_id: 'p1', pending: true } }, 'user')).toBe('/app/community/tags');
    expect(webRouteFor({ type: 'post_tag', data: { post_id: 'p1', pending: false } }, 'user')).toBe('/app/community/p/p1');
    expect(webRouteFor({ type: 'collab_invite', data: { post_id: 'p1' } }, 'user')).toBe('/app/community/tags');
    expect(webRouteFor({ type: 'collab_accepted', data: { post_id: 'p1' } }, 'user')).toBe('/app/community/p/p1');
    expect(webRouteFor({ type: 'follow_request', data: { user_id: 'u1' } }, 'user')).toBe('/app/community/requests');
    expect(webRouteFor({ type: 'follow_accepted', data: { user_id: 'u1' } }, 'user')).toBe('/app/community/u/u1');
    expect(webRouteFor({ type: 'story_reply', data: { story_id: 's1' } }, 'user')).toBe('/app/community/stories?story=s1');
    expect(webRouteFor({ type: 'story_reaction', data: { story_id: 's1' } }, 'user')).toBe('/app/community/stories?story=s1');
    expect(webRouteFor({ type: 'story_mention', data: {} }, 'user')).toBe('/app/community');
  });
  test('time ago', () => {
    const now = Date.parse('2026-11-24T12:00:00Z');
    expect(timeAgo('2026-11-24T11:55:00Z', now)).toBe('5 min ago');
    expect(timeAgo('2026-11-24T09:00:00Z', now)).toBe('3 h ago');
    expect(timeAgo('2026-11-22T12:00:00Z', now)).toBe('2 d ago');
  });
});
