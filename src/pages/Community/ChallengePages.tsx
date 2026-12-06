import { useEffect, useState } from 'react';
import { Check, MoreHorizontal, Share2, Trophy } from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { communityApi, type ChallengeDetail, type Metric } from '../../api/community';
import { OfficialMark } from '../../components/community/Cards';
import { SafetySheet, type SafetyTarget } from '../../components/community/SafetySheet';
import { AppBar, Avatar, Badge, Button, Card, Chip, cn, DateField, ErrorState, SectionHeader, Skeleton, Text, TextArea, TextField, useToast } from '../../components/kit';
import { communityKeys, patchRef } from '../../features/community/hooks';
import { compact, METRIC_LABEL, progressPct } from '../../features/community/logic';
import { getApiErrorMessage } from '../../utils/api';

function Ring({ pct, label, sub }: { pct: number; label: string; sub: string }) {
  const r = 66;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative flex h-[148px] w-[148px] items-center justify-center" role="img" aria-label={`${label} ${sub}`}>
      <svg width="148" height="148" viewBox="0 0 148 148" className="absolute inset-0">
        <circle cx="74" cy="74" r={r} fill="none" stroke="var(--color-surface-sunken)" strokeWidth="12" />
        <circle cx="74" cy="74" r={r} fill="none" stroke="var(--color-accent)" strokeWidth="12" strokeLinecap="round" strokeDasharray={`${pct * c} ${c}`} transform="rotate(-90 74 74)" className="transition-[stroke-dasharray] duration-700" />
      </svg>
      <span className="flex flex-col items-center">
        <span className="t-metric text-ink">{label}</span>
        <span className="t-caption text-ink-muted">{sub}</span>
      </span>
    </div>
  );
}

/** One challenge: my progress ring (fills itself), leaderboard, Join / Leave / I did it today. */
export function ChallengePage() {
  const { challengeId = '' } = useParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [menu, setMenu] = useState<SafetyTarget | null>(null);
  const q = useQuery({ queryKey: communityKeys.challenge(challengeId), queryFn: () => communityApi.challenge(challengeId) });
  const c = q.data;
  useEffect(() => {
    if (c?.just_completed) toast({ tone: 'success', title: 'Challenge complete! 🏆', message: '+20 Migo Coins. Share it with your crew.' });
  }, [c?.just_completed, toast]);

  const act = async (fn: () => Promise<unknown>, ok?: string) => {
    setBusy(true);
    try {
      await fn();
      const next: ChallengeDetail = await communityApi.challenge(challengeId);
      qc.setQueryData(communityKeys.challenge(challengeId), next);
      patchRef(qc, next);
      qc.invalidateQueries({ queryKey: ['community', 'challenges'] });
      if (ok) toast({ tone: 'success', title: ok });
    } catch (e) {
      toast({ tone: 'error', title: 'Couldn’t update', message: getApiErrorMessage(e) });
    } finally {
      setBusy(false);
    }
  };
  const share = async () => {
    if (!c) return;
    const url = `${window.location.origin}/app/community/c/${c.id}`;
    if (navigator.share) await navigator.share({ title: c.title, text: `Join my challenge “${c.title}” on Gymmigo`, url }).catch(() => undefined);
    else {
      await navigator.clipboard?.writeText(url);
      toast({ tone: 'success', title: 'Link copied' });
    }
  };

  if (q.isError) return <div className="mx-auto max-w-[640px]"><AppBar caption="Challenge" backTo="/app/community/challenges" /><ErrorState title="This challenge isn’t available" onRetry={() => q.refetch()} /></div>;
  if (!c) return <div className="mx-auto flex max-w-[640px] flex-col gap-4"><AppBar caption="Challenge" backTo="/app/community/challenges" /><Skeleton className="h-60" rounded="xl" /></div>;
  const pct = progressPct(c);
  const open = c.state !== 'ended' && c.state !== 'cancelled';

  return (
    <div className="mx-auto flex w-full max-w-[640px] flex-col gap-5 pb-28 md:pb-6">
      <AppBar
        caption="Challenge"
        onBack={() => navigate(-1)}
        right={
          <div className="flex gap-1">
            <button type="button" onClick={share} aria-label="Share challenge" className="flex h-10 w-10 items-center justify-center rounded-full hover:bg-surface-sunken"><Share2 size={18} /></button>
            {!c.is_creator ? (
              <button type="button" aria-label="More" onClick={() => setMenu({ type: 'challenge', id: c.id, userId: c.creator.user_id, userName: c.creator.name })} className="flex h-10 w-10 items-center justify-center rounded-full hover:bg-surface-sunken">
                <MoreHorizontal size={18} />
              </button>
            ) : null}
          </div>
        }
      />
      <div className="flex flex-col gap-1">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="t-label text-accent-text">{METRIC_LABEL[c.metric]}</span>
          {c.official ? <OfficialMark /> : null}
          {c.state === 'upcoming' ? <Badge label={`Starts ${c.starts_on}`} tone="info" /> : c.state === 'live' ? <Badge label={`${c.days_left} day${c.days_left === 1 ? '' : 's'} left`} tone="accent" /> : <Badge label="Ended" />}
        </div>
        <h1 className="t-display break-words text-ink">{c.title}</h1>
        <Text variant="footnote" tone="muted">By {c.creator.name} · {c.participants} taking part · {c.starts_on} → {c.ends_on}</Text>
      </div>
      <Card className="flex flex-col items-center gap-3 py-6 text-center">
        {c.joined ? (
          <>
            <Ring pct={pct} label={c.completed ? '🏆' : compact(c.my_progress ?? 0)} sub={`of ${compact(c.target)} ${c.unit}`} />
            <Text variant="callout" tone="muted">{c.completed ? 'Completed! +20 Migo Coins' : c.metric === 'custom' ? 'Tick each day you do it.' : 'Fills itself from your check-ins, logs, runs and steps.'}</Text>
          </>
        ) : (
          <>
            <p className="t-metric text-ink">{compact(c.target)} <span className="t-title">{c.unit}</span></p>
            <Text variant="callout" tone="muted">Join and your progress counts automatically. Finish to earn 20 Migo Coins.</Text>
          </>
        )}
      </Card>
      {c.description ? <Text className="whitespace-pre-line">{c.description}</Text> : null}
      <section className="flex flex-col">
        <SectionHeader label="Leaderboard" meta={c.leaderboard.my_rank ? `You’re #${c.leaderboard.my_rank}` : undefined} />
        {c.leaderboard.items.map(r => (
          <div key={r.user_id} className="flex min-h-11 items-center gap-3">
            <span className={cn('t-subtitle w-6 text-center', r.rank <= 3 ? 'text-accent-text' : 'text-ink-subtle')}>{r.rank}</span>
            <Avatar name={r.name} src={r.avatar_url} size={36} />
            <span className={cn('t-callout min-w-0 flex-1 truncate text-ink', r.is_me && 'font-bold')}>{r.name}{r.is_me ? ' (you)' : ''}</span>
            <span className={cn('t-callout', r.completed ? 'text-accent-text' : 'text-ink-muted')}>{r.completed ? '🏆 ' : ''}{compact(r.progress)}</span>
          </div>
        ))}
      </section>
      {c.joined && open && !c.completed && !c.is_creator ? <Button label="Leave challenge" variant="ghost" onClick={() => act(() => communityApi.leaveChallenge(challengeId), 'You left the challenge')} /> : null}
      {open || c.completed ? (
        <div className="fixed inset-x-0 bottom-[calc(64px+env(safe-area-inset-bottom))] z-20 border-t border-border bg-background px-4 py-3 md:static md:border-0 md:bg-transparent md:p-0">
          {!c.joined && open ? (
            <Button label="Join challenge" loading={busy} fullWidth onClick={() => act(() => communityApi.joinChallenge(challengeId), 'You’re in!')} />
          ) : c.metric === 'custom' && c.state === 'live' && !c.completed ? (
            <Button label={c.ticked_today ? 'Done today ✓ (tap to undo)' : 'I did it today'} icon={c.ticked_today ? undefined : Check} variant={c.ticked_today ? 'secondary' : 'primary'} loading={busy} fullWidth onClick={() => act(() => communityApi.tick(challengeId))} />
          ) : c.completed ? (
            <Button label="Share my win" icon={Trophy} fullWidth to="/app/community/new?kind=achievement" />
          ) : null}
        </div>
      ) : null}
      <SafetySheet target={menu} onClose={() => setMenu(null)} />
    </div>
  );
}

const METRICS: Metric[] = ['steps', 'checkins', 'workouts', 'active_minutes', 'distance_km', 'logs', 'custom'];
const DEFAULTS: Record<Metric, string> = { steps: '50000', checkins: '12', workouts: '5', active_minutes: '300', distance_km: '25', logs: '14', custom: '7' };
const pad = (n: number) => String(n).padStart(2, '0');
const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/** Start a challenge. */
export function ChallengeFormPage() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const toast = useToast();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [metric, setMetric] = useState<Metric>('steps');
  const [target, setTarget] = useState(DEFAULTS.steps);
  const [startsOn, setStartsOn] = useState(ymd(new Date()));
  const [endsOn, setEndsOn] = useState(ymd(new Date(Date.now() + 6 * 86400000)));
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    if (title.trim().length < 3) return toast({ tone: 'warning', title: 'Give it a title' });
    setBusy(true);
    try {
      const c = await communityApi.createChallenge({ title: title.trim(), description: description.trim(), metric, target: Number(target), starts_on: startsOn, ends_on: endsOn });
      qc.invalidateQueries({ queryKey: communityKeys.all });
      toast({ tone: 'success', title: 'Challenge started', message: 'It’s in the feed. Invite friends to join.' });
      navigate(`/app/community/c/${c.id}`, { replace: true });
    } catch (e) {
      toast({ tone: 'error', title: 'Couldn’t start it', message: getApiErrorMessage(e) });
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="mx-auto flex w-full max-w-[640px] flex-col gap-4 pb-24 md:pb-0">
      <AppBar caption="New challenge" onBack={() => navigate(-1)} />
      <TextField label="Title" placeholder="10k steps every day" value={title} onChange={e => setTitle(e.target.value)} maxLength={120} />
      <div className="flex flex-col gap-2">
        <Text variant="label" tone="subtle">What counts</Text>
        <div className="flex flex-wrap gap-2">
          {METRICS.map(m => (
            <Chip
              key={m}
              label={METRIC_LABEL[m]}
              selected={metric === m}
              onClick={() => {
                setMetric(m);
                setTarget(DEFAULTS[m]);
              }}
            />
          ))}
        </div>
        <Text variant="caption" tone="subtle">
          {metric === 'custom' ? 'Everyone taps “I did it today”. Good for habits like stretching or no sugar.' : 'Counts automatically from check-ins, logs, runs and synced steps.'}
        </Text>
      </div>
      <TextField label="Target" inputMode="decimal" value={target} onChange={e => setTarget(e.target.value.replace(/[^\d.]/g, '').slice(0, 9))} helper={`Total ${METRIC_LABEL[metric].toLowerCase()} over the whole challenge`} />
      <div className="grid grid-cols-2 gap-3">
        <DateField label="Starts" value={startsOn} onChange={setStartsOn} min={ymd(new Date())} />
        <DateField label="Ends" value={endsOn} onChange={setEndsOn} min={startsOn} />
      </div>
      <TextArea label="Rules or motivation" optional value={description} onChange={e => setDescription(e.target.value)} rows={3} maxLength={2000} />
      <Text variant="footnote" tone="muted">Everyone who finishes earns 20 Migo Coins.</Text>
      <div className="fixed inset-x-0 bottom-[calc(64px+env(safe-area-inset-bottom))] z-20 border-t border-border bg-background px-4 py-3 md:static md:border-0 md:bg-transparent md:p-0">
        <Button label="Start challenge" loading={busy} onClick={submit} fullWidth />
      </div>
    </div>
  );
}
