import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Download, X } from 'lucide-react';
import { Badge, Button, Chip, Sheet, Text, useToast } from '../../../components/kit';
import { adminError } from '../../api';
import { JsonView } from '../../charts';
import { inr, when } from '../../format';
import { DataTable, Field, PageTitle, Pager, SearchBox, Select, Toolbar, type Column } from '../../ui';
import { useAdmin } from '../../useAdmin';
import { crm, downloadCsv, type CrmEvent } from '../../crm/api';
import { CrmTabs } from '../../crm/parts';
import { CATEGORY_LABEL, CATEGORY_TONE, csvName, propChips } from '../../crm/logic';

const PAGE = 50;

/** The silver layer: one row per thing anyone did, from every source. */
export default function Events() {
  const { can } = useAdmin();
  const nav = useNavigate();
  const toast = useToast();
  const [category, setCategory] = useState('');
  const [kind, setKind] = useState('');
  const [source, setSource] = useState('');
  const [q, setQ] = useState('');
  const [days, setDays] = useState('7');
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState<CrmEvent | null>(null);
  const [exporting, setExporting] = useState(false);
  const params = useMemo(
    () => ({ category: category || undefined, kind: kind || undefined, source: source || undefined, q: q.trim() || undefined, days: Number(days) }),
    [category, kind, source, q, days],
  );
  const query = useQuery({ queryKey: ['admin', 'crm', 'events', params, page], queryFn: () => crm.events({ ...params, page, page_size: PAGE }), placeholderData: keepPreviousData });
  const kinds = useQuery({ queryKey: ['admin', 'crm', 'event-kinds'], queryFn: () => crm.eventKinds(), staleTime: 300_000 });
  const pipeline = useQuery({ queryKey: ['admin', 'crm', 'pipeline'], queryFn: () => crm.pipeline(), staleTime: 60_000 });
  const reset = (fn: () => void) => {
    fn();
    setPage(1);
  };
  const d = query.data;

  const columns: Column<CrmEvent>[] = [
    { key: 'at', label: 'When', render: r => <span className="whitespace-nowrap">{when(r.at)}</span> },
    { key: 'who', label: 'Who', render: r => r.person ?? <Text as="span" variant="caption" tone="subtle">—</Text> },
    { key: 'cat', label: 'Category', render: r => <Badge label={CATEGORY_LABEL[r.category] ?? r.category} tone={CATEGORY_TONE[r.category] ?? 'neutral'} /> },
    {
      key: 'what',
      label: 'What',
      render: r => (
        <div className="min-w-0 text-left">
          <div className="break-words">{r.title}</div>
          <Text variant="caption" tone="subtle" className="font-mono">{r.kind}</Text>
        </div>
      ),
    },
    { key: 'amount', label: 'Amount', className: 'text-right', render: r => (r.amount ? <span className="tabular-nums">{inr(r.amount)}</span> : '—') },
    { key: 'source', label: 'Source', render: r => <span className="font-mono text-xs">{r.source}</span> },
  ];

  const doExport = async () => {
    setExporting(true);
    try {
      await downloadCsv('/events/export', params, csvName('events'));
    } catch (e) {
      toast({ tone: 'danger', title: 'Export failed', message: adminError(e).message });
    } finally {
      setExporting(false);
    }
  };

  return (
    <div>
      <PageTitle
        title="CRM"
        subtitle="Every action across the platform, unified into one event stream"
        actions={can('crm.export') ? <Button size="sm" variant="outline" icon={Download} label="Export CSV" loading={exporting} onClick={() => void doExport()} /> : null}
      />
      <CrmTabs />

      <div className="mb-3 -mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
        <div className="flex w-max gap-2">
          <Chip label="All" selected={!category} onClick={() => reset(() => setCategory(''))} />
          {(d?.categories ?? []).map(c => (
            <Chip key={c} label={`${CATEGORY_LABEL[c] ?? c}${d?.by_category[c] !== undefined && !category ? ` · ${d.by_category[c]}` : ''}`} selected={category === c} onClick={() => reset(() => setCategory(c))} />
          ))}
        </div>
      </div>

      <Toolbar>
        <SearchBox value={q} onChange={v => reset(() => setQ(v))} placeholder="Search event titles" />
        <Select
          label="Event"
          value={kind}
          onChange={v => reset(() => setKind(v))}
          options={[{ value: '', label: 'Any event' }, ...(kinds.data?.items ?? []).filter(k => !category || k.category === category).map(k => ({ value: k.kind, label: `${k.kind.replace(/_/g, ' ')} (${k.count})` }))]}
        />
        <Select label="Source" value={source} onChange={v => reset(() => setSource(v))} options={[{ value: '', label: 'Any source' }, ...(pipeline.data?.silver ?? []).map(s => ({ value: s.source, label: s.label }))]} />
        <Select label="Window" value={days} onChange={v => reset(() => setDays(v))} options={[['1', 'Today'], ['7', 'Last 7 days'], ['30', 'Last 30 days'], ['90', 'Last 90 days'], ['365', 'Last year']].map(([value, label]) => ({ value, label }))} />
        {category || kind || source || q || days !== '7' ? (
          <Button size="sm" variant="ghost" icon={X} label="Clear" onClick={() => reset(() => { setCategory(''); setKind(''); setSource(''); setQ(''); setDays('7'); })} />
        ) : null}
      </Toolbar>

      {query.isError ? <Text tone="danger">{adminError(query.error).message}</Text> : (
        <DataTable rows={d?.items ?? []} columns={columns} rowKey={r => String(r.id)} onRowClick={setOpen} empty={query.isLoading ? 'Loading events…' : 'No events in this window.'} />
      )}
      <Pager page={page} pageSize={PAGE} total={d?.total ?? 0} onPage={setPage} />

      <Sheet
        open={!!open}
        onClose={() => setOpen(null)}
        title={open?.title}
        eyebrow={open ? CATEGORY_LABEL[open.category] ?? open.category : ''}
        footer={open?.user_id ? <Button fullWidth label="Open customer" onClick={() => nav(`/admin/crm/c/${open.user_id}`)} /> : null}
      >
        {open ? (
          <div>
            <Field label="When">{when(open.at)}</Field>
            <Field label="Who">{open.person ?? '—'}</Field>
            <Field label="Event"><span className="font-mono">{open.kind}</span></Field>
            <Field label="Source"><span className="font-mono">{open.source} / {open.source_id}</span></Field>
            {open.amount ? <Field label="Amount">{inr(open.amount)}</Field> : null}
            {open.status ? <Field label="Status">{open.status}</Field> : null}
            {propChips(open.props).length ? <div className="my-3 flex flex-wrap gap-1">{propChips(open.props).map(p => <Badge key={p} label={p} />)}</div> : null}
            <Text variant="labelSm" tone="subtle" className="mb-1 mt-3">Properties</Text>
            <JsonView value={open.props} />
          </div>
        ) : null}
      </Sheet>
    </div>
  );
}
