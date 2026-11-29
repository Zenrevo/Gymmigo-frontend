import { useQuery } from '@tanstack/react-query';
import { CalendarClock, Inbox } from 'lucide-react';
import { Avatar, Button, Card, EmptyState, ErrorState, PageHeader, SectionHeader, Skeleton, StatTile, Text, Toggle } from '../../components/kit';
import { useAuth } from '../../context/AuthContext';
import { dayLabel, inr, time12, trainer, type DashSession, type PendingBooking } from './api';
import { StatusBadge, VerificationBanner } from './shared';
import { trainerKey, useTrainerAction } from './hooks';

/** Trainer home: verification status, today's sessions, requests waiting for an answer, earnings and cash due. */
export default function TrainerHome() {
  const { user } = useAuth();
  const q = useQuery({ queryKey: [...trainerKey, 'dashboard'], queryFn: trainer.dashboard });
  const act = useTrainerAction();
  const d = q.data;
  const s = d?.stats;
  const requests = (d?.upcoming_sessions ?? []).filter(x => x.status === 'pending_confirmation');
  const upcoming = (d?.upcoming_sessions ?? []).filter(x => x.status !== 'pending_confirmation').slice(0, 6);
  const first = user?.full_name?.split(' ')[0];

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={first ? `Hi, ${first}` : 'Your coaching'}
        subtitle="Requests, today's sessions and what you've earned."
        actions={
          s ? (
            <div className="flex items-center gap-3">
              <Text variant="footnote" tone="muted">{s.is_available ? 'Taking new clients' : 'Not taking new clients'}</Text>
              <Toggle label="Taking new clients" checked={!!s.is_available} onChange={v => act(() => trainer.setFlags({ is_available: v }), v ? 'You are taking new clients' : 'New bookings paused')} />
            </div>
          ) : null
        }
      />
      {q.isLoading ? (
        <Skeleton className="h-64" />
      ) : q.isError || !d ? (
        <ErrorState onRetry={() => q.refetch()} />
      ) : (
        <>
          <VerificationBanner stats={s} />
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatTile label="Today" value={`${s?.completed_today ?? 0}/${(s?.completed_today ?? 0) + (s?.remaining_today ?? 0)}`} caption="sessions done" emphasis />
            <StatTile label="This month" value={inr(s?.this_month_earnings)} caption={`${inr(s?.today_earnings)} today`} />
            <StatTile label="Cash due" value={inr(s?.cash_due)} caption="from active clients" captionTone={s?.cash_due ? 'warning' : 'subtle'} />
            <StatTile label="Clients" value={String(s?.total_clients ?? 0)} caption={s?.rating_avg ? `★ ${s.rating_avg.toFixed(1)} (${s.rating_count ?? 0})` : 'no reviews yet'} />
          </div>

          {d.pending_bookings.length ? (
            <section>
              <SectionHeader label={`New clients · ${d.pending_bookings.length}`} />
              <div className="mt-2 flex flex-col gap-2">
                {d.pending_bookings.map(b => <BookingRequest key={b.id} b={b} onAccept={() => act(() => trainer.acceptBooking(b.id), 'Client accepted')} onDecline={() => act(() => trainer.rejectBooking(b.id), 'Request declined')} />)}
              </div>
            </section>
          ) : null}

          {requests.length ? (
            <section>
              <SectionHeader label={`Session requests · ${requests.length}`} />
              <div className="mt-2 flex flex-col gap-2">
                {requests.map(x => (
                  <SessionRow key={x.id} s={x} showDate>
                    <Button size="sm" onClick={() => act(() => trainer.acceptSession(x.id), 'Session confirmed')}>Accept</Button>
                    <Button size="sm" variant="secondary" onClick={() => act(() => trainer.rejectSession(x.id), 'Session declined')}>Decline</Button>
                  </SessionRow>
                ))}
              </div>
            </section>
          ) : null}

          <section>
            <SectionHeader label="Today" />
            {d.today_sessions.length ? (
              <div className="mt-2 flex flex-col gap-2">
                {d.today_sessions.map(x => (
                  <SessionRow key={x.id} s={x}>
                    {x.status === 'scheduled' || x.status === 'in_progress' ? (
                      <Button size="sm" variant="secondary" onClick={() => act(() => trainer.setSessionStatus(x.id, 'completed'), 'Session completed')}>Mark done</Button>
                    ) : null}
                  </SessionRow>
                ))}
              </div>
            ) : (
              <Card padding="none"><EmptyState compact icon={CalendarClock} title="No sessions today" message="Confirmed sessions show up here on the day." /></Card>
            )}
          </section>

          {upcoming.length ? (
            <section>
              <SectionHeader label="Coming up" />
              <div className="mt-2 flex flex-col gap-2">{upcoming.map(x => <SessionRow key={x.id} s={x} showDate />)}</div>
              <Button className="mt-3" variant="ghost" size="sm" to="/app/trainer/schedule">Full schedule</Button>
            </section>
          ) : null}

          {!d.pending_bookings.length && !requests.length && !d.today_sessions.length && !upcoming.length ? (
            <Card padding="none">
              <EmptyState icon={Inbox} title="No bookings yet" message="Add a package and your weekly hours so members can book you."
                actionLabel="Set up packages" actionTo="/app/trainer/packages" />
            </Card>
          ) : null}
        </>
      )}
    </div>
  );
}

function BookingRequest({ b, onAccept, onDecline }: { b: PendingBooking; onAccept: () => void; onDecline: () => void }) {
  return (
    <Card padding="md" className="flex flex-wrap items-center gap-3">
      <Avatar name={b.client_name ?? 'Client'} src={b.client_avatar ?? undefined} size={40} />
      <div className="min-w-0 flex-1">
        <Text variant="bodyStrong">{b.client_name ?? 'Client'}</Text>
        <Text variant="caption" tone="subtle">
          {b.package_name ?? 'Single session'} · {b.total_sessions} session{b.total_sessions === 1 ? '' : 's'} · {inr(b.total_amount)} cash · from {dayLabel(b.start_date)}
        </Text>
        {b.user_notes ? <Text variant="footnote" tone="muted" className="mt-1">“{b.user_notes}”</Text> : null}
      </div>
      <div className="flex gap-2">
        <Button size="sm" onClick={onAccept}>Accept</Button>
        <Button size="sm" variant="secondary" onClick={onDecline}>Decline</Button>
      </div>
    </Card>
  );
}

export function SessionRow({ s, showDate, children }: { s: DashSession | { id: string; client_name?: string | null; user_name?: string | null; scheduled_date?: string; scheduled_time: string; duration_minutes?: number; session_type?: string | null; location?: string | null; status: string }; showDate?: boolean; children?: React.ReactNode }) {
  const name = ('client_name' in s && s.client_name) || ('user_name' in s && s.user_name) || 'Client';
  return (
    <Card padding="md" className="flex flex-wrap items-center gap-3">
      <div className="w-20 shrink-0">
        <Text variant="bodyStrong">{time12(s.scheduled_time)}</Text>
        {showDate ? <Text variant="caption" tone="subtle">{dayLabel(s.scheduled_date)}</Text> : null}
      </div>
      <div className="min-w-0 flex-1">
        <Text variant="body">{name}</Text>
        <Text variant="caption" tone="subtle">
          {s.duration_minutes ?? 60} min · {s.session_type === 'online' ? 'Online' : s.session_type === 'home' ? 'Home visit' : 'At the gym'}
          {s.location ? ` · ${s.location}` : ''}
        </Text>
      </div>
      <StatusBadge status={s.status} />
      {children ? <div className="flex gap-2">{children}</div> : null}
    </Card>
  );
}
