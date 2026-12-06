import { useEffect, useRef, useState } from 'react';
import { Check, ChevronRight, MessageCircle, Plus, QrCode, Sparkles, X } from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { http } from '../../api/envelope';
import type { TodayTask } from '../../api/memberHome';
import { useScrollLock } from '../../components/kit';
import { plainTitle } from '../../lib/migo/markdownBlocks';
import { openLog, openTask, setHandleY, taskLook, todayUi, toneBg, useCoins, useTodayTasks } from './today';

// ─── Coins chip (top bar) ─────────────────────────────────────────────────

export function CoinsChip() {
  const q = useCoins();
  if (!q.data) return null;
  return (
    <Link to="/app/coins" aria-label={`Migo Coins: ${q.data.balance}`} className="t-callout hidden h-10 shrink-0 items-center sm:inline-flex gap-1.5 rounded-full bg-accent-soft px-3 text-accent-text">
      <span className="flex h-4 w-4 items-center justify-center rounded-full border-2 border-current">
        <span className="h-1 w-1 rounded-full bg-current" />
      </span>
      {q.data.balance}
    </Link>
  );
}

/** Desktop: opens the Today panel as a right-side drawer. */
export function TodayButton() {
  const { tasks } = useTodayTasks();
  return (
    <button
      type="button"
      onClick={() => todayUi.set({ panelOpen: true })}
      className="t-button-sm relative hidden h-10 shrink-0 items-center gap-2 rounded-full border border-border bg-surface px-4 text-ink hover:bg-surface-sunken lg:inline-flex">
      <Sparkles size={16} className="text-accent-text" aria-hidden />
      Today
      {tasks.length ? <span className="t-label-sm rounded-full bg-accent px-1.5 text-white">{tasks.length}</span> : null}
    </button>
  );
}

// ─── Task row (strip + panel) ─────────────────────────────────────────────

function TaskIcon({ task, size = 36 }: { task: TodayTask; size?: number }) {
  const look = taskLook(task.kind);
  const Icon = look.icon;
  return (
    <span className={`flex shrink-0 items-center justify-center rounded-gm-md ${toneBg[look.tone]}`} style={{ width: size, height: size }}>
      <Icon size={Math.round(size / 2)} aria-hidden />
    </span>
  );
}

// ─── Strip above the tab bar on Home (mobile) ─────────────────────────────

/** Today's tasks above the bottom tab bar on Home (phones): top task, "+N more", tap to open the stack. */
export function TaskStrip() {
  const { tasks, dismiss } = useTodayTasks();
  const [expanded, setOpen] = useState(false);
  const navigate = useNavigate();
  const open = expanded && tasks.length > 0;
  if (!tasks.length) return null;
  const top = tasks[0];
  const go = (t: TodayTask) => openTask(navigate, t) && setOpen(false);
  return (
    <>
      {open ? <div aria-hidden className="fixed inset-0 z-30 bg-overlay md:hidden" onClick={() => setOpen(false)} /> : null}
      <div className="fixed inset-x-0 bottom-[calc(64px+env(safe-area-inset-bottom))] z-30 px-3 pb-2 md:hidden">
        {open ? (
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between px-1">
              <span className="t-h2 text-white">Today · {tasks.length} to do</span>
              <button type="button" onClick={() => setOpen(false)} className="t-button-sm h-9 rounded-gm-sm border border-border-strong bg-surface-raised px-3 text-ink">
                Hide
              </button>
            </div>
            {tasks.slice(0, 4).map(t => {
              const look = taskLook(t.kind);
              return (
                <div key={t.id} className="flex items-center gap-2 rounded-gm-xl border border-border bg-surface p-3">
                  <TaskIcon task={t} />
                  <div className="min-w-0 flex-1">
                    <p className="t-subtitle text-ink">{t.title}</p>
                    {t.body ? <p className="t-caption text-ink-subtle">{t.body}</p> : null}
                  </div>
                  <button type="button" onClick={() => go(t)} aria-label={`${look.cta}: ${t.title}`} className="t-button-sm h-11 shrink-0 rounded-gm-sm bg-accent px-3 text-white">
                    {look.cta}
                  </button>
                  <button type="button" onClick={() => dismiss(t)} aria-label={`Dismiss: ${t.title}`} className="flex h-11 w-9 shrink-0 items-center justify-center rounded-gm-md text-ink-muted">
                    <X size={16} />
                  </button>
                </div>
              );
            })}
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setOpen(true)}
            aria-label={`Today: ${top.title}${tasks.length > 1 ? `, and ${tasks.length - 1} more` : ''}`}
            className="flex w-full items-center gap-3 rounded-gm-xl border border-accent-border bg-signature p-3 text-left">
            <TaskIcon task={top} />
            <span className="min-w-0 flex-1">
              <span className="t-subtitle block truncate text-white">{top.title}</span>
              {top.body ? <span className="t-caption block truncate text-white/55">{top.body}</span> : null}
            </span>
            <span className="t-label-sm text-[#FF8A5B]">{tasks.length > 1 ? `+${tasks.length - 1} more` : 'Open'}</span>
          </button>
        )}
      </div>
    </>
  );
}

// ─── Edge button + panel ──────────────────────────────────────────────────

/** Phones: an orange tab on the right edge (drag it up or down) that opens the Today panel. */
export function EdgeHandle() {
  const { tasks } = useTodayTasks();
  const { handleVisible, handleY } = todayUi.use(s => s);
  const drag = useRef<{ startY: number; moved: boolean } | null>(null);
  const [dy, setDy] = useState(0);
  if (!handleVisible) return null;
  return (
    <button
      type="button"
      aria-label={tasks.length ? `Open Today, ${tasks.length} to do` : 'Open Today'}
      className="fixed right-0 z-30 flex h-[84px] w-[22px] touch-none flex-col items-center justify-center gap-1.5 rounded-l-[10px] bg-accent lg:hidden"
      style={{ top: `calc(${handleY * 100}vh + ${dy}px)` }}
      onPointerDown={e => {
        drag.current = { startY: e.clientY, moved: false };
        (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
      }}
      onPointerMove={e => {
        if (!drag.current) return;
        const d = e.clientY - drag.current.startY;
        if (Math.abs(d) > 6) drag.current.moved = true;
        if (drag.current.moved) setDy(d);
      }}
      onPointerUp={e => {
        const st = drag.current;
        drag.current = null;
        if (st?.moved) {
          setHandleY(handleY + (e.clientY - st.startY) / window.innerHeight);
          setDy(0);
        } else todayUi.set({ panelOpen: true });
      }}>
      <span className="h-[22px] w-[3px] rounded bg-white" />
      {tasks.length ? <span className="t-label-sm text-white">{tasks.length}</span> : null}
    </button>
  );
}

type Rec = { id: string; type: string; title?: string; is_completed?: boolean; structured_data?: { focus?: string; duration?: string | number; exercises?: unknown[] } | null; date_for: string };
const todayIso = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

/** Today: quick actions, Migo's plan, and tasks that tick themselves off once done. */
export function TodayPanel() {
  const open = todayUi.use(s => s.panelOpen);
  const close = () => todayUi.set({ panelOpen: false });
  const navigate = useNavigate();
  const location = useLocation();
  const { tasks, done, dismiss, refetch } = useTodayTasks(open);
  const coinsQ = useCoins(open);
  useScrollLock(open);
  const plans = useQuery({
    queryKey: ['ai', 'recommendations', todayIso()],
    queryFn: () => http.get<Rec[]>('/ai/recommendations', { params: { start_date: todayIso(), end_date: todayIso() } }),
    enabled: open,
  });
  useEffect(() => {
    if (open) refetch();
  }, [open, refetch]);
  useEffect(() => close(), [location.pathname]); // navigating away closes it
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);
  if (!open) return null;
  const workout = (plans.data ?? []).find(r => r.type === 'workout');
  const go = (to: string) => {
    close();
    navigate(to);
  };
  const total = tasks.length + done.length;
  const coins = coinsQ.data;
  return (
    <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label="Today">
      <div aria-hidden className="absolute inset-0 bg-overlay" onClick={close} />
      <aside className="absolute bottom-[calc(72px+env(safe-area-inset-bottom))] right-0 top-[calc(56px+env(safe-area-inset-top))] flex w-[min(340px,calc(100vw-48px))] flex-col overflow-y-auto rounded-l-gm-xxl border border-r-0 border-border bg-surface p-4 shadow-xl lg:bottom-0 lg:top-0 lg:w-[380px] lg:rounded-none">
        <div className="flex items-start justify-between">
          <div>
            <p className="t-label text-ink-subtle">{new Date().toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })}</p>
            <p className="t-h1 text-ink">Today</p>
          </div>
          <button type="button" onClick={close} aria-label="Close Today" className="flex h-10 w-10 items-center justify-center rounded-gm-md bg-surface-raised text-ink-muted">
            <ChevronRight size={18} />
          </button>
        </div>
        <div className="mt-4 grid grid-cols-3 gap-2">
          {[
            { icon: QrCode, label: 'Scan', run: () => go('/app/dashboard?scan=1') },
            { icon: Plus, label: 'Log', run: () => (close(), openLog('meal')) },
            { icon: MessageCircle, label: 'Ask Migo', run: () => go('/app/migo') },
          ].map(a => (
            <button key={a.label} type="button" onClick={a.run} className="t-callout flex min-h-[64px] flex-col items-center justify-center gap-1 rounded-gm-lg border border-border bg-surface-raised text-ink">
              <a.icon size={20} className="text-accent-text" aria-hidden />
              {a.label}
            </button>
          ))}
        </div>
        <button type="button" onClick={() => go('/app/migo-today')} className="mt-4 flex flex-col gap-1 rounded-gm-xl border border-accent-border bg-signature p-3 text-left">
          <span className="t-label-sm text-[#FF8A5B]">Migo plan</span>
          <span className="t-subtitle text-white">{workout ? plainTitle(workout.structured_data?.focus) || plainTitle(workout.title) || 'Today’s workout' : 'Build today’s plan'}</span>
          {workout ? (
            <span className="t-caption text-white/55">
              {[workout.structured_data?.exercises?.length ? `${workout.structured_data.exercises.length} moves` : null, workout.structured_data?.duration ? `${workout.structured_data.duration} min` : null, workout.is_completed ? 'Done' : null]
                .filter(Boolean)
                .join(' · ') || 'Tap to open'}
            </span>
          ) : null}
        </button>
        {coins ? (
          <button type="button" onClick={() => go('/app/coins')} className="mt-3 flex min-h-[44px] items-center justify-between rounded-gm-lg bg-accent-soft px-3 text-left">
            <span className="t-callout text-accent-text">Migo Coins · {coins.balance}</span>
            <span className="t-caption text-ink-muted">{coins.next_reward ? `${coins.open_segments?.length ?? 0} left · next +${coins.next_reward}` : 'All earned today'} ›</span>
          </button>
        ) : null}
        <p className="t-label mt-5 text-ink-subtle">{total ? `Tasks · ${done.length} of ${total} done` : 'Tasks'}</p>
        {!total ? <p className="t-footnote mt-2 text-ink-muted">Nothing for today yet. Migo adds tasks from your streak, plan and passes.</p> : null}
        <ul className="mt-2 flex flex-col">
          {tasks.map(t => {
            const look = taskLook(t.kind);
            return (
              <li key={t.id} className="flex items-center gap-2 border-t border-border py-2.5">
                <span className="h-[22px] w-[22px] shrink-0 rounded-full border-2 border-border-strong" aria-hidden />
                <button type="button" onClick={() => (close(), openTask(navigate, t))} className="min-w-0 flex-1 text-left">
                  <span className="t-subtitle block text-ink">{t.title}</span>
                  {t.body ? <span className="t-caption block text-ink-subtle">{t.body}</span> : null}
                </button>
                <button type="button" onClick={() => (close(), openTask(navigate, t))} aria-label={`${look.cta}: ${t.title}`} className="t-button-sm h-9 shrink-0 rounded-gm-sm bg-accent px-2.5 text-white">
                  {look.cta}
                </button>
                <button type="button" onClick={() => dismiss(t)} aria-label={`Dismiss: ${t.title}`} className="flex h-9 w-8 shrink-0 items-center justify-center text-ink-subtle">
                  <X size={16} />
                </button>
              </li>
            );
          })}
          {done.map(t => (
            <li key={t.id} className="flex items-center gap-2 border-t border-border py-2.5">
              <span className="flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-full bg-success text-white" aria-hidden>
                <Check size={14} />
              </span>
              <span className="t-subtitle min-w-0 flex-1 truncate text-ink-subtle line-through">{t.title}</span>
            </li>
          ))}
        </ul>
        <p className="t-caption mt-4 text-ink-subtle">Tasks tick themselves off once you’ve done them.</p>
      </aside>
    </div>
  );
}
