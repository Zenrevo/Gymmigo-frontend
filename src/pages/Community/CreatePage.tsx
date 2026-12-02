import { useEffect, useRef, useState } from 'react';
import { Award, CalendarDays, Camera, Footprints, ImagePlus, Target, Trophy, X } from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { communityApi, type Achievement, type NewPost, type Visibility } from '../../api/community';
import { AppBar, Button, Chip, cn, DateField, Text, TextArea, TextField, useToast } from '../../components/kit';
import { communityKeys } from '../../features/community/hooks';
import { draftError, MAX_IMAGES, toMedia } from '../../features/community/logic';
import { describe, uploadAll, type LocalMedia } from '../../features/community/upload';
import { getApiErrorMessage } from '../../utils/api';

type Kind = NewPost['kind'];
const KINDS: { key: Kind | 'challenge' | 'event' | 'group_run'; label: string; icon: typeof Trophy }[] = [
  { key: 'post', label: 'Post', icon: ImagePlus },
  { key: 'transformation', label: 'Transformation', icon: Camera },
  { key: 'achievement', label: 'Achievement', icon: Trophy },
  { key: 'challenge', label: 'Challenge', icon: Target },
  { key: 'event', label: 'Event', icon: CalendarDays },
  { key: 'group_run', label: 'Group run', icon: Footprints },
];

/** Create a post (photos or one video), a before/after transformation, or share an achievement. */
export default function CreatePage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const qc = useQueryClient();
  const toast = useToast();
  const fileInput = useRef<HTMLInputElement>(null);
  const initial = (params.get('kind') as Kind) || 'post';
  const [kind, setKind] = useState<Kind>(['post', 'transformation', 'achievement'].includes(initial) ? initial : 'post');
  const [text, setText] = useState('');
  const [items, setItems] = useState<LocalMedia[]>([]);
  const [dates, setDates] = useState<string[]>(['', '']);
  const [visibility, setVisibility] = useState<Visibility | null>(null);
  const [weeks, setWeeks] = useState('');
  const [kg, setKg] = useState('');
  const [achievement, setAchievement] = useState<Achievement | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const achievements = useQuery({ queryKey: communityKeys.achievements, queryFn: communityApi.achievements, enabled: kind === 'achievement' });
  useEffect(() => () => items.forEach(i => URL.revokeObjectURL(i.preview)), [items]);

  const vis: Visibility = visibility ?? (kind === 'transformation' ? 'followers' : 'public');
  const error = draftError(kind, text, items) ?? (kind === 'achievement' && !achievement ? 'Pick the achievement to share.' : null);
  const max = kind === 'transformation' ? 2 : MAX_IMAGES;

  const choose = (k: (typeof KINDS)[number]['key']) => {
    if (k === 'challenge') return navigate('/app/community/challenges/new', { replace: true });
    if (k === 'event' || k === 'group_run') return navigate(`/app/community/events/new?kind=${k === 'group_run' ? 'group_run' : 'meetup'}`, { replace: true });
    setKind(k);
    setItems([]);
  };

  const add = async (files: FileList | null) => {
    if (!files?.length) return;
    const picked = await Promise.all(Array.from(files).map(describe));
    setItems(prev => [...prev, ...picked.filter(p => kind === 'post' || p.mime.startsWith('image/'))].slice(0, max));
  };

  const submit = async () => {
    if (error) return toast({ tone: 'warning', title: error });
    setProgress(0);
    try {
      const { urls, thumb } = items.length ? await uploadAll(items, setProgress) : { urls: [] as string[], thumb: undefined };
      const media = toMedia(kind, items, urls, dates);
      if (thumb && media[0]?.type === 'video') media[0].thumb_url = thumb;
      const details: Record<string, unknown> = {};
      if (kind === 'transformation') {
        if (weeks) details.weeks = Number(weeks);
        if (kg) details.weight_change_kg = Number(kg);
      }
      if (kind === 'achievement' && achievement) Object.assign(details, { title: achievement.title, key: achievement.key, stat: achievement.stat });
      const post = await communityApi.createPost({ kind, text, media, visibility: vis, ...(Object.keys(details).length ? { details } : {}) });
      qc.invalidateQueries({ queryKey: communityKeys.all });
      toast({ tone: 'success', title: 'Posted', message: vis === 'followers' ? 'Visible to your followers.' : 'Your crew can see it now.' });
      navigate(`/app/community/p/${post.id}`, { replace: true });
    } catch (e) {
      toast({ tone: 'error', title: 'Couldn’t post', message: e instanceof Error && !('response' in e) ? e.message : getApiErrorMessage(e) });
    } finally {
      setProgress(null);
    }
  };

  const busy = progress !== null;
  return (
    <div className="mx-auto flex w-full max-w-[640px] flex-col gap-5 pb-24 md:pb-0">
      <AppBar caption="Create" backTo="/app/community" />
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none]" role="radiogroup" aria-label="What to create">
        {KINDS.map(k => (
          <Chip key={k.key} label={k.label} icon={<k.icon size={14} aria-hidden />} selected={k.key === kind} onClick={() => choose(k.key)} />
        ))}
      </div>

      {kind === 'achievement' ? (
        <section className="flex flex-col gap-2">
          <Text variant="label" tone="subtle">
            Your milestones
          </Text>
          {achievements.data?.length ? (
            achievements.data.map(a => (
              <button
                key={a.key}
                type="button"
                role="radio"
                aria-checked={achievement?.key === a.key}
                onClick={() => setAchievement(a)}
                className={cn('flex items-center gap-3 rounded-gm-xl border-[1.5px] bg-surface p-3 text-left', achievement?.key === a.key ? 'border-accent' : 'border-border')}>
                <Award size={22} className="text-accent" aria-hidden />
                <span className="min-w-0">
                  <span className="t-subtitle block text-ink">{a.title}</span>
                  <span className="t-footnote block text-ink-muted">{a.body}</span>
                </span>
              </button>
            ))
          ) : (
            <Text variant="footnote" tone="muted">
              {achievements.isLoading ? 'Finding your milestones…' : 'No milestones yet: a 7-day streak, 10 check-ins, a 5 km run or a finished challenge will show here.'}
            </Text>
          )}
        </section>
      ) : null}

      <TextArea
        label={kind === 'transformation' ? 'Your story' : 'Caption'}
        placeholder={kind === 'transformation' ? '12 weeks of consistency…' : 'What did you do today? Add #tags'}
        value={text}
        onChange={e => setText(e.target.value)}
        maxLength={2000}
        rows={4}
        optional={kind !== 'post'}
      />

      {kind !== 'achievement' ? (
        <section className="flex flex-col gap-2">
          <Text variant="label" tone="subtle">
            {kind === 'transformation' ? 'Before and after photos' : 'Photos or a video (up to 60 s)'}
          </Text>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
            {items.map((m, i) => (
              <div key={m.preview} className="relative aspect-square overflow-hidden rounded-gm-md bg-surface-sunken">
                {m.mime.startsWith('video/') ? (
                  <video src={m.preview} muted playsInline className="h-full w-full object-cover" />
                ) : (
                  <img src={m.preview} alt="" className="h-full w-full object-cover" />
                )}
                {m.mime.startsWith('video/') ? (
                  <span className="t-caption absolute bottom-1.5 left-1.5 rounded bg-black/60 px-1.5 text-white">Video · {Math.round((m.durationMs ?? 0) / 1000)}s</span>
                ) : kind === 'transformation' ? (
                  <span className={cn('t-label-sm absolute bottom-1.5 left-1.5 rounded px-1.5 py-0.5 text-white', i === 0 ? 'bg-black/60' : 'bg-accent')}>{i === 0 ? 'Before' : 'After'}</span>
                ) : null}
                <button type="button" onClick={() => setItems(xs => xs.filter((_, j) => j !== i))} aria-label="Remove" className="absolute right-1 top-1 flex h-8 w-8 items-center justify-center rounded-full bg-black/60 text-white">
                  <X size={14} />
                </button>
              </div>
            ))}
            {items.length < max && !items.some(m => m.mime.startsWith('video/')) ? (
              <button
                type="button"
                onClick={() => fileInput.current?.click()}
                className="t-caption flex aspect-square flex-col items-center justify-center gap-1 rounded-gm-md border-[1.5px] border-dashed border-border bg-surface text-ink-muted hover:border-accent-border">
                <ImagePlus size={22} className="text-accent" aria-hidden />
                {kind === 'transformation' ? (items.length ? 'After' : 'Before') : 'Add'}
              </button>
            ) : null}
          </div>
          <input
            ref={fileInput}
            type="file"
            hidden
            multiple={kind === 'post'}
            accept={kind === 'post' ? 'image/jpeg,image/png,image/webp,image/heic,video/mp4,video/quicktime' : 'image/jpeg,image/png,image/webp,image/heic'}
            onChange={e => {
              add(e.target.files);
              e.target.value = '';
            }}
          />
        </section>
      ) : null}

      {kind === 'transformation' ? (
        <div className="grid grid-cols-2 gap-3">
          <DateField label="Before photo date" optional value={dates[0]} onChange={v => setDates(d => [v, d[1]])} max={new Date().toISOString().slice(0, 10)} />
          <DateField label="After photo date" optional value={dates[1]} onChange={v => setDates(d => [d[0], v])} max={new Date().toISOString().slice(0, 10)} />
          <TextField label="Weeks" optional inputMode="numeric" value={weeks} onChange={e => setWeeks(e.target.value.replace(/\D/g, '').slice(0, 3))} />
          <TextField label="Weight change kg" optional inputMode="decimal" value={kg} onChange={e => setKg(e.target.value.replace(/[^\d.-]/g, '').slice(0, 6))} />
        </div>
      ) : null}

      <section className="flex flex-col gap-2">
        <Text variant="label" tone="subtle">
          Who can see it
        </Text>
        <div className="flex gap-2">
          <Chip label="Everyone" selected={vis === 'public'} onClick={() => setVisibility('public')} />
          <Chip label="Followers" selected={vis === 'followers'} onClick={() => setVisibility('followers')} />
        </div>
        {kind === 'transformation' ? (
          <Text variant="caption" tone="subtle">
            Progress photos are followers-only unless you choose Everyone.
          </Text>
        ) : null}
      </section>
      {error && (text || items.length) ? (
        <Text variant="footnote" tone="warning" role="alert">
          {error}
        </Text>
      ) : null}
      <div className="fixed inset-x-0 bottom-[calc(64px+env(safe-area-inset-bottom))] z-20 border-t border-border bg-background px-4 py-3 md:static md:border-0 md:bg-transparent md:p-0">
        <Button
          label={busy ? (items.length ? `Uploading ${Math.round((progress ?? 0) * 100)}%` : 'Posting…') : 'Share'}
          loading={busy}
          disabled={busy || !!error}
          onClick={submit}
          fullWidth
        />
      </div>
    </div>
  );
}
