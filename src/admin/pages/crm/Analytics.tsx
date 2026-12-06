import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery } from '@tanstack/react-query';
import { BarChart, Chip, SegmentedControl, Text } from '../../../components/kit';
import { adminError } from '../../api';
import { LineChart } from '../../charts';
import { inr } from '../../format';
import { PageTitle, Select } from '../../ui';
import { crm, type FunnelStep } from '../../crm/api';
import { CrmTabs, HealthBadge, KpiCard, Panel, StageBadge } from '../../crm/parts';
import { MONEY_METRICS, ROLE_LABEL, cohortCellElapsed, heat, shortDay } from '../../crm/logic';

const KPI_ORDER = ['dau', 'signups', 'revenue', 'paying_users', 'checkins', 'workouts', 'posts', 'migo_questions'];

export default function Analytics() {
  const overview = useQuery({ queryKey: ['admin', 'crm', 'overview'], queryFn: () => crm.overview() });
  const o = overview.data;
  return (
    <div>
      <PageTitle title="CRM" subtitle={<>Gold-layer metrics, rebuilt from the unified event table · profiles {o?.profiles_refreshed_at ? `refreshed ${new Date(o.profiles_refreshed_at).toLocaleString('en-IN')}` : 'not built yet'}</>} />
      <CrmTabs />
      {overview.isError ? <Text tone="danger">{adminError(overview.error).message}</Text> : null}

      <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-6">
        <KpiCard label="Customers" value={(o?.customers ?? 0).toLocaleString('en-IN')} hint={`${o?.new_30d ?? 0} new · 30d`} />
        <KpiCard label="DAU / MAU" value={`${o?.dau ?? 0} / ${o?.mau ?? 0}`} hint={o?.stickiness_pct != null ? `${o.stickiness_pct}% stickiness` : 'stickiness —'} />
        <KpiCard label="WAU" value={o?.wau ?? 0} />
        <KpiCard label="Paying · 30d" value={o?.paying_30d ?? 0} hint={`ARPPU ${inr(o?.arppu_30d)}`} />
        <KpiCard label="Total LTV" value={inr(o?.total_ltv)} hint={`${o?.paying ?? 0} ever paid`} />
        <KpiCard label="Avg health" value={o?.avg_health ?? 0} hint={`${o?.members_with_active_membership ?? 0} with a membership`} />
      </div>

      {o ? (
        <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-4">
          {KPI_ORDER.filter(k => o.kpis[k]).map(k => {
            const v = o.kpis[k];
            return <KpiCard key={k} label={`${v.label} · 7d`} value={MONEY_METRICS.has(k) ? inr(v.value) : v.value.toLocaleString('en-IN')} pct={v.change_pct} previous={v.previous} hint={`prev 7d: ${MONEY_METRICS.has(k) ? inr(v.previous) : v.previous}`} />;
          })}
        </div>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-2">
        <Trends />
        <Panel title="Lifecycle stages">
          <BarChart bars={(o?.stages ?? []).map(s => ({ label: s.label, value: s.count }))} ariaLabel="People by lifecycle stage" showValues />
          <div className="mt-3 flex flex-wrap gap-2">
            {Object.entries(o?.roles ?? {}).map(([r, n]) => <Text key={r} variant="caption" tone="subtle">{ROLE_LABEL[r] ?? r}: {n}</Text>)}
          </div>
        </Panel>
        <Cohorts />
        <Funnels />
      </div>
      <Ltv />
    </div>
  );
}

function Trends() {
  const [metric, setMetric] = useState('dau');
  const [days, setDays] = useState('30');
  const [split, setSplit] = useState(false);
  const q = useQuery({ queryKey: ['admin', 'crm', 'series', metric, days, split], queryFn: () => crm.series([metric], Number(days), split) });
  const d = q.data;
  const money = MONEY_METRICS.has(metric);
  const fmt = (v: number) => (money ? inr(v) : Math.round(v).toLocaleString('en-IN'));
  const series = d?.series ?? [];
  const total = series.reduce((a, s) => a + s.values.reduce((x, y) => x + y, 0), 0);
  return (
    <Panel
      title="Trends"
      actions={
        <>
          <Select label="Metric" value={metric} onChange={setMetric} options={(d?.available ?? [{ key: 'dau', label: 'Daily active people' }]).map(a => ({ value: a.key, label: a.label }))} />
          <Select label="Days" value={days} onChange={setDays} options={[['14', '14d'], ['30', '30d'], ['90', '90d'], ['180', '180d'], ['365', '1y']].map(([value, label]) => ({ value, label }))} />
        </>
      }
    >
      {q.isError ? <Text tone="danger">{adminError(q.error).message}</Text> : null}
      {series.length && !split ? (
        <>
          <LineChart label={series[0].label} points={(d?.days ?? []).map((day, i) => ({ x: shortDay(day), y: series[0].values[i] }))} format={fmt} />
          {!['dau', 'wau', 'mau', 'customers'].includes(metric) ? <Text variant="caption" tone="subtle" className="mt-1">Total in window: {fmt(total)}</Text> : null}
        </>
      ) : null}
      {split ? (
        <div className="flex flex-col gap-1">
          {series.map(s => {
            const sum = s.values.reduce((a, b) => a + b, 0);
            const max = Math.max(1, ...series.map(x => x.values.reduce((a, b) => a + b, 0)));
            return (
              <div key={s.dimension} className="flex items-center gap-2 text-sm">
                <span className="w-36 shrink-0 truncate text-ink-muted">{s.dimension || '—'}</span>
                <span className="h-2 flex-1 overflow-hidden rounded-full bg-surface-sunken"><span className="block h-full bg-accent" style={{ width: `${(sum / max) * 100}%` }} /></span>
                <span className="w-24 shrink-0 text-right tabular-nums">{metric === 'customers' ? Math.round(s.values[s.values.length - 1] ?? 0) : fmt(sum)}</span>
              </div>
            );
          })}
          {!series.length ? <Text tone="subtle">No breakdown for this metric.</Text> : null}
        </div>
      ) : null}
      <div className="mt-3">
        <Chip label="Break down" selected={split} onClick={() => setSplit(!split)} />
      </div>
    </Panel>
  );
}

function Cohorts() {
  const [period, setPeriod] = useState<'week' | 'month'>('week');
  const [role, setRole] = useState('');
  const q = useQuery({ queryKey: ['admin', 'crm', 'cohorts', period, role], queryFn: () => crm.cohorts(period, period === 'week' ? 8 : 6, role || undefined) });
  const d = q.data;
  const n = d?.periods ?? 0;
  return (
    <Panel
      title="Retention cohorts"
      actions={
        <>
          <SegmentedControl size="sm" aria-label="Cohort period" value={period} onChange={setPeriod} options={[{ value: 'week', label: 'Weekly' }, { value: 'month', label: 'Monthly' }]} />
          <Select label="Role" value={role} onChange={setRole} options={[{ value: '', label: 'Everyone' }, ...Object.entries(ROLE_LABEL).map(([value, label]) => ({ value, label }))]} />
        </>
      }
    >
      {q.isError ? <Text tone="danger">{adminError(q.error).message}</Text> : null}
      <div className="overflow-x-auto">
        <table className="w-full text-xs tabular-nums" data-testid="cohort-table">
          <thead>
            <tr className="text-ink-subtle">
              <th className="px-1 py-1 text-left font-semibold">Cohort</th>
              <th className="px-1 py-1 text-right font-semibold">People</th>
              {Array.from({ length: n }, (_, i) => <th key={i} className="px-1 py-1 text-center font-semibold">{period === 'week' ? 'W' : 'M'}{i}</th>)}
            </tr>
          </thead>
          <tbody>
            {(d?.cohorts ?? []).map(c => (
              <tr key={c.cohort}>
                <td className="whitespace-nowrap px-1 py-0.5">{shortDay(c.cohort)}</td>
                <td className="px-1 py-0.5 text-right">{c.size}</td>
                {c.retention.map((pct, i) =>
                  cohortCellElapsed(c.cohort, i, period) ? (
                    <td key={i} className="px-0.5 py-0.5">
                      <div className="rounded px-1 py-1 text-center text-ink" style={{ background: heat(pct) }} title={`${c.active[i]} of ${c.size}`}>{Math.round(pct)}%</div>
                    </td>
                  ) : <td key={i} />,
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {d && !d.cohorts.length ? <Text tone="subtle">No sign-ups in this window.</Text> : null}
      <Text variant="caption" tone="subtle" className="mt-2">Share of each sign-up cohort who did anything themselves in each later {period}.</Text>
    </Panel>
  );
}

function Funnels() {
  const presets = useQuery({ queryKey: ['admin', 'crm', 'funnels'], queryFn: () => crm.funnels(), staleTime: Infinity });
  const [key, setKey] = useState('member_journey');
  const [days, setDays] = useState('90');
  const [within, setWithin] = useState('30');
  const run = useMutation({ mutationFn: (steps: FunnelStep[]) => crm.funnel(steps, Number(days), Number(within)) });
  const preset = presets.data?.items.find(p => p.key === key);
  const { mutate } = run;
  useEffect(() => {
    if (preset) mutate(preset.steps);
  }, [preset, days, within, mutate]);
  const r = run.data;
  return (
    <Panel
      title="Funnels"
      actions={
        <>
          <Select label="Funnel" value={key} onChange={setKey} options={(presets.data?.items ?? []).map(p => ({ value: p.key, label: p.label }))} />
          <Select label="Window" value={days} onChange={setDays} options={[['30', '30d'], ['90', '90d'], ['365', '1y']].map(([value, label]) => ({ value, label }))} />
          <Select label="Convert within" value={within} onChange={setWithin} options={[['7', 'within 7d'], ['30', 'within 30d'], ['90', 'within 90d']].map(([value, label]) => ({ value, label }))} />
        </>
      }
    >
      {run.isError ? <Text tone="danger">{adminError(run.error).message}</Text> : null}
      <div className="flex flex-col gap-2" data-testid="funnel">
        {(r?.steps ?? []).map((s, i) => (
          <div key={s.label}>
            <div className="flex items-baseline justify-between gap-2 text-sm">
              <span className="font-semibold">{i + 1}. {s.label}</span>
              <span className="tabular-nums">
                {s.users.toLocaleString('en-IN')} <Text as="span" variant="caption" tone="subtle">{i ? `· ${s.from_previous}% of previous` : ''}</Text>
              </span>
            </div>
            <div className="mt-1 h-3 overflow-hidden rounded-full bg-surface-sunken">
              <div className="h-full rounded-full bg-accent" style={{ width: `${Math.max(1, s.from_start)}%` }} />
            </div>
          </div>
        ))}
        {run.isPending ? <Text tone="subtle">Calculating…</Text> : null}
      </div>
      <Text variant="caption" tone="subtle" className="mt-2">People who started in the window and reached each step in order.</Text>
    </Panel>
  );
}

function Ltv() {
  const q = useQuery({ queryKey: ['admin', 'crm', 'ltv'], queryFn: () => crm.ltv() });
  const d = q.data;
  if (q.isError) return <Text tone="danger" className="mt-4">{adminError(q.error).message}</Text>;
  return (
    <div className="mt-4 grid gap-4 lg:grid-cols-3">
      <Panel title="Lifetime value distribution">
        <BarChart bars={(d?.buckets ?? []).map(b => ({ label: b.bucket, value: b.count }))} ariaLabel="People by lifetime value" showValues />
      </Panel>
      <Panel title="LTV by role and stage">
        {(d?.by_role ?? []).map(r => (
          <div key={r.role} className="flex justify-between gap-2 border-b border-border py-1.5 text-sm last:border-0">
            <span>{ROLE_LABEL[r.role] ?? r.role} <Text as="span" variant="caption" tone="subtle">· {r.people}</Text></span>
            <span className="tabular-nums">{inr(r.ltv)} <Text as="span" variant="caption" tone="subtle">avg {inr(r.avg_paying)}</Text></span>
          </div>
        ))}
        <div className="mt-3" />
        {(d?.by_stage ?? []).map(s => (
          <div key={s.stage} className="flex items-center justify-between gap-2 py-1 text-sm">
            <StageBadge stage={s.stage} />
            <span className="tabular-nums">{inr(s.ltv)} <Text as="span" variant="caption" tone="subtle">· {s.people}</Text></span>
          </div>
        ))}
        {d?.by_city.length ? (
          <>
            <Text variant="labelSm" tone="subtle" className="mb-1 mt-3">Top cities</Text>
            {d.by_city.slice(0, 6).map(c => (
              <div key={c.city} className="flex justify-between text-sm"><span>{c.city}</span><span className="tabular-nums">{inr(c.ltv)}</span></div>
            ))}
          </>
        ) : null}
      </Panel>
      <Panel title="Top customers">
        {(d?.top ?? []).map((c, i) => (
          <Link key={c.user_id} to={`/admin/crm/c/${c.user_id}`} className="flex items-center justify-between gap-2 border-b border-border py-1.5 text-sm last:border-0 hover:bg-surface-sunken">
            <span className="min-w-0 truncate">{i + 1}. {c.name || c.username || 'Unnamed'}</span>
            <span className="flex shrink-0 items-center gap-1.5"><HealthBadge score={c.health_score} /><span className="tabular-nums">{inr(c.ltv)}</span></span>
          </Link>
        ))}
        {d && !d.top.length ? <Text tone="subtle">No paying customers yet.</Text> : null}
      </Panel>
    </div>
  );
}
