import { type FormEvent, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import { motion } from 'framer-motion';
import { ArrowRight, CalendarCheck, CheckCircle2, Gift, Phone, Share2, Sparkles, Trophy, UserPlus } from 'lucide-react';
import api, { getApiErrorMessage } from '../../utils/api';
import PageLoader from '../../components/PageLoader';
import BrandLogo from '../../components/BrandLogo';
import heroImage from '../../assets/brand/premium-hero.jpg';

type PublicFitCardData = {
  member: { name: string; avatar_url?: string | null; city?: string | null };
  gym: { id: string; name: string; logo_url?: string | null; city?: string | null };
  fitcard?: { title?: string; total_check_ins?: number };
  share?: { invite_code: string; share_url: string; qr_payload: string } | null;
  trial_offer?: { headline: string; description: string; invite_code: string };
};

const getInitials = (value?: string | null) => {
  const words = (value || 'GM').trim().split(/\s+/).filter(Boolean);
  return words.slice(0, 2).map((w) => w[0]).join('').toUpperCase();
};

/** Public Invite Card (/fitcard/:inviteCode: a member invites a friend for a trial at their gym) and the public
 *  Fitness Card profile (/fitness-card/:cardCode). */
const PublicFitCard = () => {
  const { inviteCode = '', cardCode = '' } = useParams();
  const publicCode = cardCode || inviteCode;
  const isFitnessCardRoute = Boolean(cardCode);
  const [card, setCard] = useState<PublicFitCardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [form, setForm] = useState({ full_name: '', phone: '', email: '' });

  useEffect(() => {
    const fetchCard = async () => {
      setLoading(true);
      setError('');
      try {
        const res = await api.get(isFitnessCardRoute ? `/fitcard/fitness-card/${publicCode}` : `/fitcard/fitcard/${publicCode}`);
        const data = res.data?.data;
        setCard(data ? { ...data, gym: data.gym || { id: '', name: 'Gymmigo Fitness Card', logo_url: null, city: data.member?.city || null } } : null);
      } catch (err) {
        setError(getApiErrorMessage(err));
      } finally {
        setLoading(false);
      }
    };
    if (publicCode) fetchCard();
  }, [isFitnessCardRoute, publicCode]);

  const submitLead = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitting(true);
    setError('');
    setSuccess('');
    try {
      await api.post(`/fitcard/referrals/${inviteCode}/leads`, { full_name: form.full_name, phone: form.phone, email: form.email || undefined });
      setSuccess('Trial request sent. The gym team will contact you soon.');
      setForm({ full_name: '', phone: '', email: '' });
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <PageLoader fullScreen message="Opening FitCard..." />;

  if (!card) {
    return (
      <main className="min-h-screen px-5 py-16 text-ink">
        <div className="mx-auto max-w-xl rounded-lg border border-border bg-surface/55 p-8 text-center backdrop-blur-xl">
          <Trophy size={42} className="mx-auto text-primary" />
          <h1 className="mt-5 text-3xl font-black tracking-tight">FitCard unavailable</h1>
          <p className="mt-3 text-sm font-semibold text-ink-subtle">{error || 'This invite link is no longer active.'}</p>
          <Link to="/" className="btn-primary mt-6 inline-flex items-center gap-2">Go to Gymmigo <ArrowRight size={16} /></Link>
        </div>
      </main>
    );
  }

  if (isFitnessCardRoute) {
    return <PublicFitnessCardProfile card={card} cardCode={publicCode} />;
  }

  const invitePayload = card.share?.qr_payload || card.share?.share_url || window.location.href;

  return (
    <main className="min-h-screen text-ink">
      <div className="mx-auto max-w-6xl space-y-6 px-4 py-5 sm:px-6 sm:py-8">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <Link to="/"><BrandLogo size={44} /></Link>
          <span className="rounded-full border border-primary/30 bg-primary/10 px-4 py-2 text-[10px] font-black uppercase tracking-widest text-primary">
            FitCard invite
          </span>
        </header>

        <section className="relative overflow-hidden rounded-2xl border border-border bg-surface-sunken shadow-2xl">
          <img src={heroImage} alt="" className="absolute inset-0 h-full w-full object-cover opacity-50" />
          <div className="absolute inset-0 bg-[linear-gradient(90deg,#131315_0%,rgba(15,23,42,0.92)_42%,rgba(15,23,42,0.55)_100%)]" />
          <div className="relative grid gap-6 p-5 sm:p-8 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start">
            <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="space-y-5">
              <div className="inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/15 px-3 py-1.5 text-xs font-black uppercase text-primary">
                <Sparkles size={14} /> Free trial invite
              </div>
              <div>
                <p className="text-[10px] font-black uppercase tracking-[0.35em] text-ink-subtle">{card.gym.name}{card.gym.city ? ` · ${card.gym.city}` : ''}</p>
                <h1 className="mt-2 text-3xl font-black leading-tight text-ink sm:text-5xl">Train with {card.member.name}</h1>
                <p className="mt-3 max-w-2xl text-sm font-semibold leading-6 text-ink-subtle">
                  {card.trial_offer?.headline || `${card.member.name} invited you for a free trial workout.`}
                </p>
              </div>
            </motion.div>

            <motion.div initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} className="rounded-lg border border-border bg-surface/75 p-4 backdrop-blur-xl">
              <div className="flex items-center gap-3">
                <GymLogo src={card.gym.logo_url} name={card.gym.name} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-black text-ink">{card.gym.name}</p>
                  <p className="text-xs font-bold text-ink-subtle">{card.member.name}&apos;s FitCard</p>
                </div>
              </div>
              <div className="mt-4 flex items-center gap-3 rounded-lg border border-border bg-surface-sunken/45 p-3">
                <CalendarCheck className="text-primary" size={20} />
                <div>
                  <p className="text-[10px] font-black uppercase text-ink-subtle/70">Check-ins at this gym</p>
                  <p className="text-xl font-black text-ink">{card.fitcard?.total_check_ins ?? 0}</p>
                </div>
              </div>
            </motion.div>
          </div>
        </section>

        <section className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
          <div className="space-y-6">
            <section className="rounded-lg border border-border bg-surface/55 p-5 backdrop-blur-xl sm:p-6">
              <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
                <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-border bg-surface-sunken/35">
                  {card.member.avatar_url ? <img src={card.member.avatar_url} alt="" className="h-full w-full object-cover" />
                    : <span className="text-2xl font-black text-primary">{getInitials(card.member.name)}</span>}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-[10px] font-black uppercase tracking-widest text-ink-subtle/70">Member</p>
                  <h2 className="mt-1 text-2xl font-black text-ink">{card.member.name}</h2>
                  <p className="mt-1 text-sm font-semibold text-ink-subtle">Trains at {card.gym.name}{card.member.city ? ` · ${card.member.city}` : ''}</p>
                </div>
              </div>
            </section>

            <section className="rounded-lg border border-border bg-surface/55 p-5 backdrop-blur-xl">
              <div className="grid gap-4 sm:grid-cols-[auto_1fr] sm:items-center">
                <div className="mx-auto rounded-xl border border-border bg-white p-3">
                  <QRCodeSVG value={invitePayload} size={108} fgColor="#131315" />
                </div>
                <div>
                  <p className="text-[10px] font-black uppercase tracking-widest text-ink-subtle/70">Scan to join</p>
                  <p className="mt-1 text-lg font-black">{card.member.name}&apos;s invite</p>
                  <p className="mt-2 text-sm font-semibold text-ink-subtle">{card.trial_offer?.description}</p>
                  {card.share?.share_url && <p className="mt-2 truncate text-xs font-bold text-primary/80">{card.share.share_url}</p>}
                </div>
              </div>
            </section>
          </div>

          <div className="space-y-6">
            <section className="rounded-lg border border-border bg-surface/55 p-6 backdrop-blur-xl sm:p-8 lg:sticky lg:top-6">
              <div className="flex items-center gap-3">
                <UserPlus className="text-primary" size={22} />
                <div>
                  <h2 className="text-2xl font-black tracking-tight">Claim your trial workout</h2>
                  <p className="mt-1 text-sm font-semibold text-ink-subtle">Share your contact and the gym team will follow up.</p>
                </div>
              </div>
              <form onSubmit={submitLead} className="mt-6 space-y-4">
                <Field label="Name" value={form.full_name} onChange={(v) => setForm((c) => ({ ...c, full_name: v }))} required placeholder="Your full name" />
                <Field label="Phone" value={form.phone} onChange={(v) => setForm((c) => ({ ...c, phone: v }))} required placeholder="+91..." />
                <Field label="Email" value={form.email} onChange={(v) => setForm((c) => ({ ...c, email: v }))} type="email" placeholder="Optional" />
                {error && <p className="rounded-2xl border border-red-500/20 bg-red-500/10 px-4 py-3 text-sm font-semibold text-red-200">{error}</p>}
                {success && (
                  <p className="flex items-center gap-2 rounded-2xl border border-emerald-500/20 bg-emerald-500/10 px-4 py-3 text-sm font-semibold text-emerald-200">
                    <CheckCircle2 size={16} /> {success}
                  </p>
                )}
                <button disabled={submitting} className="btn-primary flex w-full items-center justify-center gap-2 disabled:opacity-60">
                  <Phone size={16} /> {submitting ? 'Sending...' : 'Claim free trial'}
                </button>
              </form>
              <div className="mt-6 rounded-xl border border-primary/20 bg-primary/10 p-4">
                <div className="flex items-center gap-2 text-primary">
                  <Gift size={16} />
                  <p className="text-xs font-black uppercase tracking-widest">Why join</p>
                </div>
                <p className="mt-2 text-sm font-semibold leading-6 text-ink-subtle">
                  Book trainers, track workouts and runs, and get a Migo coach that plans your week, all with your gym membership.
                </p>
              </div>
            </section>
          </div>
        </section>
      </div>
    </main>
  );
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- API payload is untyped here
const PublicFitnessCardProfile = ({ card, cardCode }: { card: any; cardCode: string }) => {
  const fitnessId = String(card?.share?.card_code || card?.fitness_card?.card_code || cardCode || '').toUpperCase();
  const qrPayload = card?.share?.qr_payload || `gymmigo:fitness-card:${fitnessId}`;
  const shareUrl = card?.share?.share_url || `${window.location.origin}/fitness-card/${fitnessId}`;
  const memberName = card?.member?.name || 'Gymmigo Member';

  return (
    <main className="min-h-screen overflow-hidden bg-surface-sunken text-ink">
      <div className="mx-auto max-w-5xl px-4 py-5 sm:px-6 sm:py-8">
        <header className="flex items-center justify-between gap-4">
          <Link to="/">
            <BrandLogo size={44} />
          </Link>
          <span className="rounded-full border border-cyan-300/20 bg-cyan-300/10 px-4 py-2 text-[10px] font-black uppercase tracking-widest text-cyan-200">
            Fitness Card
          </span>
        </header>

        <section className="relative mt-8 overflow-hidden rounded-2xl border border-cyan-300/15 bg-surface-sunken/70 p-5 shadow-2xl shadow-cyan-950/30 sm:p-8">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_18%_0%,rgba(34,211,238,0.18),transparent_34%),radial-gradient(circle_at_82%_12%,rgba(255,87,34,0.18),transparent_35%)]" />
          <div className="relative grid gap-8 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-center">
            <div className="space-y-6">
              <div className="inline-flex items-center gap-2 rounded-full border border-primary/25 bg-primary/10 px-3 py-1.5 text-[10px] font-black uppercase tracking-widest text-primary">
                <Sparkles size={13} /> Holographic member identity
              </div>
              <div>
                <h1 className="text-4xl font-display font-black tracking-tight sm:text-6xl">{memberName}</h1>
                <p className="mt-3 max-w-2xl text-sm font-semibold leading-6 text-ink-subtle">
                  Permanent Gymmigo Fitness Card with a six-character Fitness ID, transformations and trainer-verified achievements.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <Metric label="Fitness ID" value={fitnessId || 'PENDING'} />
                <Metric label="Check-ins" value={card?.fitcard?.total_check_ins ?? 0} />
              </div>

              <div className="flex flex-col gap-3 sm:flex-row">
                <a
                  href={shareUrl}
                  className="btn-primary inline-flex items-center justify-center gap-2"
                >
                  <Share2 size={16} /> Share Card
                </a>
                <Link
                  to="/"
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-border bg-white/[0.05] px-5 py-3 text-xs font-black uppercase tracking-widest text-ink-muted transition hover:border-primary/30 hover:text-ink"
                >
                  Join Gymmigo <ArrowRight size={16} />
                </Link>
              </div>
            </div>

            <div className="relative mx-auto w-full max-w-[360px] rounded-[28px] border border-cyan-200/20 bg-gradient-to-br from-background via-[#1B1B1D] to-background p-5 shadow-2xl shadow-cyan-500/20">
              <div className="absolute inset-0 rounded-[28px] bg-gradient-to-tr from-primary/25 via-cyan-400/15 to-fuchsia-400/10 opacity-80" />
              <div className="relative flex aspect-[1.58/1] flex-col justify-between">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-[8px] font-black uppercase tracking-[0.24em] text-ink-subtle">Fitness Card</p>
                    <p className="mt-1 text-sm font-black tracking-widest">GYMMIGO CORE</p>
                  </div>
                </div>

                <div>
                  <p className="text-2xl font-black uppercase tracking-tight">{memberName}</p>
                  <p className="mt-1 text-xs font-black uppercase tracking-widest text-cyan-100/75">Fitness ID {fitnessId}</p>
                </div>

                <div className="flex items-end justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <div className="flex h-11 w-11 items-center justify-center overflow-hidden rounded-full border border-border bg-white/10">
                      {card?.member?.avatar_url ? (
                        <img src={card.member.avatar_url} alt="" className="h-full w-full object-cover" />
                      ) : (
                        <span className="text-sm font-black text-primary">{getInitials(memberName)}</span>
                      )}
                    </div>
                    <div>
                      <p className="text-[9px] font-black uppercase tracking-widest text-ink-subtle">Verified</p>
                      <p className="text-xs font-black text-emerald-200">Active profile</p>
                    </div>
                  </div>
                  <div className="rounded-xl bg-white p-2">
                    <QRCodeSVG value={qrPayload} size={44} fgColor="#131315" />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
};

const GymLogo = ({ src, name }: { src?: string | null; name: string }) => {
  const [failed, setFailed] = useState(false);
  return (
    <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-border bg-surface-sunken/45 p-1">
      {src && !failed ? (
        <img src={src} alt={`${name} logo`} className="h-full w-full object-contain" onError={() => setFailed(true)} />
      ) : (
        <span className="text-sm font-black text-primary">{getInitials(name)}</span>
      )}
    </div>
  );
};

const Metric = ({ label, value }: { label: string; value: number | string }) => (
  <div className="rounded-xl border border-border bg-surface-sunken/35 p-3">
    <p className="text-[9px] font-black uppercase tracking-widest text-ink-subtle/70">{label}</p>
    <p className="mt-1 text-xl font-black">{value}</p>
  </div>
);

const Field = ({
  label,
  value,
  onChange,
  required,
  placeholder,
  type = 'text',
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  required?: boolean;
  placeholder?: string;
  type?: string;
}) => (
  <label className="block">
    <span className="text-[10px] font-black uppercase tracking-widest text-ink-subtle/70">{label}</span>
    <input
      type={type}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      required={required}
      minLength={required ? 2 : undefined}
      placeholder={placeholder}
      className="mt-2 w-full rounded-2xl border border-border bg-surface-sunken/55 px-4 py-3 text-sm font-bold text-ink outline-none transition placeholder:text-ink-subtle/70 focus:border-primary/50"
    />
  </label>
);

export default PublicFitCard;
