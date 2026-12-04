import { describe, expect, it } from 'vitest';
import { enqueue, screenName, type ActivityItem } from './appActivity';
import { LADDER, segmentReward } from '../today/today';

describe('app activity', () => {
  it('sends page names without ids, dates, codes or queries', () => {
    expect(screenName('/app/community/p/9b2c1f0e-1234-4abc-8def-0123456789ab?x=1')).toBe('/app/community/p/:id');
    expect(screenName('/app/day/2026-12-04')).toBe('/app/day/:date');
    expect(screenName('/app/run-room/AB12CD')).toBe('/app/run-room/:code');
    expect(screenName('/app/dashboard')).toBe('/app/dashboard');
  });
  it('skips repeated pages and stays bounded', () => {
    const item = (name: string, event: ActivityItem['event'] = 'screen_view'): ActivityItem => ({ event, name, at: 'x' });
    let q: ActivityItem[] = [];
    let last = '';
    for (const i of [item('/a'), item('/a'), item('log:meal', 'action'), item('/b')]) ({ queue: q, last } = enqueue(q, i, last));
    expect(q.map(i => i.name)).toEqual(['/a', 'log:meal', '/b']);
    for (let n = 0; n < 400; n++) ({ queue: q, last } = enqueue(q, item(`/p${n}`), last));
    expect(q).toHaveLength(200);
  });
});

describe('Migo Coins: one reward per segment a day', () => {
  it('pays only segments that have not earned today', () => {
    expect(LADDER).toEqual([10, 8, 5]);
    const c = { next_reward: 8, earned_segments: ['activity' as const], open_segments: ['meal' as const, 'workout' as const] };
    expect(segmentReward(c, 'activity')).toBe(0);
    expect(segmentReward(c, 'workout')).toBe(8);
    expect(segmentReward(undefined, 'meal')).toBe(0);
  });
});
