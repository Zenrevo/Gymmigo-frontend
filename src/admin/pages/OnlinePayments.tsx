import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Badge, Button, Card, ErrorState, SegmentedControl, Skeleton, StatTile, Text, useToast } from '../../components/kit';
import { adminError, adminGet, adminPost, type Paged } from '../api';
import { inr, when } from '../format';
import { useAdmin } from '../useAdmin';
import { DataTable, PageTitle, Pager, PromptDialog, Select, StatusPill, Toolbar } from '../ui';

type Account = { holder_name: string; account_masked: string | null; ifsc: string | null; upi_id: string | null; verified_by_admin: boolean };
type Order = {
  order_id: string; purpose: string; status: string; amount: number; refunded_amount: number; fee: number; commission: number; net: number;
  payee_type: string; payee_name: string | null; method: string | null; cf_payment_id: string | null; created_at: string | null; paid_at: string | null;
  details: { gym_name?: string; trainer_name?: string; package_name?: string; invoice_number?: string; lines?: { plan_name: string }[] };
};
type Orders = Paged<Order> & { summary: { collected: number; refunded: number; commission: number; fees: number } };
type PayoutRow = {
  id: string; payee_type: string; payee_name: string | null; period: string; gross: number; fees: number; commission: number; refunds: number;
  net: number; orders: number; status: string; reference: string | null; paid_at: string | null; paid_by: string | null; account: Account | null;
};
type AccountRow = Account & { id: string; payee_type: string; payee_name: string | null; account_number: string | null; updated_at: string | null };

const PURPOSE: Record<string, string> = { membership: 'Membership', trainer_booking: 'Trainer package', invoice: 'Invoice' };
const what = (o: Order) =>
  o.purpose === 'membership' ? (o.details.lines ?? []).map(l => l.plan_name).join(', ') : o.purpose === 'trainer_booking' ? o.details.package_name : `Invoice ${o.details.invoice_number ?? ''}`;
const thisMonth = () => new Date().toISOString().slice(0, 7);
const lastMonth = () => {
  const d = new Date();
  d.setDate(1);
  d.setMonth(d.getMonth() - 1);
  return d.toISOString().slice(0, 7);
};

/** Online payments through Cashfree: every order, refunds, payout details and the monthly payouts Gymmigo sends. */
export default function OnlinePayments() {
  const [tab, setTab] = useState<'orders' | 'payouts' | 'accounts'>('orders');
  return (
    <>
      <PageTitle title="Online payments" subtitle="Money paid through Cashfree settles to Gymmigo. Pay gyms and trainers monthly: price − gateway fee − commission." />
      <SegmentedControl aria-label="Online payments" value={tab} onChange={setTab} className="mb-4 w-full sm:w-[420px]"
        options={[{ value: 'orders', label: 'Payments' }, { value: 'payouts', label: 'Payouts' }, { value: 'accounts', label: 'Payout details' }]} />
      {tab === 'orders' ? <Orders /> : tab === 'payouts' ? <Payouts /> : <Accounts />}
    </>
  );
}

function Orders() {
  const { can } = useAdmin();
  const qc = useQueryClient();
  const toast = useToast();
  const [status, setStatus] = useState('');
  const [purpose, setPurpose] = useState('');
  const [page, setPage] = useState(1);
  const [refunding, setRefunding] = useState<Order | null>(null);
  const q = useQuery({ queryKey: ['admin', 'online', status, purpose, page], queryFn: () => adminGet<Orders>('/payments/orders', { status, purpose, page, page_size: 50 }) });
  const d = q.data;
  const refund = async (reason: string) => {
    if (!refunding) return;
    try {
      const r = await adminPost<{ amount: number }>(`/payments/orders/${refunding.order_id}/refund`, { reason });
      toast({ tone: 'success', title: `Refund of ${inr(r.amount)} started` });
      setRefunding(null);
      await qc.invalidateQueries({ queryKey: ['admin', 'online'] });
    } catch (e) {
      toast({ tone: 'danger', title: 'Refund failed', message: adminError(e).message });
    }
  };
  return (
    <>
      <Toolbar>
        <Select label="Status" value={status} onChange={v => (setStatus(v), setPage(1))} options={[
          { value: '', label: 'Any status' }, { value: 'paid', label: 'Paid' }, { value: 'created', label: 'Started' },
          { value: 'refund_pending', label: 'Refund pending' }, { value: 'refunded', label: 'Refunded' }, { value: 'partially_refunded', label: 'Part refunded' }, { value: 'expired', label: 'Expired' },
        ]} />
        <Select label="For" value={purpose} onChange={v => (setPurpose(v), setPage(1))} options={[{ value: '', label: 'Everything' }, ...Object.entries(PURPOSE).map(([value, label]) => ({ value, label }))]} />
      </Toolbar>
      {q.isLoading ? <Skeleton className="h-64" rounded="xl" /> : q.isError || !d ? <ErrorState onRetry={() => q.refetch()} /> : (
        <>
          <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatTile label="Collected" value={inr(d.summary.collected)} emphasis />
            <StatTile label="Refunded" value={inr(d.summary.refunded)} />
            <StatTile label="Commission" value={inr(d.summary.commission)} caption="before refunds" />
            <StatTile label="Gateway fees" value={inr(d.summary.fees)} />
          </div>
          <DataTable rows={d.items} rowKey={r => r.order_id} empty="No online payments yet." columns={[
            { key: 'w', label: 'When', render: r => when(r.paid_at ?? r.created_at) },
            { key: 'p', label: 'For', render: r => <span><span className="font-semibold">{PURPOSE[r.purpose]}</span> · {what(r)}</span> },
            { key: 'to', label: 'Payee', render: r => r.payee_name ?? r.payee_type },
            { key: 'a', label: 'Amount', render: r => <span className="font-semibold tabular-nums">{inr(r.amount)}</span> },
            { key: 'n', label: 'Net to payee', render: r => inr(r.net) },
            { key: 's', label: 'Status', render: r => <span className="flex flex-col gap-0.5"><StatusPill status={r.status} />{r.refunded_amount ? <span className="text-xs text-ink-subtle">{inr(r.refunded_amount)} refunded</span> : null}</span> },
            { key: 'id', label: 'Order', render: r => <span className="font-mono text-xs">{r.order_id}</span> },
            { key: 'x', label: '', render: r => can('money.edit') && ['paid', 'partially_refunded'].includes(r.status)
              ? <Button size="sm" variant="secondary" onClick={() => setRefunding(r)}>Refund</Button> : null },
          ]} />
          <Pager page={page} pageSize={50} total={d.total} onPage={setPage} />
        </>
      )}
      <PromptDialog open={!!refunding} title={`Refund ${inr((refunding?.amount ?? 0) - (refunding?.refunded_amount ?? 0))}?`} tone="danger"
        message="The money goes back to the payer's original method in 5–7 working days. The gym's or trainer's records are updated and the payer is notified."
        label="Reason (shown to the payer)" confirmLabel="Refund" onCancel={() => setRefunding(null)} onConfirm={refund} />
    </>
  );
}

function Payouts() {
  const { can } = useAdmin();
  const qc = useQueryClient();
  const toast = useToast();
  const [period, setPeriod] = useState(lastMonth());
  const [paying, setPaying] = useState<PayoutRow | null>(null);
  const q = useQuery({ queryKey: ['admin', 'payouts', period], queryFn: () => adminGet<{ items: PayoutRow[] }>('/payments/payouts', { period }) });
  const generate = async () => {
    try {
      await adminPost('/payments/payouts/generate', { period });
      await qc.invalidateQueries({ queryKey: ['admin', 'payouts'] });
      toast({ tone: 'success', title: 'Payouts updated' });
    } catch (e) {
      toast({ tone: 'danger', title: 'Could not build payouts', message: adminError(e).message });
    }
  };
  const markPaid = async (reference: string) => {
    if (!paying) return;
    try {
      await adminPost(`/payments/payouts/${paying.id}/paid`, { reference });
      toast({ tone: 'success', title: `Marked paid · ${paying.payee_name ?? ''}` });
      setPaying(null);
      await qc.invalidateQueries({ queryKey: ['admin', 'payouts'] });
    } catch (e) {
      toast({ tone: 'danger', title: 'Could not save', message: adminError(e).message });
    }
  };
  const rows = q.data?.items ?? [];
  const due = rows.filter(r => r.status !== 'paid').reduce((a, r) => a + r.net, 0);
  return (
    <>
      <Toolbar>
        <Select label="Month" value={period} onChange={setPeriod} options={[lastMonth(), thisMonth()].filter((v, i, a) => a.indexOf(v) === i).map(v => ({ value: v, label: new Date(`${v}-01T00:00:00`).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' }) }))} />
        {can('money.edit') ? <Button size="sm" onClick={generate}>Build / refresh payouts</Button> : null}
      </Toolbar>
      {q.isLoading ? <Skeleton className="h-64" rounded="xl" /> : q.isError ? <ErrorState onRetry={() => q.refetch()} /> : (
        <>
          <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-3">
            <StatTile label="Still to pay" value={inr(due)} emphasis />
            <StatTile label="Payees" value={String(rows.length)} />
            <StatTile label="Paid" value={String(rows.filter(r => r.status === 'paid').length)} />
          </div>
          <DataTable rows={rows} rowKey={r => r.id} empty="No payouts for this month yet. Build them from online payments." columns={[
            { key: 'p', label: 'Payee', render: r => <span><span className="font-semibold">{r.payee_name ?? r.payee_type}</span> <span className="text-ink-subtle">· {r.payee_type}</span></span> },
            { key: 'acc', label: 'Pay to', render: r => r.account ? <span className="flex flex-col"><span>{r.account.upi_id ?? `${r.account.account_masked} · ${r.account.ifsc}`}</span>{r.account.verified_by_admin ? null : <Badge label="Details not checked" tone="warning" />}</span> : <Badge label="No payout details" tone="danger" /> },
            { key: 'g', label: 'Gross', render: r => `${inr(r.gross)} (${r.orders})` },
            { key: 'f', label: 'Fees + commission', render: r => `${inr(r.fees)} + ${inr(r.commission)}` },
            { key: 'r', label: 'Refunds', render: r => (r.refunds ? `− ${inr(r.refunds)}` : '—') },
            { key: 'n', label: 'Net', render: r => <span className="font-semibold tabular-nums">{inr(r.net)}</span> },
            { key: 's', label: 'Status', render: r => (r.status === 'paid' ? <span className="text-xs"><StatusPill status="paid" /> {r.reference} · {when(r.paid_at, false)}</span> : <StatusPill status="pending" />) },
            { key: 'x', label: '', render: r => can('money.edit') && r.status !== 'paid' && r.net > 0 ? <Button size="sm" variant="secondary" onClick={() => setPaying(r)}>Mark paid</Button> : null },
          ]} />
        </>
      )}
      <PromptDialog open={!!paying} title={`Mark ${inr(paying?.net)} paid to ${paying?.payee_name ?? ''}?`} multiline={false}
        message="Send the money from Gymmigo's bank first, then enter the bank or UPI reference. The payee is notified."
        label="Bank / UPI reference" placeholder="e.g. UTR number" confirmLabel="Mark paid" onCancel={() => setPaying(null)} onConfirm={markPaid} />
    </>
  );
}

function Accounts() {
  const { can } = useAdmin();
  const qc = useQueryClient();
  const toast = useToast();
  const q = useQuery({ queryKey: ['admin', 'payout-accounts'], queryFn: () => adminGet<AccountRow[]>('/payments/accounts') });
  const verify = async (a: AccountRow) => {
    try {
      await adminPost(`/payments/accounts/${a.id}/verify`, { verified: !a.verified_by_admin });
      await qc.invalidateQueries({ queryKey: ['admin', 'payout-accounts'] });
    } catch (e) {
      toast({ tone: 'danger', title: 'Could not save', message: adminError(e).message });
    }
  };
  if (q.isLoading) return <Skeleton className="h-64" rounded="xl" />;
  if (q.isError) return <ErrorState onRetry={() => q.refetch()} />;
  return (
    <Card padding="none">
      <DataTable rows={q.data ?? []} rowKey={r => r.id} empty="No gym or trainer has added payout details yet." columns={[
        { key: 'p', label: 'Payee', render: r => <span><span className="font-semibold">{r.payee_name ?? '—'}</span> <span className="text-ink-subtle">· {r.payee_type}</span></span> },
        { key: 'h', label: 'Holder', render: r => r.holder_name },
        { key: 'd', label: 'Details', render: r => r.upi_id ?? (r.account_number ? `${r.account_number} · ${r.ifsc}` : `${r.account_masked} · ${r.ifsc}`) },
        { key: 'u', label: 'Updated', render: r => when(r.updated_at) },
        { key: 'v', label: 'Checked', render: r => (r.verified_by_admin ? <Badge label="Checked" tone="success" /> : <Badge label="Not checked" tone="warning" />) },
        { key: 'x', label: '', render: r => (can('money.edit') ? <Button size="sm" variant="secondary" onClick={() => verify(r)}>{r.verified_by_admin ? 'Uncheck' : 'Mark checked'}</Button> : null) },
      ]} />
      <Text variant="caption" tone="subtle" className="block px-4 py-3">Check details against a cancelled cheque or a ₹1 test transfer before the first payout.</Text>
    </Card>
  );
}
