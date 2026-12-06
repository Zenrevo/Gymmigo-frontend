import { Dumbbell, Users } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { cn } from '../kit';
import { rememberMode, type AppMode } from '../../features/community/mode';

/** "Fitness | Community" pill in the top bar. Community has its own navigation (sidebar and bottom bar). */
export function ModeSwitch({ mode, className }: { mode: AppMode; className?: string }) {
  const navigate = useNavigate();
  const go = (m: AppMode) => {
    if (m === mode) return;
    rememberMode(m);
    navigate(m === 'community' ? '/app/community' : '/app/dashboard');
  };
  const seg = (m: AppMode, label: string, Icon: typeof Users) => (
    <button
      type="button"
      role="tab"
      aria-selected={mode === m}
      aria-label={label}
      onClick={() => go(m)}
      className={cn(
        't-caption inline-flex h-8 items-center gap-1.5 rounded-full px-3 font-bold transition-colors',
        mode === m ? 'bg-accent text-on-accent' : 'text-ink-muted hover:text-ink',
      )}>
      <Icon size={14} aria-hidden />
      <span className={cn(mode === m ? '' : 'hidden sm:inline')}>{label}</span>
    </button>
  );
  return (
    <div role="tablist" aria-label="App mode" className={cn('inline-flex shrink-0 items-center rounded-full border border-border bg-surface-raised p-[3px]', className)}>
      {seg('fitness', 'Fitness', Dumbbell)}
      {seg('community', 'Community', Users)}
    </div>
  );
}
