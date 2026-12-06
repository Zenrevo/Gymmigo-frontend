import { useQuery } from '@tanstack/react-query';
import { Dumbbell, Footprints, Trash2, Utensils, type LucideIcon } from 'lucide-react';
import { useParams } from 'react-router-dom';
import { AppBar, Badge, Button, Card, ErrorState, PageHeader, SectionHeader, Skeleton, Text, compactValue, confirmDialog, useToast } from '../../components/kit';
import { memberHomeApi, type DayDetail, type DayItem, type LogKind } from '../../api/memberHome';
import { getApiErrorMessage } from '../../utils/api';
import { openLog, todayKeys, useRefreshAfterLog } from '../../features/today/today';
import { plainTitle } from '../../lib/migo/markdownBlocks';

const SOURCE: Record<string, string> = { you: 'You logged', checkin: 'Gym', run: 'GPS', recommendation: 'Migo plan', program: 'Program' };
const GROUPS: { kind: LogKind; label: string; icon: LucideIcon; empty: string }[] = [
  { kind: 'meal', label: 'Meals', icon: Utensils, empty: 'No meals logged.' },
  { kind: 'workout', label: 'Workouts & gym', icon: Dumbbell, empty: 'No workouts or gym sessions.' },
  { kind: 'activity', label: 'Activities', icon: Footprints, empty: 'No activities.' },
];

/** One day in full (from the grind map and charts): meals, workouts, activities, Migo plan, health and coins. */
export default function DayPage() {
  const { date = '' } = useParams();
  const q = useQuery({ queryKey: todayKeys.day(date), queryFn: () => memberHomeApi.day(date), enabled: /^\d{4}-\d{2}-\d{2}$/.test(date), refetchOnMount: 'always', refetchOnWindowFocus: 'always' });
  const title = /^\d{4}-\d{2}-\d{2}$/.test(date) ? new Date(`${date}T00:00:00`).toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'short' }) : 'Day';
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-6">
      <AppBar caption="YOUR DAY" backTo="/app/dashboard" />
      <PageHeader title={title} subtitle={q.data?.is_today ? 'Today so far' : 'Everything you did this day'} />
      {q.isLoading ? (
        <Skeleton className="h-72" />
      ) : q.isError || !q.data ? (
        <ErrorState title="Couldn’t load this day" onRetry={() => q.refetch()} />
      ) : (
        <Body d={q.data} date={date} />
      )}
    </div>
  );
}

function Body({ d, date }: { d: DayDetail; date: string }) {
  const tiles = [
    { label: 'kcal burned · est.', value: d.totals.kcal_burned_estimated ? `~${compactValue(d.totals.kcal_burned_estimated)}` : '—', accent: true },
    { label: 'Active min', value: d.totals.active_minutes ? String(d.totals.active_minutes) : '—' },
    { label: 'Steps', value: d.health?.steps ? compactValue(d.health.steps) : '—' },
    { label: 'Sleep', value: d.health?.sleep_hours ? `${d.health.sleep_hours} h` : '—' },
    { label: 'kcal eaten', value: d.totals.kcal_eaten ? compactValue(d.totals.kcal_eaten) : '—' },
    { label: 'Migo Coins', value: d.coins ? `+${d.coins}` : '0', accent: !!d.coins },
  ];
  return (
    <>
      <div className="grid grid-cols-3 gap-2">
        {tiles.map(t => (
          <div key={t.label} className="min-w-0 rounded-gm-md bg-surface-sunken p-3">
            <p className={`t-title truncate ${t.accent ? 'text-accent-text' : 'text-ink'}`}>{t.value}</p>
            <p className="t-label-sm truncate text-ink-subtle">{t.label}</p>
          </div>
        ))}
      </div>
      {d.plans.length ? (
        <section className="flex flex-col gap-3">
          <SectionHeader label="Migo plan" />
          <Card className="flex flex-col gap-2">
            {d.plans.map(p => (
              <div key={p.id} className="flex items-center gap-3">
                <span className="t-subtitle min-w-0 flex-1 truncate text-ink">{plainTitle(p.title) || (p.type === 'diet' ? 'Diet plan' : 'Workout plan')}</span>
                <Badge label={p.done ? 'Done' : d.is_today ? 'To do' : 'Missed'} tone={p.done ? 'success' : d.is_today ? 'neutral' : 'danger'} />
              </div>
            ))}
          </Card>
        </section>
      ) : null}
      {GROUPS.map(g => (
        <Group key={g.kind} {...g} items={d.items.filter(i => i.kind === g.kind)} date={date} canLog={d.can_log} />
      ))}
      {d.can_log ? <Button label="Add a log for this day" variant="secondary" onClick={() => openLog('meal', date)} /> : null}
      {d.tasks_done.length ? <Text variant="caption" tone="subtle">Tasks done: {d.tasks_done.join(' · ')}</Text> : null}
    </>
  );
}

function Group({ kind, label, icon: Icon, empty, items, date, canLog }: { kind: LogKind; label: string; icon: LucideIcon; empty: string; items: DayItem[]; date: string; canLog: boolean }) {
  const refresh = useRefreshAfterLog();
  const toast = useToast();
  const remove = async (i: DayItem) => {
    const ok = await confirmDialog({ title: 'Delete this log?', message: i.coins ? `You’ll lose the ${i.coins} coins it earned.` : undefined, confirmLabel: 'Delete', tone: 'danger' });
    if (!ok) return;
    try {
      await memberHomeApi.deleteLog(i.log_id!);
      await refresh();
      toast({ tone: 'success', title: 'Log deleted' });
    } catch (e) {
      toast({ tone: 'danger', title: 'Couldn’t delete the log', message: getApiErrorMessage(e) });
    }
  };
  return (
    <section className="flex flex-col gap-3">
      <SectionHeader label={label} meta={canLog ? 'Add' : undefined} onMeta={() => openLog(kind, date)} />
      <Card className="flex flex-col divide-y divide-border">
        {items.length ? (
          items.map((i, n) => (
            <div key={`${i.at}-${n}`} className="flex items-center gap-3 py-2.5">
              <Icon size={16} className="shrink-0 text-ink-subtle" aria-hidden />
              <span className="t-label-sm w-14 shrink-0 text-ink-subtle">{new Date(i.at).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}</span>
              <div className="min-w-0 flex-1">
                <p className="t-subtitle text-ink">{i.title}</p>
                <p className="t-caption text-ink-subtle">
                  {[SOURCE[i.source] ?? 'Gymmigo', i.subtitle, i.kcal_burned ? `~${i.kcal_burned} kcal` : null, i.coins ? `+${i.coins} coins` : null].filter(Boolean).join(' · ')}
                </p>
              </div>
              {i.editable && i.log_id ? (
                <button type="button" onClick={() => remove(i)} aria-label={`Delete ${i.title}`} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-gm-md text-ink-muted hover:bg-surface-sunken">
                  <Trash2 size={16} />
                </button>
              ) : null}
            </div>
          ))
        ) : (
          <Text variant="footnote" tone="muted">{empty}</Text>
        )}
      </Card>
    </section>
  );
}
