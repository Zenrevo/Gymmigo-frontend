/** Pure helpers for the CRM pages (unit-tested in src/admin/crm/__tests__). */
import type { Tone } from '../../components/kit';
import type { Condition, FieldDef, Rules, Stage } from './api';

export const STAGES: Stage[] = ['new', 'activated', 'engaged', 'at_risk', 'dormant', 'churned'];
export const STAGE_LABEL: Record<Stage, string> = { new: 'New', activated: 'Activated', engaged: 'Engaged', at_risk: 'At risk', dormant: 'Dormant', churned: 'Churned' };
export const STAGE_TONE: Record<Stage, Tone> = { new: 'info', activated: 'accent', engaged: 'success', at_risk: 'warning', dormant: 'neutral', churned: 'danger' };
export const ROLE_LABEL: Record<string, string> = { member: 'Member', trainer: 'Trainer', gym_owner: 'Gym owner' };

export const CATEGORY_LABEL: Record<string, string> = {
  account: 'Account', engagement: 'App use', training: 'Training', social: 'Community', commerce: 'Money', feedback: 'Feedback',
  ai: 'Migo AI', messaging: 'Messages', system: 'Errors', crm: 'CRM',
};
export const CATEGORY_TONE: Record<string, Tone> = {
  account: 'info', engagement: 'neutral', training: 'success', social: 'accent', commerce: 'warning', feedback: 'info', ai: 'accent',
  messaging: 'neutral', system: 'danger', crm: 'info',
};

export const OP_LABEL: Record<string, string> = {
  eq: 'is', neq: 'is not', gt: 'more than', gte: 'at least', lt: 'less than', lte: 'at most', between: 'between', contains: 'contains', in: 'is any of',
  not_in: 'is none of', within_days: 'in the last … days', older_than_days: 'more than … days ago', in_next_days: 'in the next … days',
  before: 'before', after: 'on or after', empty: 'is empty', not_empty: 'is set', is: 'is', is_not: 'is not', has_any: 'has any of',
  has_all: 'has all of', has_none: 'has none of', has: 'has', has_not: "doesn't have", did: 'did', did_not: "didn't do",
};

export const TAG_CLASS: Record<string, string> = {
  slate: 'bg-surface-sunken text-ink-muted', red: 'bg-danger-soft text-danger', orange: 'bg-accent-soft text-accent-text',
  amber: 'bg-warning-soft text-warning', green: 'bg-success-soft text-success', teal: 'bg-success-soft text-success',
  blue: 'bg-info-soft text-info', indigo: 'bg-info-soft text-info', purple: 'bg-accent-soft text-accent-text', pink: 'bg-danger-soft text-danger',
};

export function healthTone(score: number): Tone {
  return score >= 70 ? 'success' : score >= 40 ? 'warning' : 'danger';
}

/** A sensible starting value when an admin picks a field and operator. */
export function defaultValue(field: FieldDef | undefined, op: string): unknown {
  if (!field || op === 'empty' || op === 'not_empty') return undefined;
  switch (field.type) {
    case 'number':
      return op === 'between' ? [0, 1000] : 0;
    case 'date':
      return ['within_days', 'older_than_days', 'in_next_days'].includes(op) ? 30 : new Date().toISOString().slice(0, 10);
    case 'bool':
      return true;
    case 'enum':
      return field.options.slice(0, 1);
    case 'roles':
      return field.options[0];
    case 'tags':
      return [];
    case 'event':
      return { kind: [], days: 30, min_count: 1 };
    default:
      return op === 'in' ? [] : '';
  }
}

export function newCondition(fields: FieldDef[], key = 'lifecycle_stage'): Condition {
  const f = fields.find(x => x.key === key) ?? fields[0];
  const op = f?.ops[0] ?? 'eq';
  return { field: f?.key ?? key, op, value: defaultValue(f, op) };
}

/** Change a condition's field or operator, resetting the value when its shape changes. */
export function updateCondition(c: Condition, fields: FieldDef[], patch: Partial<Condition>): Condition {
  if (patch.field && patch.field !== c.field) {
    const f = fields.find(x => x.key === patch.field);
    const op = f?.ops[0] ?? 'eq';
    return { field: patch.field, op, value: defaultValue(f, op) };
  }
  if (patch.op && patch.op !== c.op) {
    const f = fields.find(x => x.key === c.field);
    const sameShape = shapeOf(f, patch.op) === shapeOf(f, c.op);
    return { ...c, op: patch.op, value: sameShape && patch.value === undefined ? c.value : patch.value ?? defaultValue(f, patch.op) };
  }
  return { ...c, ...patch };
}

function shapeOf(f: FieldDef | undefined, op: string): string {
  if (!f) return op;
  if (op === 'empty' || op === 'not_empty') return 'none';
  if (f.type === 'number') return op === 'between' ? 'range' : 'num';
  if (f.type === 'date') return ['within_days', 'older_than_days', 'in_next_days'].includes(op) ? 'days' : 'date';
  if (f.type === 'text') return op === 'in' ? 'list' : 'text';
  return f.type;
}

/** Client-side check before sending (the server validates again). Returns a message or null. */
export function conditionProblem(c: Condition, fields: FieldDef[]): string | null {
  const f = fields.find(x => x.key === c.field);
  if (!f) return 'Pick a field.';
  if (!f.ops.includes(c.op)) return 'Pick an operator.';
  if (c.op === 'empty' || c.op === 'not_empty') return null;
  const v = c.value;
  if (f.type === 'event') {
    const e = v as { kind?: string[]; days?: number };
    return e?.kind?.length ? null : 'Pick an event.';
  }
  if (Array.isArray(v)) return v.length ? null : 'Pick at least one value.';
  if (f.type === 'number' || (f.type === 'date' && typeof v === 'number')) return Number.isFinite(Number(v)) && String(v) !== '' ? null : 'Enter a number.';
  if (f.type === 'owner') return typeof v === 'string' && v ? null : 'Pick an admin.';
  if (typeof v === 'string' && !v.trim()) return 'Enter a value.';
  return null;
}

export function rulesProblem(rules: Rules, fields: FieldDef[]): string | null {
  for (let i = 0; i < rules.conditions.length; i++) {
    const p = conditionProblem(rules.conditions[i], fields);
    if (p) return `Condition ${i + 1}: ${p}`;
  }
  return null;
}

/** Contact filters → query params for /crm/contacts (and its CSV export). */
export type ContactFilters = { q: string; stage: Stage[]; role: string; tag: string; owner: string; segment_id: string; sort: string; dir: 'asc' | 'desc' };
export const EMPTY_FILTERS: ContactFilters = { q: '', stage: [], role: '', tag: '', owner: '', segment_id: '', sort: 'last_active', dir: 'desc' };

export function contactParams(f: ContactFilters, page?: number, pageSize?: number): Record<string, string | number | undefined> {
  return {
    q: f.q.trim() || undefined,
    stage: f.stage.length ? f.stage.join(',') : undefined,
    role: f.role || undefined,
    tag: f.tag || undefined,
    owner: f.owner || undefined,
    segment_id: f.segment_id || undefined,
    sort: f.sort,
    dir: f.dir,
    page,
    page_size: pageSize,
  };
}

export function toggle<T>(list: T[], item: T): T[] {
  return list.includes(item) ? list.filter(x => x !== item) : [...list, item];
}

/** "+12.5%" / "−3%" / "new" for KPI cards. */
export function changeText(pct: number | null, previous: number): { text: string; tone: Tone } {
  if (pct === null) return previous === 0 ? { text: 'new', tone: 'neutral' } : { text: '—', tone: 'neutral' };
  const tone: Tone = pct > 0 ? 'success' : pct < 0 ? 'danger' : 'neutral';
  const n = Math.abs(pct) >= 100 ? Math.round(pct) : Math.round(pct * 10) / 10;
  return { text: `${pct > 0 ? '+' : pct < 0 ? '−' : ''}${Math.abs(n)}%`, tone };
}

/** Background for a retention cell: darker = more people came back. */
export function heat(pct: number): string {
  const a = Math.max(0, Math.min(1, pct / 100));
  return `rgba(255, 87, 34, ${(0.08 + a * 0.82).toFixed(2)})`;
}

export function relative(iso: string | null | undefined, now = Date.now()): string {
  if (!iso) return 'never';
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return '—';
  const s = Math.round((now - t) / 1000);
  if (s < 0) {
    const d = Math.round(-s / 86400);
    return d <= 0 ? 'later today' : `in ${d}d`;
  }
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  const d = Math.floor(s / 86400);
  return d < 60 ? `${d}d ago` : `${Math.floor(d / 30)}mo ago`;
}

export function bytes(n: number): string {
  if (n < 1024) return `${n} B`;
  const units = ['KB', 'MB', 'GB', 'TB'];
  let v = n / 1024;
  let i = 0;
  while (v >= 1024 && i < units.length - 1) {
    v /= 1024;
    i++;
  }
  return `${v >= 10 ? Math.round(v) : v.toFixed(1)} ${units[i]}`;
}

/** Freshness of a table or source: fresh (<2h), stale (<26h), old. */
export function freshness(iso: string | null, now = Date.now()): { label: string; tone: Tone } {
  if (!iso) return { label: 'no data', tone: 'neutral' };
  const h = (now - new Date(iso).getTime()) / 3_600_000;
  return { label: relative(iso, now), tone: h < 2 ? 'success' : h < 26 ? 'warning' : 'danger' };
}

export function csvName(what: string, now = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `gymmigo-${what}-${now.getFullYear()}${p(now.getMonth() + 1)}${p(now.getDate())}-${p(now.getHours())}${p(now.getMinutes())}.csv`;
}

/** Event props worth showing as chips (skips ids and empty values). */
export function propChips(props: Record<string, unknown>): string[] {
  return Object.entries(props)
    .filter(([k, v]) => v !== null && v !== undefined && v !== '' && !k.endsWith('_id') && k !== 'revenue' && typeof v !== 'object')
    .slice(0, 4)
    .map(([k, v]) => `${k.replace(/_/g, ' ')}: ${typeof v === 'boolean' ? (v ? 'yes' : 'no') : String(v)}`);
}

/** Group a timeline by IST day for headers. */
export function dayKey(iso: string): string {
  return new Date(iso).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata', weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
}

/** Whether period `i` of a cohort (ISO date of its first day) has started yet; future cells render blank. */
export function cohortCellElapsed(cohort: string, i: number, period: 'week' | 'month', today = new Date()): boolean {
  const [y, m, d] = cohort.slice(0, 10).split('-').map(Number);
  const start = period === 'week' ? new Date(Date.UTC(y, m - 1, d + 7 * i)) : new Date(Date.UTC(y, m - 1 + i, 1));
  const t = new Date(Date.UTC(today.getFullYear(), today.getMonth(), today.getDate()));
  return start.getTime() <= t.getTime();
}

/** Short x-axis label for a YYYY-MM-DD day. */
export function shortDay(iso: string): string {
  const [, m, d] = iso.split('-').map(Number);
  return `${d} ${['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][m - 1]}`;
}

/** Money metrics are rupees; everything else is a count. */
export const MONEY_METRICS = new Set(['revenue', 'refunds', 'online_paid']);

/** Permission string: `a|b` = either, `a&b` = both. */
export function allowed(perm: string, can: (p: string) => boolean): boolean {
  return perm.split('|').some(alt => alt.split('&').every(p => can(p)));
}
