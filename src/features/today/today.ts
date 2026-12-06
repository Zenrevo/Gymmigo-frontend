import { useCallback } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CalendarClock, Dumbbell, Flame, IndianRupee, Moon, Salad, Sparkles, Target, Utensils, type LucideIcon } from 'lucide-react';
import { memberHomeApi, type LogKind, type TodayTask, type TodayTasks } from '../../api/memberHome';
import { createStore, safeStorage } from './store';

export const todayKeys = {
  tasks: ['member', 'today-tasks'] as const,
  analytics: (r: string) => ['member', 'analytics', r] as const,
  coins: ['member', 'coins'] as const,
  day: (d: string) => ['member', 'day', d] as const,
};

// ─── Log sheet (one for the whole member site) ────────────────────────────

export type LogPrefill = Partial<Record<'mealType' | 'items' | 'kcal' | 'protein' | 'type' | 'minutes' | 'where' | 'intensity' | 'distance' | 'note', string>>;
export const logSheet = createStore<{ open: boolean; kind: LogKind; date?: string; prefill?: LogPrefill }>({ open: false, kind: 'meal' });
export const openLog = (kind: LogKind = 'meal', date?: string, prefill?: LogPrefill) => logSheet.set({ open: true, kind, date, prefill });

// ─── Today panel + edge button ────────────────────────────────────────────

const HANDLE_KEY = 'gymmigo_today_handle';
const saved = (() => {
  try {
    return JSON.parse(safeStorage.get(HANDLE_KEY) || '{}') as { visible?: boolean; y?: number };
  } catch {
    return {};
  }
})();
export const todayUi = createStore({ panelOpen: false, handleVisible: saved.visible ?? true, handleY: saved.y ?? 0.42 });
todayUi.subscribe(() => {
  const s = todayUi.get();
  safeStorage.set(HANDLE_KEY, JSON.stringify({ visible: s.handleVisible, y: s.handleY }));
});
export const setHandleY = (y: number) => todayUi.set({ handleY: Math.min(0.8, Math.max(0.12, y)) });

// ─── Data ─────────────────────────────────────────────────────────────────

/** Today's tasks. They tick themselves off on the server when done; dismiss updates the list at once. */
export function useTodayTasks(enabled = true) {
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: todayKeys.tasks,
    queryFn: memberHomeApi.tasks,
    enabled,
    staleTime: 30_000,
    refetchOnWindowFocus: true,
    refetchInterval: enabled ? 60_000 : false,
  });
  const m = useMutation({
    mutationFn: (task: TodayTask) => memberHomeApi.setTask(task.id, 'dismissed'),
    onMutate: async task => {
      await qc.cancelQueries({ queryKey: todayKeys.tasks });
      const prev = qc.getQueryData<TodayTasks>(todayKeys.tasks);
      if (prev) {
        const tasks = prev.tasks.filter(t => t.id !== task.id);
        qc.setQueryData<TodayTasks>(todayKeys.tasks, { ...prev, tasks, counts: { ...prev.counts, open: tasks.length, total: tasks.length + prev.done.length } });
      }
      return { prev };
    },
    onError: (_e, _t, ctx) => ctx?.prev && qc.setQueryData(todayKeys.tasks, ctx.prev),
  });
  return { tasks: q.data?.tasks ?? [], done: q.data?.done ?? [], refetch: q.refetch, isLoading: q.isLoading, dismiss: (t: TodayTask) => m.mutate(t) };
}

export function useCoins(enabled = true) {
  return useQuery({ queryKey: todayKeys.coins, queryFn: memberHomeApi.coins, enabled, staleTime: 30_000 });
}

/** After a log changes: coins, tasks, day pages and analytics refresh. */
export function useRefreshAfterLog() {
  const qc = useQueryClient();
  return useCallback(
    () =>
      Promise.all([
        qc.invalidateQueries({ queryKey: todayKeys.coins }),
        qc.invalidateQueries({ queryKey: todayKeys.tasks }),
        qc.invalidateQueries({ queryKey: ['member', 'day'] }),
        qc.invalidateQueries({ queryKey: ['member', 'analytics'] }),
      ]),
    [qc],
  );
}

/** True when a Migo reply saved or changed the member's logs (day pages, coins and analytics must refresh). */
export function migoChangedLogs(changed?: string[] | null): boolean {
  return Array.isArray(changed) && changed.includes('logs');
}

/** One reward per segment (meal, workout, activity) a day: the first earned pays 10, the second 8, the third 5. */
export const LADDER = [10, 8, 5];

/** What a log of `kind` earns right now (0 when that segment already earned today). */
export function segmentReward(c: { next_reward: number; open_segments?: LogKind[]; earned_segments?: LogKind[] } | undefined, kind: LogKind): number {
  if (!c) return 0;
  if (c.earned_segments?.includes(kind)) return 0;
  if (c.open_segments && !c.open_segments.includes(kind)) return 0;
  return c.next_reward;
}

// ─── Where things go (app screen names → website routes) ──────────────────

/** The backend and Migo speak in app screen names; this maps them to website URLs. Null: handled in place (log sheet). */
export function routeFor(screen: string, params: Record<string, string | number | undefined> = {}): string | null {
  const id = (v: unknown) => encodeURIComponent(String(v ?? ''));
  switch (screen) {
    case 'CheckInScanner':
      return '/app/dashboard?scan=1';
    case 'GymProfile':
      return params.gymId ? `/app/gyms/${id(params.gymId)}` : '/app/discovery';
    case 'GymJourney':
      return '/app/memberships';
    case 'MigoSetup':
      return '/app/migo?tab=personalization';
    case 'MigoToday':
      return params.tab ? `/app/migo-today?tab=${id(params.tab)}` : '/app/migo-today';
    case 'GymAnalytics':
      return '/app/my-analytics';
    case 'DayDetail':
      return params.date ? `/app/day/${id(params.date)}` : null;
    case 'Coins':
      return '/app/coins';
    case 'TrainerProfile':
      return params.trainerId ? `/app/trainers/${id(params.trainerId)}` : null;
    case 'TrainerBook':
      return params.trainerId ? `/app/trainers/${id(params.trainerId)}?book=1${params.pkgId ? `&pkg=${id(params.pkgId)}` : ''}` : null;
    case 'Home':
      return '/app/dashboard';
    default:
      return null;
  }
}

/** Opens what a task asks for. Nobody ticks a task by hand: it ticks itself once done. */
export function openTask(navigate: (to: string) => void, task: TodayTask): boolean {
  const a = task.action;
  if (!a?.screen) return false;
  if (a.screen === 'Log') {
    openLog((a.params?.kind as LogKind) ?? 'meal');
    return true;
  }
  const to = routeFor(a.screen, a.params ?? {});
  if (!to) return false;
  navigate(to);
  return true;
}

type Tone = 'accent' | 'info' | 'warning' | 'success';
export function taskLook(kind: string): { icon: LucideIcon; tone: Tone; cta: string } {
  switch (kind) {
    case 'streak_risk':
      return { icon: Flame, tone: 'accent', cta: 'Scan' };
    case 'renew':
      return { icon: CalendarClock, tone: 'warning', cta: 'Renew' };
    case 'dues':
      return { icon: IndianRupee, tone: 'warning', cta: 'Pay' };
    case 'migo_setup':
      return { icon: Sparkles, tone: 'accent', cta: 'Set up' };
    case 'plan_build':
      return { icon: Sparkles, tone: 'accent', cta: 'Build' };
    case 'plan_start':
      return { icon: Dumbbell, tone: 'accent', cta: 'Start' };
    case 'week_goal':
      return { icon: Target, tone: 'info', cta: 'View' };
    case 'recovery':
      return { icon: Moon, tone: 'info', cta: 'Log' };
    case 'log_today':
      return { icon: Utensils, tone: 'accent', cta: 'Log' };
    case 'protein':
      return { icon: Salad, tone: 'success', cta: 'Log meal' };
    default:
      return { icon: Sparkles, tone: 'info', cta: 'Open' };
  }
}

export const toneBg: Record<Tone, string> = { accent: 'bg-accent-soft text-accent-text', info: 'bg-info-soft text-info', warning: 'bg-warning-soft text-warning', success: 'bg-success-soft text-success' };
