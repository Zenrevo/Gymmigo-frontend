import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Phone, Users } from 'lucide-react';
import { Avatar, Button, Card, EmptyState, ErrorState, PageHeader, SegmentedControl, Sheet, Skeleton, Text, TextField } from '../../components/kit';
import { dayLabel, inr, trainer, type Booking } from './api';
import { PayBadge, StatusBadge } from './shared';
import { trainerKey, useTrainerAction } from './hooks';

type View = 'active' | 'requests' | 'past';

/** Clients & bookings: new requests, active packages (sessions left, cash to collect) and past clients. */
export default function TrainerBookings() {
  const q = useQuery({ queryKey: [...trainerKey, 'bookings'], queryFn: trainer.bookings });
  const act = useTrainerAction();
  const [view, setView] = useState<View>('active');
  const [cashFor, setCashFor] = useState<Booking | null>(null);
  const groups = useMemo(() => {
    const all = q.data ?? [];
    return {
    requests: all.filter(b => b.status === 'pending'),
    active: all.filter(b => b.status === 'confirmed'),
    past: all.filter(b => !['pending', 'confirmed'].includes(b.status)),
    };
  }, [q.data]);
  const list = groups[view];

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Clients" subtitle="Requests, active packages and the cash you still need to collect." />
      <SegmentedControl aria-label="Bookings" value={view} onChange={setView} className="w-full sm:w-[420px]"
        options={[
          { value: 'active', label: `Active · ${groups.active.length}` },
          { value: 'requests', label: `Requests · ${groups.requests.length}` },
          { value: 'past', label: 'Past' },
        ]} />
      {q.isLoading ? <Skeleton className="h-48" /> : q.isError ? <ErrorState onRetry={() => q.refetch()} /> : !list.length ? (
        <Card padding="none">
          <EmptyState icon={Users} title={view === 'requests' ? 'No requests waiting' : view === 'active' ? 'No active clients yet' : 'No past clients'}
            message={view === 'active' ? 'When you accept a request, the client shows up here.' : undefined} />
        </Card>
      ) : (
        <div className="flex flex-col gap-2">
          {list.map(b => (
            <Card key={b.id} padding="md" className="flex flex-wrap items-center gap-3">
              <Avatar name={b.user_name ?? 'Client'} size={40} />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <Text variant="bodyStrong">{b.user_name ?? 'Client'}</Text>
                  <StatusBadge status={b.status} />
                  {b.status !== 'pending' && b.status !== 'rejected' ? <PayBadge status={b.payment_status} /> : null}
                </div>
                <Text variant="caption" tone="subtle">
                  {b.package_name ?? 'Single session'} · {b.sessions_completed}/{b.total_sessions} done · {inr(b.total_amount)}
                  {b.end_date ? ` · valid till ${dayLabel(b.end_date)}` : b.start_date ? ` · from ${dayLabel(b.start_date)}` : ''}
                </Text>
                {b.user_notes ? <Text variant="footnote" tone="muted" className="mt-1">“{b.user_notes}”</Text> : null}
              </div>
              <div className="flex flex-wrap gap-2">
                {b.user_phone && b.status === 'confirmed' ? <Button size="sm" variant="ghost" icon={Phone} href={`tel:${b.user_phone}`}>Call</Button> : null}
                {b.status === 'pending' ? (
                  <>
                    <Button size="sm" onClick={() => act(() => trainer.acceptBooking(b.id), 'Client accepted')}>Accept</Button>
                    <Button size="sm" variant="secondary" onClick={() => act(() => trainer.rejectBooking(b.id), 'Request declined')}>Decline</Button>
                  </>
                ) : b.status === 'confirmed' && b.payment_status !== 'paid' ? (
                  <Button size="sm" variant="secondary" onClick={() => setCashFor(b)}>Record cash</Button>
                ) : null}
              </div>
            </Card>
          ))}
        </div>
      )}
      {cashFor ? <CashSheet booking={cashFor} onClose={() => setCashFor(null)} onSave={async note => { if (await act(() => trainer.recordCash(cashFor.id, note), 'Cash recorded')) setCashFor(null); }} /> : null}
    </div>
  );
}

function CashSheet({ booking, onClose, onSave }: { booking: Booking; onClose: () => void; onSave: (note: string) => Promise<void> }) {
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const due = booking.total_amount - (booking.amount_paid ?? 0);
  return (
    <Sheet open onClose={onClose} eyebrow="Cash received" title={booking.user_name ?? 'Client'}
      footer={<Button fullWidth loading={busy} onClick={async () => { setBusy(true); await onSave(note); setBusy(false); }}>I received {inr(due)}</Button>}>
      <div className="flex flex-col gap-4">
        <Text variant="body" tone="muted">
          Record that {booking.user_name ?? 'the client'} paid you {inr(due)} in cash for {booking.package_name ?? 'their sessions'}. They'll get a receipt notification.
        </Text>
        <TextField label="Note" optional placeholder="e.g. paid at first session" value={note} onChange={e => setNote(e.target.value)} />
      </div>
    </Sheet>
  );
}
