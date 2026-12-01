import { useQuery } from '@tanstack/react-query';
import { AppBar, Card, PageHeader, SectionHeader, Text } from '../../components/kit';
import DailyDrop from '../Home/DailyDrop';
import { http } from '../../api/envelope';

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** Migo's plan for today in full (start, log, build another) and the last 7 days done / missed. */
export default function MigoTodayPage() {
  const today = new Date();
  const start = new Date(today);
  start.setDate(today.getDate() - 6);
  const q = useQuery({
    queryKey: ['ai', 'recommendations', 'week', iso(start), iso(today)],
    queryFn: () => http.get<{ date_for: string; is_completed?: boolean }[]>('/ai/recommendations', { params: { start_date: iso(start), end_date: iso(today) } }),
  });
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    const key = iso(d);
    const recs = (q.data ?? []).filter(r => r.date_for === key);
    const state = !recs.length ? 'none' : recs.some(r => r.is_completed) ? 'done' : key === iso(today) ? 'today' : 'missed';
    return { key, label: d.toLocaleDateString('en-IN', { weekday: 'narrow' }), state };
  });
  const look = { done: ['bg-success-soft text-success', '✓'], missed: ['bg-danger-soft text-danger', '×'], today: ['bg-accent-soft text-accent-text', '•'], none: ['bg-surface-sunken text-ink-subtle', '–'] } as const;
  const count = (s: string) => days.filter(d => d.state === s).length;
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-6">
      <AppBar caption="MIGO · TODAY" backTo="/app/dashboard" />
      <PageHeader title="Today’s plan" subtitle="Built for your goal, time and energy. Mark it done to keep Migo learning." />
      <DailyDrop />
      <section className="flex flex-col gap-3">
        <SectionHeader label="Last 7 days" />
        <Card className="flex flex-col gap-3">
          <div className="grid grid-cols-7 gap-1.5">
            {days.map(d => (
              <div key={d.key} className="flex flex-col items-center gap-1" aria-label={`${d.key}: ${d.state}`}>
                <span className={`t-label-sm flex h-9 w-full items-center justify-center rounded-gm-sm ${look[d.state as keyof typeof look][0]}`}>{look[d.state as keyof typeof look][1]}</span>
                <span className="t-label-sm text-ink-subtle">{d.label}</span>
              </div>
            ))}
          </div>
          <Text variant="caption" tone="subtle">Done {count('done')} · missed {count('missed')} · no plan {count('none')}</Text>
        </Card>
      </section>
    </div>
  );
}
