import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { AppBar, BarChart, Card, ErrorState, PageHeader, SectionHeader, SegmentedControl, Skeleton, Text, compactValue, type Bar } from '../../components/kit';
import { memberHomeApi, type AnalyticsRange, type MemberAnalytics } from '../../api/memberHome';
import { todayKeys } from '../../features/today/today';

const KIND: Record<string, string> = { strength: 'Strength', hiit: 'HIIT', cardio: 'Cardio', mobility: 'Yoga & mobility', other: 'Other' };
const day = (iso: string, o: Intl.DateTimeFormatOptions) => new Date(`${iso.slice(0, 10)}T00:00:00`).toLocaleDateString('en-IN', o);
const mins = (m: number) => (m >= 60 ? `${Math.floor(m / 60)}h${m % 60 ? ` ${m % 60}m` : ''}` : `${m} min`);

/** Detailed gym analytics: sessions, burn, goal weeks, day by day (each day opens), mix, best days, per gym. */
export default function MyAnalyticsPage() {
  const [range, setRange] = useState<AnalyticsRange>('30d');
  const q = useQuery({ queryKey: todayKeys.analytics(range), queryFn: () => memberHomeApi.analytics(range) });
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-6">
      <AppBar caption="GYM ANALYTICS" backTo="/app/dashboard" />
      <PageHeader title="Your training" subtitle="From your check-ins at every gym and your logs. Burn is an estimate from workout type, time and your weight." />
      <SegmentedControl<AnalyticsRange>
        aria-label="Range"
        value={range}
        onChange={setRange}
        options={[
          { value: '7d', label: '7 days' },
          { value: '30d', label: '30 days' },
          { value: '90d', label: '90 days' },
        ]}
      />
      {q.isLoading ? <Skeleton className="h-80" /> : q.isError || !q.data ? <ErrorState title="Couldn’t load your analytics" onRetry={() => q.refetch()} /> : <Body a={q.data} />}
    </div>
  );
}

function Body({ a }: { a: MemberAnalytics }) {
  const navigate = useNavigate();
  const weekLine = (key: string) => {
    const w = a.weeks.find(x => x.week_start === key);
    if (!w) return '';
    const when = w.current ? 'This week' : `Week of ${day(w.week_start, { day: 'numeric', month: 'short' })}`;
    return `${when} · ${w.active_days} of ${a.week.target_days} days${w.current ? ' so far' : ` · goal ${w.goal_met ? 'hit' : 'missed'}`}${w.kcal ? ` · ~${compactValue(w.kcal)} kcal` : ''}`;
  };
  const weeks = a.weeks.slice(-8);
  const label = (w: (typeof weeks)[number]) => (w.current ? 'This wk' : day(w.week_start, { day: 'numeric', month: 'short' }));
  const days = a.daily.slice(-(a.range_days <= 7 ? 7 : 14));
  const tiles = [
    { v: String(a.totals.sessions), l: 'Sessions' },
    { v: mins(a.totals.minutes), l: 'Time trained' },
    { v: a.totals.kcal_estimated ? `~${compactValue(a.totals.kcal_estimated)}` : '0', l: 'kcal · estimated', accent: true },
    { v: `${a.streak.current} / ${a.streak.best}`, l: 'Streak / best' },
  ];
  const maxMix = Math.max(1, ...a.mix.map(m => m.sessions));
  return (
    <>
      <div className="grid grid-cols-2 gap-2">
        {tiles.map(t => (
          <div key={t.l} className="rounded-gm-md bg-surface-sunken p-3">
            <p className={`t-h2 truncate ${t.accent ? 'text-accent-text' : 'text-ink'}`}>{t.v}</p>
            <p className="t-label-sm text-ink-subtle">{t.l}</p>
          </div>
        ))}
      </div>
      <section className="flex flex-col gap-3">
        <SectionHeader label="Weekly goal" meta={`${a.week.target_days} days a week`} />
        <Card>
          <BarChart bars={weeks.map<Bar>(w => ({ key: w.week_start, label: label(w), value: w.active_days, highlight: w.current }))} height={110} unit="active days" showValues detail={b => weekLine(b.key!)} />
        </Card>
      </section>
      <section className="flex flex-col gap-3">
        <SectionHeader label="Estimated burn" meta="kcal per week" />
        <Card className="flex flex-col gap-2">
          <BarChart bars={weeks.map<Bar>(w => ({ key: w.week_start, label: label(w), value: w.kcal, highlight: w.current }))} height={110} unit="kcal" showValues detail={b => weekLine(b.key!)} />
          <Text variant="caption" tone="subtle">
            {a.weight_assumed ? 'Add your weight in Migo setup for a closer estimate (using 70 kg). ' : `Using your weight, ${a.weight_used_kg} kg. `}Sessions without a check-out count as 60 min.
          </Text>
        </Card>
      </section>
      <section className="flex flex-col gap-3">
        <SectionHeader label="Day by day" meta={`last ${days.length} days`} />
        <Card className="flex flex-col gap-2">
          <BarChart
            bars={days.map<Bar>(d => ({ key: d.date, label: days.length > 7 ? day(d.date, { day: 'numeric' }) : day(d.date, { weekday: 'short' }), value: d.kcal, highlight: d.date === a.to }))}
            height={100}
            unit="kcal"
            detail={b => {
              const d = days.find(x => x.date === b.key);
              return `${day(b.key!, { weekday: 'short', day: 'numeric', month: 'short' })} · ${d?.sessions ? `${d.sessions} gym ${d.sessions === 1 ? 'session' : 'sessions'} · ~${Math.round(b.value).toLocaleString('en-IN')} kcal` : 'No gym session'}`;
            }}
            onOpen={b => navigate(`/app/day/${b.key}`)}
            openLabel="View day ›"
          />
          <Text variant="caption" tone="subtle">Tap a day for meals, workouts and activities.</Text>
        </Card>
      </section>
      {a.mix.length ? (
        <section className="flex flex-col gap-3">
          <SectionHeader label="What you trained" />
          <Card className="flex flex-col gap-3">
            {a.mix.map(m => (
              <div key={m.kind} className="flex flex-col gap-1">
                <div className="flex justify-between">
                  <span className="t-subtitle text-ink">{KIND[m.kind] ?? m.kind}</span>
                  <span className="t-caption text-ink-subtle">{m.sessions} {m.sessions === 1 ? 'session' : 'sessions'}</span>
                </div>
                <div className="h-2.5 overflow-hidden rounded-gm-xs bg-surface-sunken">
                  <div className="h-full rounded-gm-xs bg-accent" style={{ width: `${Math.max(4, (m.sessions / maxMix) * 100)}%` }} />
                </div>
              </div>
            ))}
          </Card>
        </section>
      ) : null}
      <section className="flex flex-col gap-3">
        <SectionHeader label="When you train best" />
        <Card className="flex flex-col gap-3">
          <BarChart bars={a.weekdays.map<Bar>(w => ({ key: w.day, label: w.day.slice(0, 2), value: w.sessions, highlight: a.best_days.includes(w.day) }))} height={70} unit="sessions" detail={b => `${b.key}days · ${b.value} ${b.value === 1 ? 'session' : 'sessions'}`} />
          <Text variant="footnote" tone="muted">
            {a.best_days.length && a.best_slot ? `${a.best_days.join(' and ')} are your strongest days, mostly in the ${a.best_slot.toLowerCase()}.` : 'Check in a few times to see your pattern.'}
          </Text>
        </Card>
      </section>
      {a.by_gym.length ? (
        <section className="flex flex-col gap-3">
          <SectionHeader label="By gym" />
          <Card className="flex flex-col gap-2">
            {a.by_gym.map(g => (
              <div key={g.gym_id} className="flex items-center justify-between gap-3">
                <span className="t-subtitle min-w-0 truncate text-ink">{g.name}</span>
                <span className="t-footnote shrink-0 text-ink-muted">{g.sessions} · {g.avg_minutes} min avg</span>
              </div>
            ))}
          </Card>
        </section>
      ) : null}
    </>
  );
}
