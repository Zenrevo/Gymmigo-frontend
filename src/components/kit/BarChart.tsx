import { useState } from 'react';
import { cn } from './cn';
import { compactValue } from './compactValue';

export type Bar = { label: string; value: number; highlight?: boolean; caption?: string; key?: string };

const fullNumber = (v: number) => Math.round(v).toLocaleString('en-IN');

/**
 * Bar chart (app `BarChart`). Tap or click a bar: its full value shows above the chart (never cut off), a line
 * under the chart explains it, and an optional link goes deeper ("View day ›"). Tap again to clear.
 */
export function BarChart({
  bars,
  height = 140,
  className,
  formatValue = fullNumber,
  ariaLabel = 'Bar chart',
  unit,
  showValues = false,
  detail,
  onOpen,
  openLabel = 'View ›',
}: {
  bars: Bar[];
  height?: number;
  className?: string;
  formatValue?: (v: number) => string;
  ariaLabel?: string;
  unit?: string;
  showValues?: boolean;
  detail?: (bar: Bar) => string;
  onOpen?: (bar: Bar) => void;
  openLabel?: string;
}) {
  const [sel, setSel] = useState<number | null>(null);
  const max = Math.max(1, ...bars.map(b => b.value));
  const picked = sel !== null ? bars[sel] : null;
  const full = (b: Bar) => `${formatValue(b.value)}${unit ? ` ${unit}` : ''}`;
  const n = bars.length || 1;
  const centre = sel !== null ? ((sel + 0.5) / n) * 100 : 0;
  const shift = sel === 0 ? '0%' : sel === n - 1 ? '-100%' : '-50%';
  const left = sel === 0 ? 0 : sel === n - 1 ? 100 : centre;

  return (
    <figure className={cn('w-full', className)} aria-label={ariaLabel}>
      <div className="relative pt-7">
        {picked ? (
          <span
            className="t-label-sm pointer-events-none absolute top-0 z-10 whitespace-nowrap rounded-gm-xs bg-ink px-2 py-1 text-background"
            style={{ left: `${left}%`, transform: `translateX(${shift})` }}>
            {formatValue(picked.value)}
          </span>
        ) : null}
        <div className="flex items-end gap-1.5" style={{ height }}>
          {bars.map((b, i) => {
            const h = b.value > 0 ? Math.max(4, (b.value / max) * (height - (showValues ? 16 : 0))) : 3;
            const isSel = sel === i;
            const active = isSel || (sel === null && b.highlight);
            return (
              <button
                type="button"
                key={b.key ?? `${b.label}-${i}`}
                onClick={() => setSel(p => (p === i ? null : i))}
                aria-pressed={isSel}
                aria-label={`${b.label}: ${full(b)}`}
                className={cn(
                  'group relative flex h-full min-w-0 flex-1 flex-col items-center justify-end rounded-gm-sm outline-none focus-visible:ring-2 focus-visible:ring-selection',
                  isSel && 'bg-surface-sunken',
                )}>
                {showValues && !isSel ? <span className="t-label-sm mb-1 max-w-full truncate text-ink-subtle">{compactValue(b.value)}</span> : null}
                <span
                  className={cn('w-full rounded-t-gm-sm transition-[height] duration-500', isSel ? 'bg-accent' : active ? 'bg-ink' : 'bg-border-strong group-hover:bg-ink-subtle')}
                  style={{ height: h }}
                />
              </button>
            );
          })}
        </div>
      </div>
      <figcaption className="mt-2 flex gap-1.5">
        {bars.map((b, i) => (
          <span key={b.key ?? `${b.label}-${i}`} className={cn('t-label-sm min-w-0 flex-1 truncate text-center', sel === i || b.highlight ? 'text-ink' : 'text-ink-subtle')}>
            {b.label}
          </span>
        ))}
      </figcaption>
      {picked ? (
        <div className="mt-2 flex items-center gap-3" aria-live="polite">
          <p className="t-footnote min-w-0 flex-1 text-ink">{detail ? detail(picked) : `${picked.label} · ${full(picked)}`}</p>
          {onOpen ? (
            <button type="button" className="t-button-sm shrink-0 text-accent-text hover:underline" onClick={() => onOpen(picked)}>
              {openLabel}
            </button>
          ) : null}
        </div>
      ) : null}
    </figure>
  );
}
