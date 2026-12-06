import { Award, BadgeCheck, Building2, CalendarCheck, Dumbbell, Flame, Footprints, MapPin, Route, Star, TrendingUp, type LucideIcon } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { Avatar } from '../kit';
import { categoryLabel } from '../../features/community/logic';
import {
  compact,
  countLabel,
  handleText,
  memberSinceText,
  roleLine,
  SOCIAL_STYLE,
  themeOf,
  type SocialAccount,
  type UniversalCard,
} from '../../features/fitcard/universalCard';

const BADGE_ICON: Record<string, LucideIcon> = {
  dumbbell: Dumbbell,
  flame: Flame,
  footprints: Footprints,
  route: Route,
  'badge-check': BadgeCheck,
  'trending-up': TrendingUp,
  'calendar-check': CalendarCheck,
};

/** The app's mark for a social account (brand colour + short letters; no brand logos are shipped). */
export function SocialMark({ provider, size = 22 }: { provider: SocialAccount['provider']; size?: number }) {
  const s = SOCIAL_STYLE[provider];
  return (
    <span
      aria-hidden
      className="inline-flex shrink-0 items-center justify-center rounded-full font-black text-white"
      style={{ background: s.color, width: size, height: size, fontSize: size * 0.42 }}>
      {s.mark}
    </span>
  );
}

/** Instagram / Strava / YouTube… chips that open the profile on that app. */
export function SocialChips({ accounts, className = '', dark = false }: { accounts: SocialAccount[]; className?: string; dark?: boolean }) {
  if (!accounts.length) return null;
  return (
    <div className={`flex flex-wrap gap-2 ${className}`} data-testid="social-chips">
      {accounts.map(a => (
        <a
          key={a.provider}
          href={a.url}
          target="_blank"
          rel="noopener noreferrer nofollow"
          aria-label={`${a.label}: ${handleText(a)}`}
          className={`t-footnote inline-flex max-w-full items-center gap-1.5 rounded-full py-1 pl-1 pr-3 transition-opacity hover:opacity-80 ${
            dark ? 'bg-white/15 text-white' : 'bg-surface-sunken text-ink'
          }`}>
          <SocialMark provider={a.provider} />
          <span className="truncate">{handleText(a)}</span>
        </a>
      ))}
    </div>
  );
}

/** The card itself: always the owner's chosen colour, readable in light and dark mode. */
export function UniversalCardView({ card, compactMode = false }: { card: UniversalCard; compactMode?: boolean }) {
  const t = themeOf(card.fitness_card.theme);
  const p = card.person;
  const since = memberSinceText(p.member_since);
  const place = [card.home_gym?.name, p.city].filter(Boolean).join(' · ');
  const extra =
    p.role === 'trainer' && card.trainer
      ? [
          { key: 'clients', label: 'Clients trained', value: compact(card.trainer.clients) },
          ...(card.trainer.rating ? [{ key: 'rating', label: `Rating (${card.trainer.rating_count})`, value: `${card.trainer.rating.toFixed(1)}★` }] : []),
        ]
      : p.role === 'gym_owner' && card.gyms.length
        ? [{ key: 'gyms', label: card.gyms.length === 1 ? 'Gym' : 'Gyms', value: String(card.gyms.length) }]
        : [];
  const stats = [...extra, ...card.stats].slice(0, compactMode ? 4 : 6);
  return (
    <article
      data-testid="universal-card"
      data-theme={card.fitness_card.theme}
      className="relative overflow-hidden rounded-[28px] p-5 text-white shadow-2xl sm:p-6"
      style={{ background: `linear-gradient(150deg, ${t.from} 0%, ${t.via} 58%, ${t.to} 100%)` }}>
      <div aria-hidden className="pointer-events-none absolute -right-20 -top-24 h-64 w-64 rounded-full bg-white/15 blur-3xl" />
      <div className="relative flex items-center justify-between gap-3">
        <span className="text-[13px] font-black tracking-[0.2em]">GYMMIGO</span>
        <span className="text-[10px] font-bold uppercase tracking-[0.18em]" style={{ color: t.accent }}>
          Universal Fitness Card
        </span>
      </div>

      <div className="relative mt-5 flex items-center gap-4">
        <Avatar name={p.name} src={p.avatar_url} size={compactMode ? 64 : 76} ring={t.accent} />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <h2 className="truncate text-[22px] font-extrabold leading-tight">{p.name}</h2>
            {p.phone_verified ? <BadgeCheck size={18} style={{ color: t.accent }} aria-label="Verified phone" /> : null}
          </div>
          {p.username ? <p className="truncate text-sm font-semibold text-white/80">@{p.username}</p> : null}
          <p className="mt-0.5 truncate text-xs font-semibold" style={{ color: t.accent }}>
            {roleLine(card, categoryLabel)}
          </p>
        </div>
      </div>

      {place || since ? (
        <div className="relative mt-3 flex flex-wrap gap-x-3 gap-y-1 text-xs font-semibold text-white/80">
          {place ? (
            <span className="inline-flex min-w-0 items-center gap-1">
              {card.home_gym ? <Building2 size={13} aria-hidden /> : <MapPin size={13} aria-hidden />}
              <span className="truncate">{place}</span>
            </span>
          ) : null}
          {since ? <span>{since}</span> : null}
        </div>
      ) : null}

      {!compactMode && p.bio ? <p className="relative mt-3 whitespace-pre-line text-sm text-white/90">{p.bio}</p> : null}

      {stats.length ? (
        <div className="relative mt-4 grid grid-cols-2 gap-2" data-testid="card-stats">
          {stats.map(s => (
            <div key={s.key} className="min-w-0 rounded-2xl bg-black/25 px-3 py-2.5" aria-label={`${s.label}: ${s.value}`}>
              <p className="truncate text-lg font-extrabold">{s.value}</p>
              <p className="truncate text-[10px] font-bold uppercase tracking-wider text-white/70">{s.label}</p>
            </div>
          ))}
        </div>
      ) : null}

      {card.badges.length ? (
        <div className="relative mt-3 flex flex-wrap gap-1.5" data-testid="card-badges">
          {card.badges.slice(0, compactMode ? 4 : 8).map(b => {
            const Icon = BADGE_ICON[b.icon] ?? Award;
            return (
              <span key={b.key} className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-1 text-[11px] font-bold">
                <Icon size={12} aria-hidden /> {b.label}
              </span>
            );
          })}
        </div>
      ) : null}

      {!compactMode ? <SocialChips accounts={card.social.accounts} dark className="relative mt-3" /> : null}

      <div className="relative mt-4 flex items-end justify-between gap-3 rounded-2xl bg-black/30 p-3">
        <div className="min-w-0">
          <p className="text-[10px] font-bold uppercase tracking-widest text-white/70">Fitness ID</p>
          <p className="text-2xl font-black tracking-wider">{card.fitness_card.card_code}</p>
          {card.community ? (
            <p className="mt-0.5 truncate text-xs font-semibold" style={{ color: t.accent }}>
              {countLabel(card.community.followers, 'follower')} · {countLabel(card.community.posts, 'post')}
            </p>
          ) : null}
        </div>
        <span className="shrink-0 rounded-xl bg-white p-1.5">
          <QRCodeSVG value={card.fitness_card.share_url} size={compactMode ? 64 : 76} fgColor="#131315" aria-label="QR code for this card" />
        </span>
      </div>
    </article>
  );
}

/** Below the card on the public page: coach-verified achievements, coaching credentials, gyms owned. */
export function CardDetails({ card }: { card: UniversalCard }) {
  const tr = card.trainer;
  return (
    <div className="flex flex-col gap-4">
      {tr ? (
        <section className="rounded-gm-xl border border-border bg-surface p-4" data-testid="card-trainer">
          <div className="flex items-center gap-2">
            <h3 className="t-title text-ink">Coaching</h3>
            {tr.verified ? <span className="t-caption rounded-full bg-success-soft px-2 py-0.5 text-success">Verified coach</span> : null}
          </div>
          <p className="t-footnote mt-1 text-ink-muted">
            {[tr.experience_years ? `${tr.experience_years} yrs experience` : null, `${compact(tr.clients)} clients`, `${compact(tr.sessions)} sessions`, tr.languages.join(', ') || null]
              .filter(Boolean)
              .join(' · ')}
          </p>
          {tr.specializations.length ? (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {tr.specializations.map(s => (
                <span key={s} className="t-caption rounded-full bg-surface-sunken px-2.5 py-1 text-ink">
                  {s}
                </span>
              ))}
            </div>
          ) : null}
          {tr.certifications.length ? (
            <ul className="mt-3 flex flex-col gap-2">
              {tr.certifications.map(c => (
                <li key={c.name} className="flex items-start gap-2">
                  <Award size={16} className="mt-0.5 shrink-0 text-accent-text" aria-hidden />
                  <span className="min-w-0">
                    <span className="t-body-strong block text-ink">
                      {c.name} {c.verified ? <BadgeCheck size={14} className="inline text-success" aria-label="Verified" /> : null}
                    </span>
                    <span className="t-caption block text-ink-subtle">{[c.issued_by, c.year].filter(Boolean).join(' · ')}</span>
                  </span>
                </li>
              ))}
            </ul>
          ) : null}
        </section>
      ) : null}

      {card.gyms.length ? (
        <section className="rounded-gm-xl border border-border bg-surface p-4" data-testid="card-gyms">
          <h3 className="t-title text-ink">Gyms</h3>
          <ul className="mt-2 flex flex-col divide-y divide-border">
            {card.gyms.map(g => (
              <li key={g.id} className="flex items-center gap-3 py-2.5">
                <Avatar name={g.name} src={g.logo_url} size={40} />
                <span className="min-w-0 flex-1">
                  <span className="t-body-strong flex items-center gap-1 truncate text-ink">
                    {g.name} {g.verified ? <BadgeCheck size={14} className="text-success" aria-label="Verified gym" /> : null}
                  </span>
                  <span className="t-caption block truncate text-ink-subtle">{g.city}</span>
                </span>
                {g.rating ? (
                  <span className="t-callout inline-flex items-center gap-1 text-ink">
                    <Star size={14} className="fill-current text-warning" aria-hidden /> {g.rating.toFixed(1)}
                    <span className="text-ink-subtle">({g.rating_count})</span>
                  </span>
                ) : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {card.achievements.length ? (
        <section className="rounded-gm-xl border border-border bg-surface p-4" data-testid="card-achievements">
          <h3 className="t-title text-ink">Coach-verified achievements</h3>
          <ul className="mt-2 flex flex-col gap-2.5">
            {card.achievements.map(a => (
              <li key={a.id} className="flex items-start gap-2">
                <BadgeCheck size={16} className="mt-0.5 shrink-0 text-success" aria-hidden />
                <span className="min-w-0">
                  <span className="t-body-strong block text-ink">{a.title}</span>
                  <span className="t-caption block text-ink-subtle">
                    {[a.verified_by ? `Verified by ${a.verified_by}` : null, a.gym, a.date ? new Date(a.date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : null]
                      .filter(Boolean)
                      .join(' · ')}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {card.social.links.length ? (
        <section className="rounded-gm-xl border border-border bg-surface p-4">
          <h3 className="t-title text-ink">Links</h3>
          <ul className="mt-2 flex flex-col gap-1.5">
            {card.social.links.map(l => (
              <li key={l.url}>
                <a href={l.url} target="_blank" rel="noopener noreferrer nofollow" className="t-callout text-accent-text hover:underline">
                  {l.title || l.url}
                </a>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
