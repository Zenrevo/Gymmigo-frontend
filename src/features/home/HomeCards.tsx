import { useQuery } from '@tanstack/react-query';
import { Check, Dumbbell, Footprints, Utensils, type LucideIcon } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { BarChart, Card, SectionHeader, compactValue, type Bar } from '../../components/kit';
import { memberHomeApi, type LogKind } from '../../api/memberHome';
import { http } from '../../api/envelope';
import { cellDate, type Cell } from './cellDate';
import { LADDER, openLog, segmentReward, todayKeys, useCoins } from '../today/today';

const fmtDay = (iso: string, opts: Intl.DateTimeFormatOptions) => new Date(`${iso.slice(0, 10)}T00:00:00`).toLocaleDateString('en-IN', opts);

// ─── Today's log ──────────────────────────────────────────────────────────

const KINDS: { kind: LogKind; label: string; icon: LucideIcon }[] = [
  { kind: 'meal', label: 'Meal', icon: Utensils },
  { kind: 'workout', label: 'Workout', icon: Dumbbell },
  { kind: 'activity', label: 'Activity', icon: Footprints },
];

/** Log a meal, workout or activity in one tap; ticks show what's logged today and the next coin reward. */
export function TodayLogCard() {
  const coins = useCoins();
  const navigate = useNavigate();
  const logged = new Set(coins.data?.logged_today ?? []);
  const earned = coins.data?.earned_logs_today ?? 0;
  const next = coins.data?.next_reward ?? LADDER[0];
  return (
    <section className="flex flex-col gap-3">
      <SectionHeader label="Today’s log" meta={coins.data ? `${coins.data.today} coins today` : undefined} onMeta={() => navigate('/app/coins')} />
      <Card className="flex flex-col gap-3">
        <div className="grid grid-cols-3 gap-2">
          {KINDS.map(k => {
            const done = logged.has(k.kind);
            const Icon = done ? Check : k.icon;
            const pays = segmentReward(coins.data, k.kind);
            return (
              <button
                key={k.kind}
                type="button"
                onClick={() => openLog(k.kind)}
                aria-label={`Log a ${k.label.toLowerCase()}${done ? ', logged today' : ''}`}
                className={`flex min-h-[64px] flex-col items-center justify-center gap-1 rounded-gm-lg transition-transform active:scale-[0.97] ${done ? 'bg-success-soft text-success' : 'bg-surface-sunken text-accent-text'}`}>
                <Icon size={20} />
                <span className="t-callout text-ink">{k.label}</span>
                <span className={`t-label-sm ${pays ? 'text-accent-text' : 'text-ink-subtle'}`}>{pays ? `+${pays}` : done ? 'Earned' : '\u00a0'}</span>
              </button>
            );
          })}
        </div>
        <div className="flex items-center gap-3">
          <div className="flex gap-1" aria-hidden>
            {LADDER.map((n, i) => (
              <span key={n} className={`h-1.5 w-[18px] rounded-gm-xs ${i < earned ? 'bg-accent' : 'bg-surface-sunken'}`} />
            ))}
          </div>
          <span className="t-caption text-ink-subtle">{next ? `First log of each kind earns coins · next +${next}` : 'All of today’s coins earned'}</span>
        </div>
      </Card>
    </section>
  );
}

// ─── Gym analytics ────────────────────────────────────────────────────────

function GoalRing({ done, target }: { done: number; target: number }) {
  const r = 30;
  const c = 2 * Math.PI * r;
  const pct = Math.min(1, done / Math.max(1, target));
  return (
    <svg width="76" height="76" viewBox="0 0 76 76" role="img" aria-label={`${done} of ${target} days this week`} className="shrink-0">
      <circle cx="38" cy="38" r={r} fill="none" stroke="var(--color-surface-sunken)" strokeWidth="8" />
      <circle cx="38" cy="38" r={r} fill="none" stroke="var(--color-accent)" strokeWidth="8" strokeLinecap="round" strokeDasharray={`${pct * c} ${c}`} transform="rotate(-90 38 38)" />
      <text x="38" y="43" textAnchor="middle" fill="var(--color-ink)" fontSize="17" fontWeight="700">
        {done}/{target}
      </text>
    </svg>
  );
}

function Stat({ value, label, accent }: { value: string; label: string; accent?: boolean }) {
  return (
    <div className="min-w-0 flex-1 rounded-gm-md bg-surface-sunken p-3">
      <p className={`t-title truncate ${accent ? 'text-accent-text' : 'text-ink'}`}>{value}</p>
      <p className="t-label-sm truncate text-ink-subtle">{label}</p>
    </div>
  );
}

/** One source for every number (30-day analytics, IST days): goal ring, burn, sessions, 4 tappable weeks. */
export function GymAnalyticsCard({ streak }: { streak: number }) {
  const navigate = useNavigate();
  const a = useQuery({ queryKey: todayKeys.analytics('30d'), queryFn: () => memberHomeApi.analytics('30d'), staleTime: 60_000 });
  const week = a.data?.week;
  const done = week?.active_days ?? 0;
  const target = week?.target_days ?? 4;
  const left = Math.max(0, target - done);
  const weeks = (a.data?.weeks ?? []).slice(-4);
  const bars: Bar[] = weeks.map(w => ({ key: w.week_start, label: w.current ? 'This wk' : fmtDay(w.week_start, { day: 'numeric', month: 'short' }), value: w.active_days, highlight: w.current }));
  const kcal = week?.kcal_estimated ?? 0;
  const avg = a.data?.totals.sessions ? a.data.totals.avg_minutes : 0;
  return (
    <section className="flex flex-col gap-3">
      <SectionHeader label="Gym analytics" meta="Details" onMeta={() => navigate('/app/my-analytics')} />
      <Card className="flex flex-col gap-4">
        <div className="flex items-center gap-4">
          <GoalRing done={done} target={target} />
          <div className="min-w-0">
            <p className="t-subtitle text-ink">{left ? `${left} more ${left === 1 ? 'day' : 'days'} to hit your goal` : 'Weekly goal hit'}</p>
            <p className="t-footnote text-ink-muted">{a.data?.best_days?.length ? `You train best on ${a.data.best_days.join(' and ')}.` : 'Keep checking in to see your pattern.'}</p>
          </div>
        </div>
        <div className="flex gap-2">
          <Stat value={week ? (kcal ? `~${compactValue(kcal)}` : '0') : '—'} label="kcal · this wk" accent />
          <Stat value={week ? String(week.sessions) : '—'} label="This week" />
          <Stat value={a.data ? String(a.data.totals.sessions) : '—'} label="Last 30 days" />
        </div>
        {bars.length ? (
          <BarChart
            bars={bars}
            height={90}
            unit="active days"
            ariaLabel="Active days per week"
            detail={b => {
              const w = weeks.find(x => x.week_start === b.key);
              return `${w?.current ? 'This week' : `Week of ${fmtDay(b.key!, { day: 'numeric', month: 'short' })}`} · ${b.value} of ${target} days${w?.kcal ? ` · ~${compactValue(w.kcal)} kcal` : ''}`;
            }}
            onOpen={() => navigate('/app/my-analytics')}
            openLabel="See analytics ›"
          />
        ) : null}
        <p className="t-caption text-ink-subtle">
          Streak {streak} {streak === 1 ? 'day' : 'days'}
          {avg ? ` · ${avg} min a session` : ''} · burn is estimated
        </p>
      </Card>
    </section>
  );
}

// ─── Health (synced from the member's phone or watch) ─────────────────────

type HealthDay = { date: string; steps: number; distance_km: number | null; active_kcal: number; sleep_hours: number | null };
type HealthHistory = { items: HealthDay[]; summary: { days_with_data: number; avg_steps: number | null; avg_sleep_hours: number | null } };

/** Steps for the last 7 days from the member's synced phone/watch; tap a day to open it. Hidden when nothing synced. */
export function HealthCard() {
  const navigate = useNavigate();
  const q = useQuery({ queryKey: ['health', 'history', 7], queryFn: () => http.get<HealthHistory>('/health-data/daily', { params: { days: 7 } }), staleTime: 5 * 60_000 });
  if (!q.data?.summary?.days_with_data) return null;
  const by = new Map(q.data.items.map(i => [i.date.slice(0, 10), i]));
  const now = new Date();
  const bars: Bar[] = Array.from({ length: 7 }, (_, k) => {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (6 - k));
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    return { key, label: k === 6 ? 'Today' : d.toLocaleDateString('en-IN', { weekday: 'short' }), value: by.get(key)?.steps ?? 0, highlight: k === 6 };
  });
  return (
    <section className="flex flex-col gap-3">
      <SectionHeader label="Health & activity" meta="From your phone or watch" />
      <Card className="flex flex-col gap-3">
        <BarChart
          bars={bars}
          height={96}
          unit="steps"
          ariaLabel="Steps in the last 7 days"
          detail={b => {
            const d = by.get(b.key!);
            return [`${fmtDay(b.key!, { weekday: 'short', day: 'numeric', month: 'short' })} · ${Math.round(b.value).toLocaleString('en-IN')} steps`,
              d?.distance_km ? `${d.distance_km.toFixed(1)} km` : null, d?.active_kcal ? `${d.active_kcal} kcal` : null, d?.sleep_hours ? `${d.sleep_hours} h sleep` : null]
              .filter(Boolean)
              .join(' · ');
          }}
          onOpen={b => navigate(`/app/day/${b.key}`)}
          openLabel="View day ›"
        />
        <p className="t-caption text-ink-subtle">
          Avg {q.data.summary.avg_steps?.toLocaleString('en-IN') ?? '—'} steps
          {q.data.summary.avg_sleep_hours ? ` · ${q.data.summary.avg_sleep_hours} h sleep` : ''}
        </p>
      </Card>
    </section>
  );
}

// ─── Grind map (tap a day) ────────────────────────────────────────────────

/** The last 28 days as a grid; tap a day for everything you did that day. */
export function GrindMap({ heatmap }: { heatmap: Cell[] }) {
  const navigate = useNavigate();
  const cells: Cell[] = heatmap.length ? heatmap.slice(-28) : Array.from({ length: 28 }, () => ({ count: 0 }));
  const shade = (n: number) => (n >= 3 ? 'bg-accent' : n === 2 ? 'bg-accent/70' : n === 1 ? 'bg-accent/40' : 'bg-surface-sunken');
  const active = cells.filter(c => (c.count ?? c.intensity ?? 0) > 0).length;
  return (
    <section className="flex flex-col gap-3">
      <SectionHeader label="28-day grind" meta={`${Math.round((active / 28) * 100)}% active`} />
      <Card className="flex flex-col gap-3">
        <div className="grid grid-cols-7 gap-1.5">
          {cells.map((c, i) => {
            const n = Number(c.count ?? c.intensity ?? 0);
            const date = cellDate(cells, i);
            return (
              <button
                key={date}
                type="button"
                onClick={() => navigate(`/app/day/${date}`)}
                aria-label={`${fmtDay(date, { weekday: 'short', day: 'numeric', month: 'short' })}: ${n ? `${n} check-in${n > 1 ? 's' : ''}` : 'rest day'}`}
                className={`aspect-square min-h-[32px] rounded-gm-sm ${shade(Math.min(3, n))} outline-none transition-transform hover:scale-105 focus-visible:ring-2 focus-visible:ring-selection`}
              />
            );
          })}
        </div>
        <p className="t-caption text-ink-subtle">Tap a day to see everything you did</p>
      </Card>
    </section>
  );
}
