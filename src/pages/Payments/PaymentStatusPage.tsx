import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useParams } from 'react-router-dom';
import { CheckCircle2, Clock, RotateCcw, XCircle } from 'lucide-react';
import { Button, Card, ErrorState, Skeleton, Text } from '../../components/kit';
import { useAuth } from '../../context/AuthContext';
import { paymentsApi, type PaymentOrder } from '../../payments/api';
import { isFinal } from '../../payments/checkout';
import { inr } from '../../payments/format';
import { PaymentFrame } from './PaymentFrame';

const MAX_POLLS = 10;

/** Where Cashfree returns the payer: checks the payment and says what happens next. */
export default function PaymentStatusPage() {
  const { orderId = '' } = useParams();
  const { user } = useAuth();
  const [polls, setPolls] = useState(0);
  const q = useQuery({
    queryKey: ['payment', orderId],
    queryFn: () => paymentsApi.order(orderId),
    retry: 1,
  });
  // Poll every 2 s while Cashfree is still confirming (UPI can take a few seconds).
  useEffect(() => {
    if (!q.data || isFinal(q.data.status) || polls >= MAX_POLLS) return;
    const t = window.setTimeout(() => {
      setPolls(p => p + 1);
      void q.refetch();
    }, 2000);
    return () => window.clearTimeout(t);
  }, [q, polls]);

  return (
    <PaymentFrame>
      {q.isLoading ? (
        <Skeleton className="h-64" />
      ) : q.isError || !q.data ? (
        <Card padding="lg"><ErrorState title="Payment not found" message="Check the link, or open the app to see your payments." /></Card>
      ) : (
        <Result o={q.data} signedIn={!!user} waitingGaveUp={polls >= MAX_POLLS} onRetry={() => { setPolls(0); void q.refetch(); }} />
      )}
    </PaymentFrame>
  );
}

function Result({ o, signedIn, waitingGaveUp, onRetry }: { o: PaymentOrder; signedIn: boolean; waitingGaveUp: boolean; onRetry: () => void }) {
  const who = o.details.gym_name || o.details.trainer_name || 'the gym';
  if (o.status === 'created') {
    return (
      <Card padding="lg" className="flex flex-col items-center gap-3 text-center" role="status">
        <Clock size={44} className="text-warning" aria-hidden />
        <Text variant="title">{waitingGaveUp ? 'Still confirming your payment' : 'Confirming your payment…'}</Text>
        <Text tone="muted">
          {waitingGaveUp
            ? "If money left your account, it's confirmed or refunded automatically. You don't need to pay again."
            : 'This takes a few seconds.'}
        </Text>
        {waitingGaveUp ? <Button variant="secondary" icon={RotateCcw} onClick={onRetry}>Check again</Button> : null}
      </Card>
    );
  }
  if (o.status === 'expired' || o.status === 'failed') {
    return (
      <Card padding="lg" className="flex flex-col items-center gap-3 text-center" role="status">
        <XCircle size={44} className="text-danger" aria-hidden />
        <Text variant="title">Payment didn't go through</Text>
        <Text tone="muted">No money was taken. You can try again, or pay in cash.</Text>
        <Button onClick={() => window.history.go(-2)}>Try again</Button>
      </Card>
    );
  }
  if (o.status === 'refunded' || o.status === 'partially_refunded' || (o.status === 'refund_pending' && o.refunded_amount >= o.amount)) {
    return (
      <Card padding="lg" className="flex flex-col items-center gap-3 text-center" role="status">
        <RotateCcw size={44} className="text-info" aria-hidden />
        <Text variant="title">{inr(o.refunded_amount)} {o.status === 'refund_pending' ? 'refund on its way' : 'refunded'}</Text>
        <Text tone="muted">
          {o.result.conflict ? "We couldn't complete this booking, so the money is going back. " : ''}
          It reaches your original payment method in 5–7 working days.
        </Text>
        {signedIn ? <Button variant="secondary" to="/app/dashboard">Back to Gymmigo</Button> : null}
      </Card>
    );
  }
  const next =
    o.purpose === 'membership'
      ? `${who} will approve your membership. If they don't within 48 hours, you're refunded automatically.`
      : o.purpose === 'trainer_booking'
        ? `${who} will accept your request. If they don't within 48 hours, you're refunded automatically.`
        : `Paid towards invoice ${o.details.invoice_number ?? ''}. Thank you!`;
  return (
    <Card padding="lg" className="flex flex-col items-center gap-3 text-center" role="status">
      <CheckCircle2 size={48} className="text-success" aria-hidden />
      <Text variant="title">Paid {inr(o.amount)}</Text>
      <Text tone="muted">{next}</Text>
      {signedIn ? (
        <div className="mt-2 flex w-full flex-col gap-2">
          {o.purpose === 'membership' ? <Button fullWidth to="/app/memberships">My memberships</Button> : null}
          <Button fullWidth variant={o.purpose === 'membership' ? 'ghost' : 'primary'} to="/app/dashboard">Back to Gymmigo</Button>
        </div>
      ) : null}
    </Card>
  );
}
