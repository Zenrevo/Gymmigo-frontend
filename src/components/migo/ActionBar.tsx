import { BarChart3, Building2, CalendarDays, CalendarPlus, Dumbbell, Footprints, IndianRupee, QrCode, RefreshCw, Sparkles, UserRound, Utensils, Wallet, type LucideIcon } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import type { MigoAction } from '../../api/ai';
import { openLog } from '../../features/today/today';
import { runAction } from './runAction';

const ICONS: Record<string, LucideIcon> = {
  open_gym: Building2, renew: RefreshCw, pay_dues: IndianRupee, open_trainer: UserRound, book_trainer: UserRound,
  log_meal: Utensils, log_workout: Dumbbell, log_activity: Footprints, start_plan: Dumbbell, build_plan: Sparkles,
  add_to_calendar: CalendarPlus, open_day: CalendarDays, open_analytics: BarChart3, check_in: QrCode, open_coins: Wallet,
};

/** Buttons under a Migo reply: each does what Migo suggested (logging opens the sheet prefilled, for you to confirm). */
export function ActionBar({ actions, onSay }: { actions: MigoAction[]; onSay: (text: string) => void }) {
  const navigate = useNavigate();
  if (!actions.length) return null;
  return (
    <div className="flex flex-col gap-1.5">
      {actions.map((a, i) => {
        const Icon = ICONS[a.type] ?? Sparkles;
        return (
          <button
            key={`${a.type}-${i}`}
            type="button"
            onClick={() => runAction(a, { navigate, openLog, say: onSay })}
            className="flex h-11 items-center gap-2.5 rounded-gm-lg border border-accent-border bg-surface px-3 text-left transition-colors hover:bg-surface-sunken active:scale-[0.99]">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-gm-md bg-accent-soft text-accent-text">
              <Icon size={16} aria-hidden />
            </span>
            <span className="t-button-sm min-w-0 flex-1 truncate text-ink">{a.label}</span>
          </button>
        );
      })}
    </div>
  );
}

/** Follow-ups under the latest reply; tapping one sends it. */
export function QuickReplies({ replies, onPick, disabled }: { replies: string[]; onPick: (text: string) => void; disabled?: boolean }) {
  if (!replies.length) return null;
  return (
    <div className="flex flex-wrap gap-1.5 pl-11" aria-label="Suggested replies">
      {replies.map(r => (
        <button key={r} type="button" disabled={disabled} onClick={() => onPick(r)} className="t-callout min-h-[36px] rounded-gm-sm border border-border-strong bg-surface px-3 py-1.5 text-ink hover:bg-surface-sunken disabled:opacity-50">
          {r}
        </button>
      ))}
    </div>
  );
}
