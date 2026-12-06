import { ArrowRight, Building2, Dumbbell, Smartphone, UserRound } from 'lucide-react';
import { cn } from '../kit/cn';

const inr = (n: number) => `₹${n.toLocaleString('en-IN')}`;

/** Member payment → Gymmigo fee → gym payout, for the pricing example. */
export function MoneyFlow({ amount, fee, net, className }: { amount: number; fee: [number, number]; net: [number, number]; className?: string }) {
  const steps = [
    { icon: Smartphone, label: 'Member pays online', value: inr(amount) },
    { icon: ArrowRight, label: 'Gymmigo fee (3–4%)', value: `${inr(fee[0])}–${inr(fee[1])}`, muted: true },
    { icon: Building2, label: 'Paid out to your bank', value: `${inr(net[0])}–${inr(net[1])}`, strong: true },
  ];
  return (
    <ol className={cn('grid gap-2', className)} aria-label="How an online payment reaches your gym">
      {steps.map(s => (
        <li key={s.label} className={cn('flex items-center gap-3 rounded-2xl border px-4 py-3', s.strong ? 'border-accent bg-accent-soft' : 'border-border bg-background')}>
          <span className={cn('grid h-9 w-9 shrink-0 place-items-center rounded-full', s.muted ? 'bg-surface-sunken text-ink-subtle' : 'bg-ink text-background')}>
            <s.icon size={17} aria-hidden />
          </span>
          <span className="flex-1 text-[14px] text-ink-muted">{s.label}</span>
          <span className={cn('font-display text-[17px] font-bold tabular-nums', s.strong ? 'text-accent-text' : 'text-ink')}>{s.value}</span>
        </li>
      ))}
    </ol>
  );
}

/** The three sides of Gymmigo and what connects them. */
export function RoleMap({ className }: { className?: string }) {
  const roles = [
    { icon: Building2, title: 'Gym owners', body: 'Memberships, billing, check-ins, staff and payouts', href: '/gym-owners' },
    { icon: UserRound, title: 'Members', body: 'Join, check in, train, run, Migo and community', href: '/members' },
    { icon: Dumbbell, title: 'Trainers', body: 'Packages, bookings, clients and payouts', href: '/trainers' },
  ];
  return (
    <div className={cn('grid gap-4 md:grid-cols-3', className)}>
      {roles.map(r => (
        <a key={r.title} href={r.href} className="group rounded-3xl border border-border bg-surface p-7 transition-colors hover:border-ink">
          <span className="grid h-12 w-12 place-items-center rounded-2xl bg-accent-soft text-accent-text">
            <r.icon size={22} aria-hidden />
          </span>
          <h3 className="mt-6 text-[20px] font-semibold tracking-[-0.01em]">{r.title}</h3>
          <p className="mt-2 text-[15px] leading-6 text-ink-subtle">{r.body}</p>
          <span className="mt-5 inline-flex items-center gap-1.5 text-[14px] font-semibold text-ink">
            See how <ArrowRight size={15} className="transition-transform group-hover:translate-x-0.5" aria-hidden />
          </span>
        </a>
      ))}
    </div>
  );
}
