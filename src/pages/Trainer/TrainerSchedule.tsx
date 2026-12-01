import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { CalendarClock, Plus, X } from 'lucide-react';
import { Button, Card, EmptyState, ErrorState, IconButton, PageHeader, SegmentedControl, Skeleton, Text, TimeField, Toggle } from '../../components/kit';
import { DAYS, trainer, type Session, type Slot } from './api';
import { trainerKey, useTrainerAction } from './hooks';
import { SessionRow } from './TrainerHome';

type View = 'upcoming' | 'past' | 'hours';
const today = () => new Date().toISOString().slice(0, 10);

/** Schedule: upcoming and past sessions (accept, complete, no-show) and the weekly hours members can book. */
export default function TrainerSchedule() {
  const [view, setView] = useState<View>('upcoming');
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Schedule" subtitle="Your sessions and the weekly hours members can book." />
      <SegmentedControl aria-label="Schedule view" value={view} onChange={setView} className="w-full sm:w-[420px]"
        options={[{ value: 'upcoming', label: 'Upcoming' }, { value: 'past', label: 'Past' }, { value: 'hours', label: 'Weekly hours' }]} />
      {view === 'hours' ? <WeeklyHours /> : <Sessions past={view === 'past'} />}
    </div>
  );
}

function Sessions({ past }: { past: boolean }) {
  const q = useQuery({ queryKey: [...trainerKey, 'sessions'], queryFn: trainer.sessions });
  const act = useTrainerAction();
  const [now] = useState(() => Date.now());
  const list = useMemo(() => {
    const t = today();
    const done = (s: Session) => ['completed', 'cancelled', 'no_show', 'rejected'].includes(s.status);
    const rows = (q.data ?? []).filter(s => (past ? done(s) || s.scheduled_date < t : !done(s) && s.scheduled_date >= t));
    return rows.sort((a, b) => (`${a.scheduled_date} ${a.scheduled_time}` < `${b.scheduled_date} ${b.scheduled_time}` ? -1 : 1) * (past ? -1 : 1));
  }, [q.data, past]);
  if (q.isLoading) return <Skeleton className="h-48" />;
  if (q.isError) return <ErrorState onRetry={() => q.refetch()} />;
  if (!list.length) {
    return <Card padding="none"><EmptyState icon={CalendarClock} title={past ? 'No past sessions' : 'Nothing booked yet'} message={past ? undefined : 'Clients pick a slot from your weekly hours; you accept it here.'} /></Card>;
  }
  return (
    <div className="flex flex-col gap-2">
      {list.map(s => {
        const ended = new Date(`${s.scheduled_date}T${s.scheduled_time}`).getTime() + (s.duration_minutes ?? 60) * 60_000 <= now;
        return (
          <SessionRow key={s.id} s={s} showDate>
            {s.status === 'pending_confirmation' ? (
              <>
                <Button size="sm" onClick={() => act(() => trainer.acceptSession(s.id), 'Session confirmed')}>Accept</Button>
                <Button size="sm" variant="secondary" onClick={() => act(() => trainer.rejectSession(s.id), 'Session declined')}>Decline</Button>
              </>
            ) : (s.status === 'scheduled' || s.status === 'in_progress') && ended ? (
              <>
                <Button size="sm" onClick={() => act(() => trainer.setSessionStatus(s.id, 'completed'), 'Session completed')}>Done</Button>
                <Button size="sm" variant="ghost" onClick={() => act(() => trainer.setSessionStatus(s.id, 'no_show'), 'Marked as no-show')}>No-show</Button>
              </>
            ) : null}
          </SessionRow>
        );
      })}
    </div>
  );
}

type Day = { on: boolean; slots: { start_time: string; end_time: string }[]; type: string };

function WeeklyHours() {
  const q = useQuery({ queryKey: [...trainerKey, 'availability'], queryFn: trainer.availability });
  if (q.isError) return <ErrorState onRetry={() => q.refetch()} />;
  if (!q.data) return <Skeleton className="h-64" />;
  const initial: Day[] = DAYS.map((_, i) => {
    const rows = q.data.filter((r: Slot) => r.day_of_week === i && r.is_available !== false && r.start_time);
    return { on: rows.length > 0, slots: rows.map(r => ({ start_time: r.start_time.slice(0, 5), end_time: r.end_time.slice(0, 5) })), type: rows[0]?.session_type ?? 'both' };
  });
  return <HoursEditor key={q.dataUpdatedAt} initial={initial} />;
}

function HoursEditor({ initial }: { initial: Day[] }) {
  const act = useTrainerAction();
  const [days, setDays] = useState<Day[]>(initial);
  const [saving, setSaving] = useState(false);
  const set = (i: number, patch: Partial<Day>) => setDays(ds => ds.map((d, j) => (j === i ? { ...d, ...patch } : d)));
  const save = async () => {
    setSaving(true);
    const bad = days.some(d => d.on && d.slots.some(s => !s.start_time || !s.end_time || s.start_time >= s.end_time));
    if (!bad) {
      await act(async () => {
        for (let i = 0; i < 7; i++) await trainer.setDay(i, days[i].on ? days[i].slots : [], days[i].type);
      }, 'Weekly hours saved');
    }
    setSaving(false);
    if (bad) window.alert('Each slot needs a start time before its end time.');
  };
  return (
    <Card padding="none" className="divide-y divide-line">
      {days.map((d, i) => (
        <div key={DAYS[i]} className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-start">
          <div className="flex w-40 shrink-0 items-center gap-3">
            <Toggle label={`Available on ${DAYS[i]}`} checked={d.on} onChange={v => set(i, { on: v, slots: v && !d.slots.length ? [{ start_time: '07:00', end_time: '10:00' }] : d.slots })} />
            <Text variant="bodyStrong">{DAYS[i]}</Text>
          </div>
          {d.on ? (
            <div className="flex flex-1 flex-col gap-2">
              {d.slots.map((s, k) => (
                <div key={k} className="flex items-end gap-2">
                  <TimeField label="From" value={s.start_time} onChange={v => set(i, { slots: d.slots.map((x, j) => (j === k ? { ...x, start_time: v } : x)) })} className="flex-1" />
                  <TimeField label="To" value={s.end_time} onChange={v => set(i, { slots: d.slots.map((x, j) => (j === k ? { ...x, end_time: v } : x)) })} className="flex-1" />
                  <IconButton icon={X} label="Remove slot" onClick={() => set(i, { slots: d.slots.filter((_, j) => j !== k), on: d.slots.length > 1 })} />
                </div>
              ))}
              <Button size="sm" variant="ghost" icon={Plus} className="self-start" onClick={() => set(i, { slots: [...d.slots, { start_time: '17:00', end_time: '20:00' }] })}>Add hours</Button>
            </div>
          ) : (
            <Text variant="footnote" tone="subtle" className="pt-1">Not available</Text>
          )}
        </div>
      ))}
      <div className="flex justify-end px-5 py-4">
        <Button loading={saving} onClick={save}>Save weekly hours</Button>
      </div>
    </Card>
  );
}
