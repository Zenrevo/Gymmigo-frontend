/** Universal Fitness Card: one card per person (member, trainer, gym owner) joining their fitness profile and their
 *  social presence. Types for GET/PATCH /fitcard/fitness-card/{me|code}, card colours, section names and the rows the
 *  shareable Story image is drawn from. Pure, unit-tested (src/features/fitcard/__tests__). */

export type CardTheme = 'ember' | 'ocean' | 'forest' | 'midnight' | 'gold';
export type CardSection = 'bio' | 'city' | 'stats' | 'gym' | 'badges' | 'achievements' | 'social' | 'community' | 'trainer' | 'gyms';
export type CardRole = 'member' | 'trainer' | 'gym_owner';
export type SocialProvider = 'instagram' | 'strava' | 'youtube' | 'x' | 'threads' | 'facebook' | 'linkedin';

export type SocialAccount = { provider: SocialProvider; label: string; handle: string; url: string };
export type CardStat = { key: string; label: string; value: string };
export type CardBadge = { key: string; label: string; icon: string };
export type CardGym = { id: string; name: string; city?: string | null; logo_url?: string | null; verified: boolean; rating?: number | null; rating_count?: number };

export type UniversalCard = {
  fitness_card: {
    card_code: string;
    share_url: string;
    qr_payload: string;
    view_count: number;
    share_text: string;
    whatsapp_url: string;
    theme: CardTheme;
  };
  person: {
    user_id: string;
    name: string;
    username: string | null;
    avatar_url: string | null;
    category: string | null;
    pronouns: string | null;
    bio: string | null;
    city: string | null;
    member_since: string | null;
    role: CardRole;
    roles: string[];
    phone_verified: boolean;
  };
  stats: CardStat[];
  badges: CardBadge[];
  home_gym: CardGym | null;
  achievements: { id: string; title: string; kind: string | null; date: string | null; verified_by: string | null; gym: string | null }[];
  trainer: {
    trainer_id: string;
    verified: boolean;
    experience_years: number | null;
    specializations: string[];
    certifications: { name: string; issued_by: string | null; year: number | null; verified: boolean }[];
    rating: number | null;
    rating_count: number;
    clients: number;
    sessions: number;
    languages: string[];
  } | null;
  gyms: CardGym[];
  social: { accounts: SocialAccount[]; links: { title: string; url: string }[] };
  community: { username: string | null; followers: number; following: number; posts: number; is_private: boolean; path: string } | null;
  is_owner: boolean;
  /** Owner only. */
  settings?: {
    show: Record<CardSection, boolean>;
    theme: CardTheme;
    sections: CardSection[];
    themes: CardTheme[];
    social_handles: Partial<Record<SocialProvider, string>>;
    providers: { provider: SocialProvider; label: string }[];
  };
  hidden?: CardSection[];
};

export type CardPatch = { show?: Partial<Record<CardSection, boolean>>; theme?: CardTheme; social_handles?: Partial<Record<SocialProvider, string>> };

/** Card colours: gradient stops, the accent used for labels, and the name shown in the picker. */
export const CARD_THEMES: Record<CardTheme, { label: string; from: string; via: string; to: string; accent: string }> = {
  ember: { label: 'Ember', from: '#2A0F06', via: '#7A2410', to: '#FF5722', accent: '#FFB59A' },
  ocean: { label: 'Ocean', from: '#041726', via: '#0B4A6F', to: '#1FA2D6', accent: '#9ADFFF' },
  forest: { label: 'Forest', from: '#06180F', via: '#145233', to: '#2FA36B', accent: '#A6F0C6' },
  midnight: { label: 'Midnight', from: '#0B0B12', via: '#24203F', to: '#5B4BC4', accent: '#C9C0FF' },
  gold: { label: 'Gold', from: '#1A1205', via: '#6B4A0E', to: '#D9A21B', accent: '#FFE3A1' },
};
export const themeOf = (t?: string | null) => CARD_THEMES[(t as CardTheme) in CARD_THEMES ? (t as CardTheme) : 'ember'];

export const SECTION_LABEL: Record<CardSection, { title: string; hint: string }> = {
  bio: { title: 'Bio', hint: 'Your Community bio' },
  city: { title: 'City', hint: 'Where you train' },
  stats: { title: 'Training stats', hint: 'Streak, sessions, runs (verified)' },
  gym: { title: 'Home gym', hint: 'Your active membership' },
  badges: { title: 'Badges', hint: 'Earned from your real data' },
  achievements: { title: 'Coach-verified achievements', hint: 'Signed off by your trainer' },
  social: { title: 'Social accounts', hint: 'Instagram, Strava, YouTube…' },
  community: { title: 'Community', hint: 'Followers, following and posts' },
  trainer: { title: 'Coaching credentials', hint: 'Certifications, specialities, clients' },
  gyms: { title: 'My gyms', hint: 'Gyms you own, with ratings' },
};

/** Sections that only apply to some people: trainers see "trainer", owners see "gyms". */
export function sectionsFor(roles: string[] | undefined): CardSection[] {
  const all = Object.keys(SECTION_LABEL) as CardSection[];
  const r = new Set(roles ?? []);
  return all.filter(s => (s === 'trainer' ? r.has('trainer') : s === 'gyms' ? r.has('gym_owner') : true));
}

export const ROLE_LABEL: Record<CardRole, string> = { member: 'Member', trainer: 'Coach', gym_owner: 'Gym owner' };

/** Brand colour and a short mark for each app (no brand logos are shipped). */
export const SOCIAL_STYLE: Record<SocialProvider, { mark: string; color: string; placeholder: string }> = {
  instagram: { mark: 'IG', color: '#E1306C', placeholder: '@yourname or instagram.com/yourname' },
  strava: { mark: 'St', color: '#FC4C02', placeholder: 'Athlete ID or strava.com/athletes/…' },
  youtube: { mark: 'YT', color: '#FF0033', placeholder: '@channel' },
  x: { mark: 'X', color: '#111111', placeholder: '@handle' },
  threads: { mark: '@', color: '#222222', placeholder: '@yourname' },
  facebook: { mark: 'f', color: '#1877F2', placeholder: 'facebook.com/yourname' },
  linkedin: { mark: 'in', color: '#0A66C2', placeholder: 'linkedin.com/in/yourname' },
};
export const PROVIDERS = Object.keys(SOCIAL_STYLE) as SocialProvider[];

/** "@priya.lifts" for most apps; Strava shows the athlete ID as is. */
export const handleText = (a: Pick<SocialAccount, 'provider' | 'handle'>) => (a.provider === 'strava' || a.provider === 'facebook' || a.provider === 'linkedin' ? a.handle : `@${a.handle}`);

export const compact = (n: number) => (n >= 1_000_000 ? `${(n / 1_000_000).toFixed(1)}M` : n >= 1000 ? `${(n / 1000).toFixed(n >= 10_000 ? 0 : 1)}k` : String(n));

/** "1 follower", "1.5k followers". */
export const countLabel = (n: number, one: string, many = `${one}s`) => `${compact(n)} ${n === 1 ? one : many}`;

export function memberSinceText(iso?: string | null): string | null {
  if (!iso) return null;
  const d = new Date(`${iso.slice(0, 10)}T00:00:00`);
  if (Number.isNaN(d.getTime())) return null;
  return `Since ${d.toLocaleDateString('en-IN', { month: 'short', year: 'numeric' })}`;
}

/** One line under the name: role, category, pronouns. */
export function roleLine(card: Pick<UniversalCard, 'person'>, categoryLabel: (c?: string | null) => string | null | undefined): string {
  const p = card.person;
  return [ROLE_LABEL[p.role] ?? 'Member', categoryLabel(p.category), p.pronouns].filter(Boolean).join(' · ');
}

/** Only the handles that changed (an empty string removes that app), so a save never rewrites the others. */
export function handlesPatch(saved: Partial<Record<SocialProvider, string>>, draft: Partial<Record<SocialProvider, string>>): Partial<Record<SocialProvider, string>> {
  const out: Partial<Record<SocialProvider, string>> = {};
  for (const p of PROVIDERS) {
    const before = (saved[p] ?? '').trim();
    const after = (draft[p] ?? '').trim();
    if (before !== after) out[p] = after;
  }
  return out;
}

export const sharePageUrl = (card: Pick<UniversalCard, 'fitness_card'>, origin: string) =>
  `${origin.replace(/\/$/, '')}/fitness-card/${card.fitness_card.card_code}`;

// ─── Story image (1080×1920) ──────────────────────────────────────────────

export type ImageModel = {
  theme: (typeof CARD_THEMES)[CardTheme];
  name: string;
  handle: string | null;
  roleLine: string;
  place: string | null;
  stats: CardStat[];
  badges: string[];
  socials: string[];
  community: string | null;
  code: string;
  qr: string;
  footer: string;
};

/** What goes on the shareable image, respecting what the owner made public. At most 4 stats, 4 badges, 3 socials. */
export function imageModel(card: UniversalCard, categoryLabel: (c?: string | null) => string | null | undefined): ImageModel {
  const p = card.person;
  const extra = card.person.role === 'trainer' && card.trainer
    ? [card.trainer.clients ? { key: 'clients', label: 'Clients trained', value: String(card.trainer.clients) } : null,
       card.trainer.rating ? { key: 'rating', label: 'Rating', value: `${card.trainer.rating.toFixed(1)}★` } : null].filter(Boolean) as CardStat[]
    : card.person.role === 'gym_owner' && card.gyms.length
      ? [{ key: 'gyms', label: card.gyms.length === 1 ? 'Gym' : 'Gyms', value: String(card.gyms.length) }]
      : [];
  return {
    theme: themeOf(card.fitness_card.theme),
    name: p.name,
    handle: p.username ? `@${p.username}` : null,
    roleLine: roleLine(card, categoryLabel),
    place: [card.home_gym?.name ?? card.gyms[0]?.name, p.city].filter(Boolean).join(' · ') || null,
    stats: [...extra, ...card.stats].slice(0, 4),
    badges: card.badges.map(b => b.label).slice(0, 4),
    socials: card.social.accounts.slice(0, 3).map(a => `${a.label} ${handleText(a)}`),
    community: card.community ? `${countLabel(card.community.followers, 'follower')} · ${countLabel(card.community.posts, 'post')} on Gymmigo` : null,
    code: card.fitness_card.card_code,
    qr: card.fitness_card.share_url,
    footer: `gymmigo.in/fitness-card/${card.fitness_card.card_code}`,
  };
}

/** Greedy word wrap with a measuring function (canvas measureText in the app, a stub in tests). */
export function wrapText(text: string, maxWidth: number, measure: (s: string) => number, maxLines = 3): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = '';
  for (const w of words) {
    const next = line ? `${line} ${w}` : w;
    if (measure(next) <= maxWidth || !line) {
      line = next;
    } else {
      lines.push(line);
      line = w;
    }
  }
  if (line) lines.push(line);
  if (lines.length > maxLines) {
    const kept = lines.slice(0, maxLines);
    let last = kept[maxLines - 1];
    while (last.length > 1 && measure(`${last}…`) > maxWidth) last = last.slice(0, -1);
    kept[maxLines - 1] = `${last.trimEnd()}…`;
    return kept;
  }
  return lines;
}
