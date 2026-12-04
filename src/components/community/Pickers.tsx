import { useState } from 'react';
import { Check, Dumbbell, Footprints, MapPin, Pause, Play, Utensils, type LucideIcon } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { communityApi } from '../../api/community';
import type { PostMusicInput, Track, WorkoutCard } from '../../api/communityTypes';
import { socialApi, type UserCard } from '../../api/social';
import { communityKeys } from '../../features/community/hooks';
import { clock, mentionQuery, songProvider, workoutLine } from '../../features/community/logic';
import { useDebounced } from '../../hooks/useDebounced';
import { Avatar, Button, Chip, cn, EmptyState, Sheet, Spinner, Text, TextField } from '../kit';
import { nowPlaying, playTrack } from '../../features/community/music';

const following = () => socialApi.following().then(r => r.items);

/** Search people (people you follow show first while the box is empty). */
export function PeopleSheet({ open, title, onClose, onPick, selected = [], hint }: { open: boolean; title: string; onClose: () => void; onPick: (u: UserCard) => void; selected?: string[]; hint?: string }) {
  const [q, setQ] = useState('');
  const dq = useDebounced(q.trim(), 300);
  const search = useQuery({ queryKey: ['social', 'search', dq], queryFn: async () => (await socialApi.search(dq)).items, enabled: open && dq.length >= 2 });
  const mine = useQuery({ queryKey: ['social', 'following', 'me'], queryFn: following, enabled: open });
  const list = dq.length >= 2 ? search.data ?? [] : mine.data ?? [];
  if (!open) return null;
  return (
    <Sheet open onClose={onClose} title={title}>
      <div className="flex flex-col gap-2">
        <TextField label="Search" placeholder="Name or @username" value={q} onChange={e => setQ(e.target.value)} autoCapitalize="none" autoCorrect="off" autoFocus />
        {hint ? (
          <Text variant="caption" tone="subtle">
            {hint}
          </Text>
        ) : null}
        <div className="flex max-h-[50vh] flex-col overflow-y-auto">
          {list.map(u => {
            const on = selected.includes(u.user_id);
            return (
              <button key={u.user_id} type="button" onClick={() => onPick(u)} aria-pressed={on} className={cn('flex items-center gap-3 rounded-gm-md px-1 py-2 text-left hover:bg-surface-sunken', on && 'bg-accent-soft')}>
                <Avatar name={u.name} src={u.avatar_url} size={40} />
                <span className="min-w-0 flex-1">
                  <span className="t-subtitle block truncate text-ink">{u.name}</span>
                  <span className="t-caption block truncate text-ink-subtle">{[u.username ? `@${u.username}` : null, u.city].filter(Boolean).join(' · ') || ' '}</span>
                </span>
                {on ? <Check size={18} className="text-accent" aria-label="Selected" /> : null}
              </button>
            );
          })}
          {search.isFetching ? (
            <div className="flex justify-center p-3">
              <Spinner />
            </div>
          ) : null}
          {!list.length && !search.isFetching ? (
            <Text variant="footnote" tone="subtle" align="center" className="p-4">
              {dq.length >= 2 ? 'No one found.' : 'Type at least 2 letters.'}
            </Text>
          ) : null}
        </div>
      </div>
    </Sheet>
  );
}

function PickRow({ icon: Icon, title, subtitle, onClick }: { icon: LucideIcon; title: string; subtitle?: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="flex items-center gap-3 rounded-gm-md px-1 py-2 text-left hover:bg-surface-sunken">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-gm-md bg-surface-sunken text-accent">
        <Icon size={18} aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <span className="t-subtitle block truncate text-ink">{title}</span>
        {subtitle ? <span className="t-caption line-clamp-2 block text-ink-subtle">{subtitle}</span> : null}
      </span>
    </button>
  );
}

/** A Gymmigo gym (linked) or any place name ("Marine Drive"). */
export function PlaceSheet({ open, onClose, onPick }: { open: boolean; onClose: () => void; onPick: (p: { gym_id?: string; name: string }) => void }) {
  const [q, setQ] = useState('');
  const dq = useDebounced(q.trim(), 300);
  const places = useQuery({ queryKey: ['community', 'places', dq], queryFn: async () => (await communityApi.places(dq)).items, enabled: open && dq.length >= 2 });
  if (!open) return null;
  return (
    <Sheet open onClose={onClose} title="Add gym or place">
      <div className="flex flex-col gap-2">
        <TextField label="Search" placeholder="Gym name, park, race…" value={q} onChange={e => setQ(e.target.value)} maxLength={80} autoFocus />
        <div className="flex max-h-[50vh] flex-col overflow-y-auto">
          {places.data?.map(g => (
            <PickRow key={g.gym_id} icon={Dumbbell} title={g.name} subtitle={g.city ?? 'Gym on Gymmigo'} onClick={() => onPick({ gym_id: g.gym_id, name: g.name })} />
          ))}
          {dq.length >= 2 ? <PickRow icon={MapPin} title={`Use “${dq}”`} subtitle="As a place name" onClick={() => onPick({ name: dq })} /> : null}
          {places.isFetching ? (
            <div className="flex justify-center p-3">
              <Spinner />
            </div>
          ) : null}
        </div>
      </div>
    </Sheet>
  );
}

/** This week's logs, runs and gym visits (the server builds the card from real data). */
export function WorkoutSheet({ open, onClose, onPick }: { open: boolean; onClose: () => void; onPick: (w: WorkoutCard) => void }) {
  const q = useQuery({ queryKey: communityKeys.workouts, queryFn: async () => (await communityApi.recentWorkouts()).items, enabled: open });
  if (!open) return null;
  return (
    <Sheet open onClose={onClose} title="Attach a workout">
      <div className="flex max-h-[60vh] flex-col overflow-y-auto">
        {q.isLoading ? (
          <div className="flex justify-center p-4">
            <Spinner />
          </div>
        ) : null}
        {q.data?.map(w => (
          <PickRow
            key={`${w.source}:${w.id}`}
            icon={w.kind === 'run' ? Footprints : w.kind === 'meal' ? Utensils : Dumbbell}
            title={w.title}
            subtitle={[w.date, workoutLine(w)].filter(Boolean).join(' · ')}
            onClick={() => onPick(w)}
          />
        ))}
        {q.data && !q.data.length ? <EmptyState icon={Dumbbell} title="Nothing logged this week" message="Log a workout, track a run or check in at your gym, then attach it here." /> : null}
      </div>
    </Sheet>
  );
}

const STARTS = [0, 15, 30, 45, 60];
const catLabel = (c: string) => (c === 'hiit' ? 'HIIT' : c[0].toUpperCase() + c.slice(1));

/** Workout music: royalty-free tracks by category (preview + start point), or a "Now training to" song link. */
export function MusicSheet({ open, onClose, onPick, onRemove }: { open: boolean; onClose: () => void; onPick: (m: PostMusicInput & { label: string }) => void; onRemove?: () => void }) {
  const [category, setCategory] = useState<string | null>(null);
  const [q, setQ] = useState('');
  const [mode, setMode] = useState<'library' | 'link'>('library');
  const [link, setLink] = useState('');
  const [song, setSong] = useState('');
  const [chosen, setChosen] = useState<Track | null>(null);
  const [start, setStart] = useState(0);
  const playing = nowPlaying.use(s => s.id);
  const dq = useDebounced(q.trim(), 300);
  const lib = useQuery({
    queryKey: communityKeys.music(category, dq),
    queryFn: () => communityApi.music({ ...(category ? { category } : {}), ...(dq ? { q: dq } : {}) }),
    enabled: open,
  });
  const provider = songProvider(link);
  if (!open) return null;
  const close = () => {
    playTrack(null);
    onClose();
  };
  const preview = (t: Track) => playTrack(playing === `preview:${t.id}` ? null : `preview:${t.id}`, t.url);
  return (
    <Sheet
      open
      onClose={close}
      title="Add music"
      footer={
        mode === 'library' ? (
          <Button
            label={chosen ? `Use “${chosen.title}”` : 'Pick a track'}
            disabled={!chosen}
            fullWidth
            onClick={() => {
              if (!chosen) return;
              playTrack(null);
              onPick({ track_id: chosen.id, start_s: start, label: `${chosen.title} · ${chosen.artist}` });
            }}
          />
        ) : (
          <Button label="Use this song" disabled={!provider} fullWidth onClick={() => onPick({ link: { url: link.trim(), ...(song.trim() ? { title: song.trim() } : {}) }, label: song.trim() || `${provider} song` })} />
        )
      }>
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap gap-2">
          <Chip label="Workout library" selected={mode === 'library'} onClick={() => setMode('library')} />
          <Chip label="Link a song" selected={mode === 'link'} onClick={() => setMode('link')} />
          {onRemove ? <Chip label="Remove music" onClick={onRemove} /> : null}
        </div>
        {mode === 'library' ? (
          <>
            <TextField label="Search tracks" placeholder="Title or artist" value={q} onChange={e => setQ(e.target.value)} />
            <div className="-mx-1 flex gap-2 overflow-x-auto px-1 [scrollbar-width:none]">
              <Chip label="All" selected={!category} onClick={() => setCategory(null)} />
              {(lib.data?.categories ?? []).map(c => (
                <Chip key={c} label={catLabel(c)} selected={category === c} onClick={() => setCategory(c)} />
              ))}
            </div>
            <div className="flex max-h-[40vh] flex-col gap-1 overflow-y-auto" role="radiogroup" aria-label="Tracks">
              {lib.isLoading ? (
                <div className="flex justify-center p-4">
                  <Spinner />
                </div>
              ) : null}
              {lib.data?.items.map(t => {
                const on = chosen?.id === t.id;
                const p = playing === `preview:${t.id}`;
                return (
                  <div key={t.id} className={cn('flex items-center gap-3 rounded-gm-lg p-2', on && 'bg-accent-soft')}>
                    <button type="button" onClick={() => preview(t)} aria-label={p ? 'Stop preview' : `Preview ${t.title}`} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-surface-sunken text-ink">
                      {p ? <Pause size={16} /> : <Play size={16} />}
                    </button>
                    <button type="button" role="radio" aria-checked={on} onClick={() => setChosen(t)} className="min-w-0 flex-1 text-left">
                      <span className="t-subtitle block truncate text-ink">{t.title}</span>
                      <span className="t-caption block truncate text-ink-subtle">{[t.artist, catLabel(t.category), t.bpm ? `${t.bpm} BPM` : null, clock(t.duration_s)].filter(Boolean).join(' · ')}</span>
                    </button>
                    {on ? <Check size={18} className="text-accent" aria-hidden /> : null}
                  </div>
                );
              })}
              {lib.data && !lib.data.items.length ? (
                <Text variant="footnote" tone="subtle" align="center" className="p-4">
                  No tracks here yet. Try another category, or link a song instead.
                </Text>
              ) : null}
            </div>
            {chosen ? (
              <div className="flex flex-col gap-1.5">
                <Text variant="label" tone="subtle">
                  Start from
                </Text>
                <div className="flex flex-wrap gap-2">
                  {STARTS.filter(s => s < chosen.duration_s).map(s => (
                    <Chip key={s} label={clock(s)} selected={start === s} onClick={() => setStart(s)} />
                  ))}
                </div>
              </div>
            ) : null}
            <Text variant="caption" tone="subtle">
              Royalty-free tracks, cleared for use on Gymmigo.
            </Text>
          </>
        ) : (
          <>
            <TextField
              label="Song link"
              placeholder="https://open.spotify.com/track/…"
              value={link}
              onChange={e => setLink(e.target.value)}
              inputMode="url"
              autoCapitalize="none"
              autoCorrect="off"
              error={link.trim() && !provider ? 'Paste a Spotify, YouTube Music, JioSaavn, Apple Music, Gaana or Wynk link.' : null}
            />
            <TextField label="Song name" optional placeholder="e.g. Lose Yourself" value={song} onChange={e => setSong(e.target.value)} maxLength={80} />
            <Text variant="caption" tone="subtle">
              Shows as “Now training to” and opens in the music app. The song itself isn’t played on Gymmigo.
            </Text>
          </>
        )}
      </div>
    </Sheet>
  );
}

/** @mention suggestions while typing (people you follow first, then search). */
export function MentionSuggestions({ text, cursor, onInsert }: { text: string; cursor: number; onInsert: (username: string) => void }) {
  const m = mentionQuery(text, cursor);
  const query = m?.query ?? '';
  const dq = useDebounced(query, 200);
  const mine = useQuery({ queryKey: ['social', 'following', 'me'], queryFn: following, enabled: !!m });
  const search = useQuery({ queryKey: ['social', 'search', dq], queryFn: async () => (await socialApi.search(dq)).items, enabled: !!m && dq.length >= 2 });
  if (!m) return null;
  const lower = query.toLowerCase();
  const first = (mine.data ?? []).filter(u => u.username && (!lower || u.username.toLowerCase().startsWith(lower) || u.name.toLowerCase().includes(lower)));
  const seen = new Set(first.map(u => u.user_id));
  const list = [...first, ...(search.data ?? []).filter(u => u.username && !seen.has(u.user_id))].slice(0, 6);
  if (!list.length) return null;
  return (
    <div role="listbox" aria-label="Mention someone" className="flex flex-col rounded-gm-lg border border-border bg-surface py-1 shadow-sm">
      {list.map(u => (
        <button
          key={u.user_id}
          type="button"
          role="option"
          aria-selected={false}
          onMouseDown={e => e.preventDefault()}
          onClick={() => onInsert(u.username!)}
          className="t-callout flex items-center gap-2 px-3 py-1.5 text-left text-ink hover:bg-surface-sunken">
          <Avatar name={u.name} src={u.avatar_url} size={24} />
          <span className="truncate">
            {u.name} <span className="t-caption text-ink-subtle">@{u.username}</span>
          </span>
        </button>
      ))}
    </div>
  );
}
