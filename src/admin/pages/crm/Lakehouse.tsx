import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowRight, Database, Lock, Play, RefreshCw, ShieldAlert } from 'lucide-react';
import { Badge, Button, Card, Checkbox, Chip, Sheet, Text, confirmDialog, useToast, type Tone } from '../../../components/kit';
import { adminError } from '../../api';
import { PageTitle, SearchBox } from '../../ui';
import { useAdmin } from '../../useAdmin';
import { crm, type CatalogTable, type PipelineSource } from '../../crm/api';
import { CrmTabs, KpiCard, Panel } from '../../crm/parts';
import { bytes, freshness, relative } from '../../crm/logic';

const LAYER: Record<string, { label: string; tone: Tone; blurb: string }> = {
  bronze: { label: 'Bronze', tone: 'warning', blurb: 'The app’s own tables — raw, as written by the product' },
  silver: { label: 'Silver', tone: 'neutral', blurb: 'crm_events — one cleaned row per action, from every source' },
  gold: { label: 'Gold', tone: 'success', blurb: 'Customer profiles and daily metrics, ready for analysis' },
  crm: { label: 'CRM', tone: 'info', blurb: 'What the team writes: notes, tags, tasks, segments, campaigns' },
};
const CLASS_TONE: Record<string, Tone> = { pii: 'warning', secret: 'danger', financial: 'info', health: 'accent' };

export default function Lakehouse() {
  const { can } = useAdmin();
  const qc = useQueryClient();
  const toast = useToast();
  const pipeline = useQuery({ queryKey: ['admin', 'crm', 'pipeline'], queryFn: () => crm.pipeline(), refetchInterval: 30_000 });
  const [full, setFull] = useState(false);
  const run = useMutation({
    mutationFn: async () => {
      if (full && !(await confirmDialog({ title: 'Rebuild everything?', message: 'Re-reads every source from the start and rebuilds 120 days of metrics. It can take a few minutes.', confirmLabel: 'Rebuild', tone: 'warning' }))) return null;
      return crm.run(full ? { full: true, metric_days: 120 } : {});
    },
    onSuccess: r => {
      if (!r) return;
      const rows = r.sources.reduce((a, s) => a + s.rows, 0);
      toast({ tone: r.failed.length ? 'warning' : 'success', title: r.failed.length ? `Done with ${r.failed.length} failed source(s)` : 'Pipeline finished', message: `${rows} events · ${r.profiles} profiles · ${r.metric_rows} metric rows` });
      void qc.invalidateQueries({ queryKey: ['admin', 'crm'] });
    },
    onError: e => toast({ tone: 'danger', title: 'Pipeline did not run', message: adminError(e).message }),
  });
  const p = pipeline.data;
  const manage = can('lakehouse.manage');

  return (
    <div>
      <PageTitle
        title="CRM"
        subtitle="A medallion lakehouse inside Postgres: bronze app tables → silver unified events → gold profiles and metrics. Runs hourly; full metrics nightly at 03:00 IST."
        actions={manage ? (
          <div className="flex flex-wrap items-center gap-3">
            <Checkbox checked={full} onChange={setFull} label="Full rebuild" />
            <Button size="sm" icon={Play} label="Run now" loading={run.isPending} onClick={() => run.mutate()} />
          </div>
        ) : null}
      />
      <CrmTabs />

      <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-4">
        <KpiCard label="Pipeline" value={p ? (p.healthy ? 'Healthy' : 'Needs attention') : '—'} hint={p ? `${p.silver.filter(s => s.error).length} source errors` : ''} />
        <KpiCard label="Silver events" value={(p?.events_total ?? 0).toLocaleString('en-IN')} />
        <KpiCard label="Sources" value={p?.silver.length ?? 0} hint="feeding crm_events" />
        <KpiCard label="Last run" value={relative(p?.silver.map(s => s.last_run_at).filter(Boolean).sort().pop())} />
      </div>

      <Flow />
      {pipeline.isError ? <Text tone="danger">{adminError(pipeline.error).message}</Text> : null}

      <div className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <Panel title="Silver · event sources">
          <div className="flex flex-col">
            {(p?.silver ?? []).map(s => <SourceRow key={s.source} s={s} />)}
          </div>
        </Panel>
        <Panel title="Gold · built tables">
          {(p?.gold ?? []).map(s => <SourceRow key={s.source} s={s} />)}
        </Panel>
      </div>

      {manage ? <CatalogView /> : (
        <Card variant="sunken" padding="md" className="mt-4">
          <Text tone="muted"><Lock size={14} className="mr-1 inline" />The full data catalog needs the “Lakehouse” permission.</Text>
        </Card>
      )}
    </div>
  );
}

function Flow() {
  return (
    <div className="mb-4 grid gap-2 md:grid-cols-[1fr_auto_1fr_auto_1fr]">
      {(['bronze', 'silver', 'gold'] as const).map((l, i) => (
        <div key={l} className="contents">
          {i ? <ArrowRight className="mx-auto hidden self-center text-ink-subtle md:block" aria-hidden /> : null}
          <Card padding="sm" className="min-w-0">
            <Badge label={LAYER[l].label} tone={LAYER[l].tone} />
            <Text variant="footnote" tone="muted" className="mt-1">{LAYER[l].blurb}</Text>
          </Card>
        </div>
      ))}
    </div>
  );
}

function SourceRow({ s }: { s: PipelineSource }) {
  const f = freshness(s.last_run_at);
  return (
    <div className="border-b border-border py-2 last:border-0" data-testid="pipeline-source">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <Text variant="bodyStrong" className="truncate">{s.label}</Text>
          <Text variant="caption" tone="subtle" className="font-mono">{s.table}</Text>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2 text-right">
          <span className="tabular-nums text-sm">{s.total_rows.toLocaleString('en-IN')}</span>
          <Text as="span" variant="caption" tone="subtle">+{s.last_rows} · {s.duration_ms}ms</Text>
          {s.error ? <Badge label="error" tone="danger" /> : <Badge label={f.label} tone={f.tone} />}
        </div>
      </div>
      {s.error ? <Text variant="caption" tone="danger" className="mt-1 break-words">{s.error}</Text> : null}
      {s.kinds.length ? (
        <div className="mt-1 flex flex-wrap gap-1">
          {s.kinds.slice(0, 8).map(k => <span key={k.kind} className="rounded bg-surface-sunken px-1.5 py-0.5 font-mono text-[11px] text-ink-muted">{k.kind} {k.count}</span>)}
        </div>
      ) : null}
    </div>
  );
}

function CatalogView() {
  const [refresh, setRefresh] = useState(0);
  const q = useQuery({ queryKey: ['admin', 'crm', 'catalog', refresh], queryFn: () => crm.catalog(refresh > 0) });
  const [layer, setLayer] = useState('');
  const [search, setSearch] = useState('');
  const [piiOnly, setPiiOnly] = useState(false);
  const [open, setOpen] = useState<CatalogTable | null>(null);
  const d = q.data;
  const tables = useMemo(
    () =>
      (d?.tables ?? []).filter(
        t => (!layer || t.layer === layer) && (!piiOnly || t.pii.length > 0) && (!search || t.table.includes(search.toLowerCase()) || t.group.toLowerCase().includes(search.toLowerCase())),
      ),
    [d, layer, piiOnly, search],
  );
  return (
    <Panel
      className="mt-4"
      title={<span className="inline-flex items-center gap-2"><Database size={18} /> Data catalog</span>}
      actions={<Button size="sm" variant="outline" icon={RefreshCw} label="Refresh" loading={q.isFetching} onClick={() => setRefresh(r => r + 1)} />}
    >
      {q.isError ? <Text tone="danger">{adminError(q.error).message}</Text> : null}
      {d ? (
        <Text variant="caption" tone="subtle" className="mb-3">
          {d.totals.tables} tables · {d.totals.rows.toLocaleString('en-IN')} rows · {bytes(d.totals.bytes)} · {d.totals.with_pii} hold personal data · scanned {relative(d.generated_at)}
        </Text>
      ) : null}
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <SearchBox value={search} onChange={setSearch} placeholder="Find a table" />
        <Chip label="All layers" selected={!layer} onClick={() => setLayer('')} />
        {Object.entries(LAYER).map(([k, v]) => <Chip key={k} label={`${v.label} · ${d?.totals.by_layer[k] ?? 0}`} selected={layer === k} onClick={() => setLayer(k)} />)}
        <Chip icon={<ShieldAlert size={14} />} label="Personal data" selected={piiOnly} onClick={() => setPiiOnly(!piiOnly)} />
      </div>
      <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
        {tables.map(t => {
          const f = freshness(t.freshness);
          return (
            <button key={t.table} type="button" onClick={() => setOpen(t)} className="min-w-0 rounded-gm-lg border border-border bg-surface p-3 text-left hover:border-accent" data-testid="catalog-table">
              <div className="flex items-center justify-between gap-2">
                <span className="truncate font-mono text-sm font-semibold">{t.table}</span>
                <Badge label={LAYER[t.layer]?.label ?? t.layer} tone={LAYER[t.layer]?.tone ?? 'neutral'} />
              </div>
              <Text variant="caption" tone="subtle" className="mt-1">{t.group} · {t.rows.toLocaleString('en-IN')} rows · {bytes(t.bytes)}</Text>
              <div className="mt-1 flex flex-wrap gap-1">
                {t.freshness_column ? <Badge label={f.label} tone={f.tone} /> : null}
                {t.pii.length ? <Badge label={`PII · ${t.pii.length}`} tone="warning" /> : null}
                {t.sensitive.length ? <Badge label={`sensitive · ${t.sensitive.length}`} tone="danger" /> : null}
                {t.feeds.length ? <Badge label={`feeds ${t.feeds.length}`} tone="info" /> : null}
              </div>
            </button>
          );
        })}
      </div>
      <Sheet open={!!open} onClose={() => setOpen(null)} size="lg" title={open?.table} eyebrow={open ? `${LAYER[open.layer]?.label} · ${open.group}` : ''}>
        {open ? (
          <div>
            <Text variant="footnote" tone="muted" className="mb-3">
              {open.rows.toLocaleString('en-IN')} rows · {bytes(open.bytes)}{open.freshness ? ` · newest ${relative(open.freshness)} (${open.freshness_column})` : ''}
              {open.feeds.length ? ` · feeds silver sources: ${open.feeds.join(', ')}` : ''}
            </Text>
            <table className="w-full text-sm">
              <thead className="text-left text-[11px] uppercase tracking-wider text-ink-subtle">
                <tr><th className="py-1">Column</th><th className="py-1">Type</th><th className="py-1">Class</th></tr>
              </thead>
              <tbody>
                {open.columns.map(c => (
                  <tr key={c.name} className="border-t border-border">
                    <td className="py-1.5 font-mono text-xs">
                      {c.name}{c.pk ? ' 🔑' : ''}{c.fk ? <Text as="span" variant="caption" tone="subtle"> → {c.fk}</Text> : null}
                    </td>
                    <td className="py-1.5 text-xs text-ink-muted">{c.type}{c.nullable ? '' : ' · not null'}</td>
                    <td className="py-1.5">{c.class ? <Badge label={c.class} tone={CLASS_TONE[c.class] ?? 'neutral'} /> : null}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
      </Sheet>
    </Panel>
  );
}
