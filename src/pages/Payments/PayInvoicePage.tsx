import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useParams } from 'react-router-dom';
import { CheckCircle2, CreditCard } from 'lucide-react';
import { Badge, Button, Card, Chip, ErrorState, Skeleton, Text, TextField } from '../../components/kit';
import { paymentsApi } from '../../payments/api';
import { openCheckout } from '../../payments/checkout';
import { getApiErrorMessage } from '../../utils/api';
import { inr } from '../../payments/format';
import { PaymentFrame } from './PaymentFrame';

/** Public "Pay now" page for an invoice link the gym shared (no login needed). */
export default function PayInvoicePage() {
  const { token = '' } = useParams();
  const q = useQuery({ queryKey: ['shared-invoice', token], queryFn: () => paymentsApi.sharedInvoice(token), retry: false });
  const [part, setPart] = useState(false);
  const [amount, setAmount] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inv = q.data;
  const pay = async () => {
    if (!inv) return;
    const n = part ? Number(amount.replace(/\D/g, '')) : inv.balance_due;
    if (!n || n > inv.balance_due) {
      setError(`Enter an amount up to ${inr(inv.balance_due)}.`);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await openCheckout(await paymentsApi.paySharedInvoice(token, n));
    } catch (e) {
      setError(getApiErrorMessage(e) || (e as Error).message);
      setBusy(false);
    }
  };
  return (
    <PaymentFrame>
      {q.isLoading ? (
        <Skeleton className="h-72" />
      ) : q.isError || !inv ? (
        <Card padding="lg"><ErrorState title="Invoice not found" message="Ask your gym for a new link." /></Card>
      ) : (
        <Card padding="lg" className="flex flex-col gap-4">
          <div>
            <Text variant="label" tone="subtle">{inv.gym_name}</Text>
            <div className="flex items-center justify-between gap-2">
              <Text variant="title">Invoice {inv.invoice_number}</Text>
              <Badge label={inv.balance_due > 0 ? (inv.paid > 0 ? 'Part paid' : 'Due') : 'Paid'} tone={inv.balance_due > 0 ? 'warning' : 'success'} />
            </div>
            {inv.customer_name ? <Text variant="caption" tone="subtle">For {inv.customer_name}</Text> : null}
          </div>
          <div className="divide-y divide-line rounded-gm-md border border-border">
            {inv.items.map((i, k) => (
              <div key={k} className="flex justify-between gap-3 px-4 py-2.5">
                <Text variant="body">{i.description}</Text>
                <Text variant="body" className="tabular-nums">{inr(i.amount)}</Text>
              </div>
            ))}
            <div className="flex justify-between px-4 py-2.5"><Text variant="bodyStrong">Total</Text><Text variant="bodyStrong">{inr(inv.total)}</Text></div>
            {inv.paid > 0 ? <div className="flex justify-between px-4 py-2.5"><Text tone="muted">Paid</Text><Text tone="muted">− {inr(inv.paid)}</Text></div> : null}
          </div>
          {inv.balance_due <= 0 ? (
            <div className="flex flex-col items-center gap-2 py-2 text-center">
              <CheckCircle2 size={40} className="text-success" aria-hidden />
              <Text variant="bodyStrong">Nothing due. Thank you!</Text>
            </div>
          ) : inv.online ? (
            <>
              <div className="flex gap-2">
                <Chip label={`Full ${inr(inv.balance_due)}`} selected={!part} onClick={() => setPart(false)} />
                <Chip label="Part payment" selected={part} onClick={() => setPart(true)} />
              </div>
              {part ? <TextField label="Amount (₹)" inputMode="numeric" value={amount} onChange={e => setAmount(e.target.value)} helper={`Up to ${inr(inv.balance_due)}`} /> : null}
              {error ? <Text variant="footnote" tone="danger" role="alert">{error}</Text> : null}
              <Button fullWidth icon={CreditCard} loading={busy} onClick={pay}>
                Pay {inr(part ? Number(amount.replace(/\D/g, '')) || 0 : inv.balance_due)}
              </Button>
              <Text variant="caption" tone="subtle" className="text-center">UPI, cards, net banking and wallets.</Text>
            </>
          ) : (
            <Text tone="muted">{inr(inv.balance_due)} due. Pay at {inv.gym_name ?? 'the gym'}'s front desk.</Text>
          )}
        </Card>
      )}
    </PaymentFrame>
  );
}
