import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { BadgeCheck, Landmark, Pencil } from 'lucide-react';
import { Badge, Button, Card, Chip, SectionHeader, Sheet, Skeleton, Text, TextField, useToast } from '../components/kit';
import { getApiErrorMessage } from '../utils/api';
import { paymentsApi, type PayoutAccount } from './api';

const inr = (n?: number | null) => `₹${Math.round(Number(n) || 0).toLocaleString('en-IN')}`;
const monthLabel = (iso: string) => new Date(`${iso}T00:00:00`).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });

/**
 * Payout details (bank account or UPI ID) and the monthly online-earnings statement.
 * Gyms pass their gymId; trainers pass nothing. Members can pay online only once details are saved.
 */
export function PayoutCard({ gymId, canEdit = true }: { gymId?: string; canEdit?: boolean }) {
  const key = ['payments', 'payout', gymId ?? 'trainer'];
  const acc = useQuery({ queryKey: key, queryFn: () => paymentsApi.payoutAccount(gymId) });
  const stmt = useQuery({ queryKey: [...key, 'statement'], queryFn: () => paymentsApi.payouts(gymId), enabled: !!acc.data?.account });
  const [edit, setEdit] = useState(false);
  const a = acc.data?.account;
  const months = (stmt.data?.months ?? []).filter(m => m.orders > 0 || m.payout_status !== 'not_generated');
  return (
    <Card padding="lg" className="flex flex-col gap-3">
      <div className="flex items-center gap-2">
        <SectionHeader label="Online payments & payouts" className="flex-1" />
        {a && canEdit ? <Button size="sm" variant="ghost" icon={Pencil} onClick={() => setEdit(true)}>Edit</Button> : null}
      </div>
      {acc.isLoading ? (
        <Skeleton className="h-20" />
      ) : !a ? (
        <div className="flex flex-col gap-2">
          <Text variant="body" tone="muted">
            Add where Gymmigo should send your money. Members can then pay you online (UPI, cards); Gymmigo pays you monthly, after the
            payment gateway fee and a {stmt.data?.commission_pct ?? 5}% commission.
          </Text>
          {canEdit ? <Button className="self-start" icon={Landmark} onClick={() => setEdit(true)}>Add payout details</Button> : <Text variant="footnote" tone="subtle">Only the owner can add payout details.</Text>}
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <Landmark size={18} className="text-accent-text" aria-hidden />
            <Text variant="bodyStrong">{a.holder_name}</Text>
            <Text variant="body" tone="muted">{a.upi_id ? a.upi_id : `${a.account_masked} · ${a.ifsc}`}</Text>
            {a.verified_by_admin ? <span className="inline-flex items-center gap-1 text-success"><BadgeCheck size={14} aria-hidden /><Text as="span" variant="caption" tone="success">Checked</Text></span> : <Badge label="Being checked" tone="warning" />}
          </div>
          <Text variant="footnote" tone="subtle">
            {acc.data?.online_enabled ? 'Members can pay you online.' : 'Online payments switch on soon; members pay cash until then.'}
          </Text>
          {months.length ? (
            <div className="divide-y divide-line rounded-gm-md border border-border">
              {months.map(m => (
                <div key={m.period} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3">
                  <div className="min-w-[9rem] flex-1">
                    <Text variant="bodyStrong">{monthLabel(m.period)}</Text>
                    <Text variant="caption" tone="subtle">
                      {m.orders} payment{m.orders === 1 ? '' : 's'} · {inr(m.gross)} paid{m.refunds ? ` · ${inr(m.refunds)} refunded` : ''} · fees {inr(m.fees)} · commission {inr(m.commission)}
                    </Text>
                  </div>
                  <Text variant="bodyStrong" className="tabular-nums">{inr(m.net)}</Text>
                  <Badge label={m.payout_status === 'paid' ? `Paid · ${m.payout_reference}` : 'To be paid'} tone={m.payout_status === 'paid' ? 'success' : 'neutral'} />
                </div>
              ))}
            </div>
          ) : (
            <Text variant="footnote" tone="subtle">No online payments yet.</Text>
          )}
        </>
      )}
      {edit ? <PayoutSheet gymId={gymId} current={a ?? null} onClose={() => setEdit(false)} /> : null}
    </Card>
  );
}

function PayoutSheet({ gymId, current, onClose }: { gymId?: string; current: PayoutAccount | null; onClose: () => void }) {
  const qc = useQueryClient();
  const toast = useToast();
  const [kind, setKind] = useState<'upi' | 'bank'>(current?.upi_id ? 'upi' : current ? 'bank' : 'upi');
  const [f, setF] = useState({ holder_name: current?.holder_name ?? '', account_number: '', ifsc: current?.ifsc ?? '', upi_id: current?.upi_id ?? '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      await paymentsApi.savePayoutAccount(
        kind === 'upi' ? { holder_name: f.holder_name, upi_id: f.upi_id } : { holder_name: f.holder_name, account_number: f.account_number, ifsc: f.ifsc },
        gymId,
      );
      await qc.invalidateQueries({ queryKey: ['payments'] });
      toast({ tone: 'success', title: 'Payout details saved' });
      onClose();
    } catch (e) {
      setError(getApiErrorMessage(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Sheet open onClose={onClose} eyebrow="Payout details" title="Where should we pay you?"
      footer={<Button fullWidth loading={busy} onClick={save}>Save</Button>}>
      <div className="flex flex-col gap-4">
        <div className="flex gap-2">
          <Chip label="UPI ID" selected={kind === 'upi'} onClick={() => setKind('upi')} />
          <Chip label="Bank account" selected={kind === 'bank'} onClick={() => setKind('bank')} />
        </div>
        <TextField label="Account holder name" value={f.holder_name} onChange={e => setF({ ...f, holder_name: e.target.value })} autoComplete="name" />
        {kind === 'upi' ? (
          <TextField label="UPI ID" placeholder="name@okhdfc" value={f.upi_id} onChange={e => setF({ ...f, upi_id: e.target.value.trim() })} />
        ) : (
          <>
            <TextField label="Account number" inputMode="numeric" autoComplete="off" value={f.account_number}
              helper={current?.account_masked ? `Saved: ${current.account_masked}. Enter it again to change.` : undefined}
              onChange={e => setF({ ...f, account_number: e.target.value.replace(/[^\d ]/g, '') })} />
            <TextField label="IFSC" placeholder="HDFC0001234" value={f.ifsc} onChange={e => setF({ ...f, ifsc: e.target.value.toUpperCase() })} />
          </>
        )}
        {error ? <Text variant="footnote" tone="danger" role="alert">{error}</Text> : null}
        <Text variant="caption" tone="subtle">Changing these details means Gymmigo checks them again before your next payout.</Text>
      </div>
    </Sheet>
  );
}
