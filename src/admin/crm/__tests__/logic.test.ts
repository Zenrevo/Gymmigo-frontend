import { describe, expect, it } from 'vitest';
import type { FieldDef } from '../api';
import {
  EMPTY_FILTERS, allowed, bytes, changeText, cohortCellElapsed, conditionProblem, contactParams, csvName, defaultValue, freshness, heat,
  newCondition, propChips, relative, rulesProblem, shortDay, toggle, updateCondition,
} from '../logic';

const F: FieldDef[] = [
  { key: 'lifecycle_stage', label: 'Stage', type: 'enum', ops: ['in', 'not_in'], options: ['new', 'engaged'] },
  { key: 'health_score', label: 'Health', type: 'number', ops: ['eq', 'gt', 'between'], options: [] },
  { key: 'last_active_at', label: 'Last active', type: 'date', ops: ['within_days', 'older_than_days', 'before', 'empty'], options: [] },
  { key: 'city', label: 'City', type: 'text', ops: ['eq', 'contains', 'in', 'empty'], options: [] },
  { key: 'tags', label: 'Tags', type: 'tags', ops: ['has_any'], options: [] },
  { key: 'owner_admin_id', label: 'Owner', type: 'owner', ops: ['is', 'empty'], options: [] },
  { key: 'event', label: 'Did', type: 'event', ops: ['did', 'did_not'], options: [] },
  { key: 'is_banned', label: 'Banned', type: 'bool', ops: ['is'], options: [] },
];
const f = (k: string) => F.find(x => x.key === k)!;

describe('segment builder', () => {
  it('starts with sensible values per type', () => {
    expect(newCondition(F)).toEqual({ field: 'lifecycle_stage', op: 'in', value: ['new'] });
    expect(defaultValue(f('health_score'), 'between')).toEqual([0, 1000]);
    expect(defaultValue(f('last_active_at'), 'within_days')).toBe(30);
    expect(defaultValue(f('last_active_at'), 'before')).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(defaultValue(f('event'), 'did')).toEqual({ kind: [], days: 30, min_count: 1 });
    expect(defaultValue(f('city'), 'empty')).toBeUndefined();
    expect(defaultValue(f('is_banned'), 'is')).toBe(true);
  });

  it('resets the value when the field changes, keeps it when the operator keeps its shape', () => {
    const c = { field: 'health_score', op: 'gt', value: 70 };
    expect(updateCondition(c, F, { field: 'city' })).toEqual({ field: 'city', op: 'eq', value: '' });
    expect(updateCondition(c, F, { op: 'eq' }).value).toBe(70);
    expect(updateCondition(c, F, { op: 'between' }).value).toEqual([0, 1000]);
    const d = { field: 'last_active_at', op: 'within_days', value: 14 };
    expect(updateCondition(d, F, { op: 'older_than_days' }).value).toBe(14);
    expect(updateCondition(d, F, { op: 'empty' }).value).toBeUndefined();
    expect(updateCondition(d, F, { value: 7 }).value).toBe(7);
  });

  it('flags incomplete conditions before sending', () => {
    expect(conditionProblem({ field: 'nope', op: 'eq' }, F)).toBe('Pick a field.');
    expect(conditionProblem({ field: 'city', op: 'gt', value: 'x' }, F)).toBe('Pick an operator.');
    expect(conditionProblem({ field: 'city', op: 'eq', value: '  ' }, F)).toBe('Enter a value.');
    expect(conditionProblem({ field: 'city', op: 'empty' }, F)).toBeNull();
    expect(conditionProblem({ field: 'tags', op: 'has_any', value: [] }, F)).toBe('Pick at least one value.');
    expect(conditionProblem({ field: 'health_score', op: 'gt', value: '' }, F)).toBe('Enter a number.');
    expect(conditionProblem({ field: 'health_score', op: 'gt', value: 0 }, F)).toBeNull();
    expect(conditionProblem({ field: 'owner_admin_id', op: 'is', value: '' }, F)).toBe('Pick an admin.');
    expect(conditionProblem({ field: 'event', op: 'did', value: { kind: [], days: 30 } }, F)).toBe('Pick an event.');
    expect(conditionProblem({ field: 'event', op: 'did', value: { kind: ['checked_in'], days: 30 } }, F)).toBeNull();
    expect(rulesProblem({ match: 'all', conditions: [newCondition(F), { field: 'city', op: 'eq', value: '' }] }, F)).toBe('Condition 2: Enter a value.');
    expect(rulesProblem({ match: 'any', conditions: [] }, F)).toBeNull();
  });
});

describe('filters and formatting', () => {
  it('turns contact filters into query params, dropping empties', () => {
    expect(contactParams(EMPTY_FILTERS, 2, 50)).toEqual({
      q: undefined, stage: undefined, role: undefined, tag: undefined, owner: undefined, segment_id: undefined, sort: 'last_active', dir: 'desc', page: 2, page_size: 50,
    });
    const p = contactParams({ ...EMPTY_FILTERS, q: ' asha ', stage: ['at_risk', 'dormant'], owner: 'me' });
    expect(p).toMatchObject({ q: 'asha', stage: 'at_risk,dormant', owner: 'me' });
  });

  it('toggles list items', () => {
    expect(toggle(['a'], 'b')).toEqual(['a', 'b']);
    expect(toggle(['a', 'b'], 'a')).toEqual(['b']);
  });

  it('formats KPI change', () => {
    expect(changeText(12.345, 10)).toEqual({ text: '+12.3%', tone: 'success' });
    expect(changeText(-3, 10)).toEqual({ text: '−3%', tone: 'danger' });
    expect(changeText(250.4, 10).text).toBe('+250%');
    expect(changeText(0, 10)).toEqual({ text: '0%', tone: 'neutral' });
    expect(changeText(null, 0).text).toBe('new');
    expect(changeText(null, 5).text).toBe('—');
  });

  it('formats relative times, bytes and freshness', () => {
    const now = Date.parse('2026-12-04T12:00:00Z');
    expect(relative(null, now)).toBe('never');
    expect(relative('2026-12-04T11:59:30Z', now)).toBe('just now');
    expect(relative('2026-12-04T11:15:00Z', now)).toBe('45m ago');
    expect(relative('2026-12-04T06:00:00Z', now)).toBe('6h ago');
    expect(relative('2026-11-24T12:00:00Z', now)).toBe('10d ago');
    expect(relative('2026-06-04T12:00:00Z', now)).toBe('6mo ago');
    expect(relative('2026-12-07T12:00:00Z', now)).toBe('in 3d');
    expect(relative('garbage', now)).toBe('—');
    expect(bytes(512)).toBe('512 B');
    expect(bytes(1536)).toBe('1.5 KB');
    expect(bytes(50 * 1024 * 1024)).toBe('50 MB');
    expect(freshness('2026-12-04T11:00:00Z', now).tone).toBe('success');
    expect(freshness('2026-12-03T20:00:00Z', now).tone).toBe('warning');
    expect(freshness('2026-12-01T12:00:00Z', now).tone).toBe('danger');
    expect(freshness(null, now)).toEqual({ label: 'no data', tone: 'neutral' });
  });

  it('names CSV exports with a timestamp', () => {
    expect(csvName('customers', new Date(2026, 11, 4, 9, 5))).toBe('gymmigo-customers-20261204-0905.csv');
  });

  it('shows readable event props only', () => {
    expect(propChips({ gym_id: 'x', revenue: true, method: 'upi', paid: false, nested: { a: 1 }, empty: '', km: 5.2 })).toEqual(['method: upi', 'paid: no', 'km: 5.2']);
  });

  it('shades retention cells and hides future cohort periods', () => {
    expect(heat(0)).toBe('rgba(255, 87, 34, 0.08)');
    expect(heat(100)).toBe('rgba(255, 87, 34, 0.90)');
    expect(heat(500)).toBe('rgba(255, 87, 34, 0.90)');
    const today = new Date(2026, 11, 4);
    expect(cohortCellElapsed('2026-11-23', 1, 'week', today)).toBe(true);
    expect(cohortCellElapsed('2026-11-23', 2, 'week', today)).toBe(false);
    expect(cohortCellElapsed('2026-10-01', 2, 'month', today)).toBe(true);
    expect(cohortCellElapsed('2026-10-01', 3, 'month', today)).toBe(false);
    expect(shortDay('2026-12-04')).toBe('4 Dec');
  });

  it('checks combined permissions', () => {
    const can = (p: string) => ['crm.view', 'payments.view'].includes(p);
    expect(allowed('crm.view', can)).toBe(true);
    expect(allowed('crm.view&payments.view', can)).toBe(true);
    expect(allowed('crm.view&crm.export', can)).toBe(false);
    expect(allowed('crm.export|payments.view', can)).toBe(true);
  });
});
