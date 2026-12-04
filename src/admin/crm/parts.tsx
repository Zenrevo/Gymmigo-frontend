/** Shared CRM UI: badges, KPI cards, sub-navigation, the segment rule builder and data hooks. */
import type { ReactNode } from 'react';
import { NavLink } from 'react-router-dom';
import { Plus, Trash2 } from 'lucide-react';
import { Badge, Button, Card, SegmentedControl, Text, cn } from '../../components/kit';
import { useAdmin } from '../useAdmin';
import { useCrmAdmins } from './hooks';
import { type Condition, type FieldDef, type Rules, type SegmentFields, type Stage } from './api';
import { OP_LABEL, ROLE_LABEL, allowed, STAGE_LABEL, STAGE_TONE, TAG_CLASS, changeText, healthTone, newCondition, updateCondition } from './logic';

export function StageBadge({ stage, overridden }: { stage: Stage; overridden?: boolean }) {
  return <Badge label={`${STAGE_LABEL[stage] ?? stage}${overridden ? ' •' : ''}`} tone={STAGE_TONE[stage] ?? 'neutral'} />;
}

export function HealthBadge({ score }: { score: number }) {
  return <Badge label={`♥ ${score}`} tone={healthTone(score)} />;
}

export function TagPill({ name, color, onRemove }: { name: string; color?: string; onRemove?: () => void }) {
  return (
    <span className={cn('inline-flex h-6 items-center gap-1 rounded-full px-2 text-xs font-semibold', TAG_CLASS[color ?? 'slate'] ?? TAG_CLASS.slate)}>
      #{name}
      {onRemove ? (
        <button type="button" onClick={onRemove} aria-label={`Remove tag ${name}`} className="-mr-1 rounded-full px-1 hover:bg-black/10">×</button>
      ) : null}
    </span>
  );
}

export function KpiCard({ label, value, pct, previous, hint }: { label: string; value: ReactNode; pct?: number | null; previous?: number; hint?: ReactNode }) {
  const ch = pct !== undefined ? changeText(pct, previous ?? 0) : null;
  return (
    <Card padding="md" className="min-w-0">
      <Text variant="labelSm" tone="subtle" className="truncate">{label}</Text>
      <div className="mt-1 flex items-baseline gap-2">
        <span className="truncate font-display text-2xl font-extrabold tabular-nums text-ink">{value}</span>
        {ch ? <Text variant="caption" tone={ch.tone === 'neutral' ? 'subtle' : ch.tone}>{ch.text}</Text> : null}
      </div>
      {hint ? <Text variant="caption" tone="subtle" className="mt-0.5 truncate">{hint}</Text> : null}
    </Card>
  );
}

export function Panel({ title, actions, children, className }: { title: ReactNode; actions?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <Card padding="md" className={cn('min-w-0', className)}>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <Text variant="title" as="h2">{title}</Text>
        {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
      </div>
      {children}
    </Card>
  );
}

const TABS: { to: string; label: string; perm: string }[] = [
  { to: '/admin/crm', label: 'Customers', perm: 'crm.view' },
  { to: '/admin/crm/tasks', label: 'Tasks', perm: 'crm.view' },
  { to: '/admin/crm/segments', label: 'Segments', perm: 'crm.view' },
  { to: '/admin/crm/campaigns', label: 'Campaigns', perm: 'crm.view' },
  { to: '/admin/crm/transactions', label: 'Transactions', perm: 'crm.view&payments.view' },
  { to: '/admin/crm/events', label: 'Activity', perm: 'crm.view' },
  { to: '/admin/crm/analytics', label: 'Analytics', perm: 'analytics.view' },
  { to: '/admin/crm/lakehouse', label: 'Lakehouse', perm: 'crm.view' },
];

/** Horizontal tabs across the CRM pages (scrolls on phones). */
export function CrmTabs() {
  const { can } = useAdmin();
  return (
    <nav aria-label="CRM sections" className="-mx-4 mb-5 overflow-x-auto px-4 sm:mx-0 sm:px-0">
      <div className="flex w-max gap-1 rounded-full border border-border bg-surface p-1">
        {TABS.filter(t => allowed(t.perm, can)).map(t => (
          <NavLink
            key={t.to}
            to={t.to}
            end={t.to === '/admin/crm'}
            className={({ isActive }) => cn('whitespace-nowrap rounded-full px-3.5 py-1.5 text-sm font-medium', isActive ? 'bg-selection text-on-selection' : 'text-ink-muted hover:text-ink')}
          >
            {t.label}
          </NavLink>
        ))}
      </div>
    </nav>
  );
}

export function ErrorLine({ error }: { error: unknown }) {
  if (!error) return null;
  const msg = (error as { message?: string })?.message ?? 'Something went wrong.';
  return <Text variant="footnote" tone="danger" className="mt-2">{msg}</Text>;
}

const inputCls = 'h-9 min-w-0 rounded-gm-md border border-border bg-surface px-2 text-sm text-ink outline-none focus:border-accent';

/** Visual builder for segment rules ("all"/"any" of up to 20 conditions). */
export function RuleBuilder({ rules, onChange, meta }: { rules: Rules; onChange: (r: Rules) => void; meta: SegmentFields | undefined }) {
  const { data: admins } = useCrmAdmins();
  if (!meta) return <Text tone="subtle">Loading fields…</Text>;
  const fields = meta.fields;
  const set = (i: number, c: Condition) => onChange({ ...rules, conditions: rules.conditions.map((x, k) => (k === i ? c : x)) });
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <Text variant="callout" tone="muted">People matching</Text>
        <SegmentedControl
          size="sm"
          aria-label="Match"
          value={rules.match}
          onChange={m => onChange({ ...rules, match: m })}
          options={[{ value: 'all', label: 'all' }, { value: 'any', label: 'any' }]}
        />
        <Text variant="callout" tone="muted">of these conditions</Text>
      </div>
      {rules.conditions.length === 0 ? <Text variant="footnote" tone="subtle">No conditions: everyone.</Text> : null}
      {rules.conditions.map((c, i) => {
        const f = fields.find(x => x.key === c.field);
        return (
          <div key={i} className="flex flex-wrap items-center gap-2 rounded-gm-lg border border-border bg-surface-sunken p-2" data-testid="rule-row">
            <select aria-label="Field" className={inputCls} value={c.field} onChange={e => set(i, updateCondition(c, fields, { field: e.target.value }))}>
              {fields.map(x => <option key={x.key} value={x.key}>{x.label}</option>)}
            </select>
            <select aria-label="Operator" className={inputCls} value={c.op} onChange={e => set(i, updateCondition(c, fields, { op: e.target.value }))}>
              {(f?.ops ?? []).map(o => <option key={o} value={o}>{OP_LABEL[o] ?? o}</option>)}
            </select>
            <ValueInput c={c} f={f} meta={meta} admins={admins?.items ?? []} onChange={v => set(i, { ...c, value: v })} />
            <button
              type="button"
              aria-label={`Remove condition ${i + 1}`}
              onClick={() => onChange({ ...rules, conditions: rules.conditions.filter((_, k) => k !== i) })}
              className="ml-auto rounded-gm-md p-2 text-ink-subtle hover:bg-surface hover:text-danger"
            >
              <Trash2 size={16} />
            </button>
          </div>
        );
      })}
      {rules.conditions.length < 20 ? (
        <div>
          <Button size="sm" variant="outline" icon={Plus} label="Add condition" onClick={() => onChange({ ...rules, conditions: [...rules.conditions, newCondition(fields)] })} />
        </div>
      ) : null}
    </div>
  );
}

function MultiPick({ options, value, onChange, labels }: { options: string[]; value: string[]; onChange: (v: string[]) => void; labels?: Record<string, string> }) {
  return (
    <div className="flex flex-wrap gap-1">
      {options.map(o => {
        const on = value.includes(o);
        return (
          <button
            key={o}
            type="button"
            aria-pressed={on}
            onClick={() => onChange(on ? value.filter(x => x !== o) : [...value, o])}
            className={cn('h-8 rounded-full border px-2.5 text-xs font-medium', on ? 'border-selection bg-selection text-on-selection' : 'border-border bg-surface text-ink-muted')}
          >
            {labels?.[o] ?? o.replace(/_/g, ' ')}
          </button>
        );
      })}
      {!options.length ? <Text variant="caption" tone="subtle">Nothing to pick yet.</Text> : null}
    </div>
  );
}

function ValueInput({ c, f, meta, admins, onChange }: {
  c: Condition; f: FieldDef | undefined; meta: SegmentFields; admins: { id: string; name: string }[]; onChange: (v: unknown) => void;
}) {
  if (!f || c.op === 'empty' || c.op === 'not_empty') return null;
  const v = c.value;
  switch (f.type) {
    case 'number':
      if (c.op === 'between') {
        const [a, b] = Array.isArray(v) ? (v as number[]) : [0, 0];
        return (
          <span className="flex items-center gap-1">
            <input aria-label="From" type="number" className={cn(inputCls, 'w-24')} value={a} onChange={e => onChange([Number(e.target.value), b])} />
            <Text variant="caption" tone="subtle">and</Text>
            <input aria-label="To" type="number" className={cn(inputCls, 'w-24')} value={b} onChange={e => onChange([a, Number(e.target.value)])} />
          </span>
        );
      }
      return <input aria-label="Value" type="number" className={cn(inputCls, 'w-28')} value={String(v ?? '')} onChange={e => onChange(e.target.value === '' ? '' : Number(e.target.value))} />;
    case 'date':
      if (typeof v === 'number' || ['within_days', 'older_than_days', 'in_next_days'].includes(c.op)) {
        return (
          <span className="flex items-center gap-1">
            <input aria-label="Days" type="number" min={1} max={3650} className={cn(inputCls, 'w-20')} value={String(v ?? '')} onChange={e => onChange(e.target.value === '' ? '' : Number(e.target.value))} />
            <Text variant="caption" tone="subtle">days</Text>
          </span>
        );
      }
      return <input aria-label="Date" type="date" className={inputCls} value={String(v ?? '')} onChange={e => onChange(e.target.value)} />;
    case 'bool':
      return (
        <select aria-label="Value" className={inputCls} value={v ? 'yes' : 'no'} onChange={e => onChange(e.target.value === 'yes')}>
          <option value="yes">yes</option>
          <option value="no">no</option>
        </select>
      );
    case 'enum':
      return (
        <MultiPick
          options={f.options}
          value={Array.isArray(v) ? (v as string[]) : []}
          onChange={onChange}
          labels={f.key === 'lifecycle_stage' ? STAGE_LABEL : ROLE_LABEL}
        />
      );
    case 'roles':
      return (
        <select aria-label="Role" className={inputCls} value={String(v ?? '')} onChange={e => onChange(e.target.value)}>
          {f.options.map(o => <option key={o} value={o}>{o === 'user' ? 'Member' : ROLE_LABEL[o] ?? o}</option>)}
        </select>
      );
    case 'tags':
      return <MultiPick options={meta.tags} value={Array.isArray(v) ? (v as string[]) : []} onChange={onChange} />;
    case 'owner':
      return (
        <select aria-label="Admin" className={inputCls} value={String(v ?? '')} onChange={e => onChange(e.target.value)}>
          <option value="">Pick an admin…</option>
          {admins.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
        </select>
      );
    case 'event': {
      const e = (v ?? { kind: [], days: 30, min_count: 1 }) as { kind: string[]; days: number; min_count: number };
      return (
        <span className="flex flex-wrap items-center gap-1">
          <select
            aria-label="Event"
            className={cn(inputCls, 'max-w-56')}
            value={e.kind[0] ?? ''}
            onChange={ev => onChange({ ...e, kind: ev.target.value ? [ev.target.value] : [] })}
          >
            <option value="">Pick an event…</option>
            {meta.event_kinds.map(k => <option key={k.kind} value={k.kind}>{k.kind.replace(/_/g, ' ')} ({k.count})</option>)}
          </select>
          {c.op === 'did' ? (
            <>
              <Text variant="caption" tone="subtle">at least</Text>
              <input aria-label="Times" type="number" min={1} max={1000} className={cn(inputCls, 'w-16')} value={e.min_count} onChange={ev => onChange({ ...e, min_count: Number(ev.target.value) || 1 })} />
              <Text variant="caption" tone="subtle">×</Text>
            </>
          ) : null}
          <Text variant="caption" tone="subtle">in the last</Text>
          <input aria-label="Within days" type="number" min={1} max={3650} className={cn(inputCls, 'w-16')} value={e.days} onChange={ev => onChange({ ...e, days: Number(ev.target.value) || 1 })} />
          <Text variant="caption" tone="subtle">days</Text>
        </span>
      );
    }
    default:
      if (c.op === 'in') {
        return (
          <input
            aria-label="Values (comma separated)"
            className={cn(inputCls, 'w-56')}
            placeholder="Pune, Mumbai"
            value={Array.isArray(v) ? (v as string[]).join(', ') : ''}
            onChange={e => onChange(e.target.value.split(',').map(s => s.trim()).filter(Boolean))}
          />
        );
      }
      return <input aria-label="Value" className={cn(inputCls, 'w-48')} value={String(v ?? '')} onChange={e => onChange(e.target.value)} />;
  }
}
