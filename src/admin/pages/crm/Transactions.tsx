import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { AlertTriangle, Download, X } from 'lucide-react';
import { Badge, Button, Chip, Text, TextField, useToast } from '../../../components/kit';
import { adminError } from '../../api';
import { inr, when } from '../../format';
import { DataTable, PageTitle, Pager, SearchBox, Select, StatusPill, Toolbar, type Column } from '../../ui';
import { useAdmin } from '../../useAdmin';
import { crm, downloadCsv, type LedgerItem } from '../../crm/api';
import { CrmTabs, KpiCard } from '../../crm/parts';
import { csvName, toggle } from '../../crm/logic';

const PAGE = 50;

export default function Transactions() {
  const { can } = useAdmin();
  const nav = useNavigate();
  const toast = useToast();
  const [kinds, setKinds] = useState<string[]>([]);
  const [status, setStatus] = useState('');
  const [method, setMethod] = useState('');
  const [q, setQ] = useState('');
  const [days, setDays] = useState('90');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [flagged, setFlagged] = useState(false);
  const [page, setPage] = useState(1);
  const [exporting, setExporting] = useState(false);

  const params = useMemo(
    () => ({
      kind: kinds.length ? kinds.join(',') : undefined,
      status: status || undefined,
      method: method || undefined,
      q: q.trim() || undefined,
      days: from || to ? undefined : Number(days),
      date_from: from || undefined,
      date_to: to || undefined,
      flagged: flagged || undefined,
    }),
    [kinds, status, method, q, days, from, to, flagged],
  );
  const query = useQuery({
    queryKey: ['admin', 'crm', 'transactions', params, page],
    queryFn: () => crm.transactions({ ...params, page, page_size: PAGE }),
    placeholderData: keepPreviousData,
  });
  const d = query.data;
  const reset = (fn: () => void) => {
    fn();
    setPage(1);
  };

  const columns: Column<LedgerItem>[] = [
    { key: 'at', label: 'When', render: r => <span className="whitespace-nowrap">{when(r.at)}</span> },
    { key: 'kind', label: 'Type', render: r => <Badge label={r.kind_label} tone={r.direction === 'out' ? 'warning' : 'info'} /> },
    {
      key: 'who',
      label: 'Who',
      render: r => (
        <div className="min-w-0 text-left">
          <div className="truncate font-semibold">{r.person ?? '—'}</div>
          <Text variant="caption" tone="subtle" className="truncate">{[r.gym, r.phone].filter(Boolean).join(' · ')}</Text>
        </div>
      ),
    },
    {
      key: 'amount',
      label: 'Amount',
      className: 'text-right',
      render: r => (
        <span className="whitespace-nowrap tabular-nums">
          <span className={r.direction === 'out' ? 'text-danger' : 'font-semibold'}>{r.direction === 'out' ? '−' : ''}{inr(r.amount)}</span>
          {r.total != null && r.total !== r.amount ? <Text as="span" variant="caption" tone="subtle"><br />of {inr(r.total)}</Text> : null}
        </span>
      ),
    },
    { key: 'status', label: 'Status', render: r => <StatusPill status={r.status} /> },
    { key: 'method', label: 'Method', render: r => <span className="text-xs">{[r.method, r.reference].filter(Boolean).join(' · ') || '—'}</span> },
    {
      key: 'flags',
      label: 'Checks',
      render: r =>
        r.flags.length ? (
          <div className="flex flex-wrap justify-end gap-1 md:justify-start">{r.flag_labels.map(f => <Badge key={f} label={f} tone="danger" />)}</div>
        ) : (
          <Text as="span" variant="caption" tone="success">OK</Text>
        ),
    },
  ];

  const doExport = async () => {
    setExporting(true);
    try {
      await downloadCsv('/transactions/export', params, csvName('transactions'));
    } catch (e) {
      toast({ tone: 'danger', title: 'Export failed', message: adminError(e).message });
    } finally {
      setExporting(false);
    }
  };

  const filtered = kinds.length || status || method || q || from || to || flagged || days !== '90';

  return (
    <div>
      <PageTitle
        title="CRM"
        subtitle="One ledger: memberships, PT bookings, invoices, online orders, refunds and payouts — with reconciliation checks"
        actions={can('crm.export') ? <Button size="sm" variant="outline" icon={Download} label="Export CSV" loading={exporting} onClick={() => void doExport()} /> : null}
      />
      <CrmTabs />

      <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-4">
        <KpiCard label="Collected" value={inr(d?.totals.collected)} hint={d?.window ? `${when(d.window.from, false)} → ${when(d.window.to, false)}` : ''} />
        <KpiCard label="Paid out" value={inr(d?.totals.paid_out)} hint="refunds + payouts" />
        <KpiCard label="Net" value={inr(d?.totals.net)} />
        <KpiCard label="Matching rows" value={(d?.total ?? 0).toLocaleString('en-IN')} hint={flagged ? 'flagged only' : 'all'} />
      </div>

      <div className="mb-3 -mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
        <div className="flex w-max gap-2">
          <Chip label="Everything" selected={!kinds.length} onClick={() => reset(() => setKinds([]))} />
          {(d?.kinds ?? []).map(k => <Chip key={k.key} label={k.label} selected={kinds.includes(k.key)} onClick={() => reset(() => setKinds(toggle(kinds, k.key)))} />)}
          <Chip icon={<AlertTriangle size={14} />} label="Needs attention" selected={flagged} onClick={() => reset(() => setFlagged(!flagged))} />
        </div>
      </div>

      <Toolbar>
        <SearchBox value={q} onChange={v => reset(() => setQ(v))} placeholder="Name, phone, gym, order or reference" />
        <Select
          label="Status"
          value={status}
          onChange={v => reset(() => setStatus(v))}
          options={[['', 'Any status'], ['paid', 'Paid'], ['pending', 'Pending'], ['unpaid', 'Unpaid'], ['partial', 'Partly paid'], ['failed', 'Failed'], ['refunded', 'Refunded'], ['cancelled', 'Cancelled'], ['success', 'Succeeded'], ['processing', 'Processing']].map(([value, label]) => ({ value, label }))}
        />
        <Select
          label="Method"
          value={method}
          onChange={v => reset(() => setMethod(v))}
          options={[['', 'Any method'], ['cash', 'Cash'], ['upi', 'UPI'], ['card', 'Card'], ['online', 'Online'], ['bank_transfer', 'Bank transfer']].map(([value, label]) => ({ value, label }))}
        />
        <Select
          label="Window"
          value={days}
          onChange={v => reset(() => { setDays(v); setFrom(''); setTo(''); })}
          options={[['7', 'Last 7 days'], ['30', 'Last 30 days'], ['90', 'Last 90 days'], ['365', 'Last year'], ['3650', 'All time']].map(([value, label]) => ({ value, label }))}
        />
        <div className="flex items-end gap-2">
          <TextField type="date" aria-label="From" value={from} onChange={e => reset(() => setFrom(e.target.value))} className="w-40" />
          <TextField type="date" aria-label="To" value={to} onChange={e => reset(() => setTo(e.target.value))} className="w-40" />
        </div>
        {filtered ? (
          <Button size="sm" variant="ghost" icon={X} label="Clear" onClick={() => reset(() => { setKinds([]); setStatus(''); setMethod(''); setQ(''); setFrom(''); setTo(''); setFlagged(false); setDays('90'); })} />
        ) : null}
      </Toolbar>

      {d?.summary?.length ? (
        <details className="mb-4 rounded-gm-lg border border-border bg-surface p-3">
          <summary className="cursor-pointer text-sm font-semibold">Breakdown by type and status</summary>
          <div className="mt-2 grid gap-x-6 gap-y-1 sm:grid-cols-2 lg:grid-cols-3">
            {d.summary.map(s => (
              <div key={`${s.kind}:${s.status}`} className="flex justify-between gap-2 text-sm">
                <span className="truncate text-ink-muted">{s.label} · {s.status?.replace(/_/g, ' ')}</span>
                <span className="tabular-nums">{inr(s.amount)} <Text as="span" variant="caption" tone="subtle">×{s.count}</Text></span>
              </div>
            ))}
          </div>
        </details>
      ) : null}

      {query.isError ? <Text tone="danger">{adminError(query.error).message}</Text> : (
        <DataTable
          rows={d?.items ?? []}
          columns={columns}
          rowKey={r => `${r.kind}:${r.id}`}
          onRowClick={r => (r.user_id ? nav(`/admin/crm/c/${r.user_id}`) : undefined)}
          empty={query.isLoading ? 'Loading ledger…' : 'No transactions match.'}
        />
      )}
      <Pager page={page} pageSize={PAGE} total={d?.total ?? 0} onPage={setPage} />
    </div>
  );
}
