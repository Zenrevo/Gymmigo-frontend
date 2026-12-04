import { Activity, Dumbbell, Flame, Footprints, MapPin, Pause, Play, Timer, Utensils } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { AuthorCard, PeopleTag, PostLocation, PostMusic, WorkoutCard } from '../../api/communityTypes';
import { nowPlaying, playTrack, useStopMusicOnLeave } from '../../features/community/music';
import { clock, workoutLine } from '../../features/community/logic';
import { Avatar, cn } from '../kit';

/** "♪ Title · Artist": plays the library preview (or opens the song link in a new tab). */
export function MusicChip({ music, id, light = false }: { music: PostMusic; id: string; light?: boolean }) {
  const playing = nowPlaying.use(s => s.id === id);
  useStopMusicOnLeave(id);
  const title = music.title ?? music.link?.title ?? 'Song';
  const artist = music.artist ?? music.link?.artist ?? music.link?.provider;
  const cls = cn(
    't-caption inline-flex h-7 max-w-full items-center gap-1.5 self-start rounded-full px-2.5',
    light ? 'bg-black/45 text-white' : 'bg-surface-sunken text-ink hover:bg-border',
  );
  const text = (
    <span className="truncate">
      {title}
      {artist ? ` · ${artist}` : ''}
      {!music.url && music.link?.provider ? ` · ${music.link.provider}` : ''}
    </span>
  );
  if (!music.url && music.link?.url) {
    return (
      <a href={music.link.url} target="_blank" rel="noopener noreferrer" className={cls} aria-label={`Open ${title} in ${music.link.provider}`} onClick={e => e.stopPropagation()}>
        <Play size={12} aria-hidden />
        {text}
      </a>
    );
  }
  return (
    <button
      type="button"
      className={cls}
      aria-pressed={playing}
      aria-label={`${playing ? 'Pause' : 'Play'} ${title}${artist ? ` by ${artist}` : ''}`}
      onClick={e => {
        e.stopPropagation();
        playTrack(playing ? null : id, music.url, music.start_s ?? 0);
      }}>
      {playing ? <Pause size={12} aria-hidden /> : <Play size={12} aria-hidden />}
      {text}
    </button>
  );
}

/** Gym or place under the author name; a real gym opens its page. */
export function PlaceChip({ location }: { location: PostLocation }) {
  const label = [location.name, location.city].filter(Boolean).join(', ');
  const body = (
    <>
      <MapPin size={12} className="shrink-0" aria-hidden />
      <span className="truncate">{label}</span>
    </>
  );
  return location.gym_id ? (
    <Link to={`/app/gyms/${location.gym_id}`} className="t-caption inline-flex min-w-0 items-center gap-1 text-accent-text hover:underline" aria-label={`At ${label}`}>
      {body}
    </Link>
  ) : (
    <span className="t-caption inline-flex min-w-0 items-center gap-1 text-ink-subtle" aria-label={`At ${label}`}>
      {body}
    </span>
  );
}

const WORKOUT_ICON: Record<string, typeof Dumbbell> = { run: Footprints, meal: Utensils, gym: Dumbbell, workout: Dumbbell, activity: Activity };

/** Stats card from the member's own log, run or gym visit. */
export function WorkoutCardView({ card, compact = false }: { card: WorkoutCard; compact?: boolean }) {
  const Icon = WORKOUT_ICON[card.kind] ?? Flame;
  const kcal = card.kcal_burned ?? card.kcal;
  const stats: { value: string; label: string; icon: typeof Timer }[] = [];
  if (card.minutes) stats.push({ icon: Timer, value: `${Math.round(card.minutes)}`, label: 'min' });
  if (card.distance_km) stats.push({ icon: Footprints, value: `${Math.round(card.distance_km * 100) / 100}`, label: 'km' });
  if (card.pace_s_per_km) stats.push({ icon: Activity, value: clock(card.pace_s_per_km), label: '/km' });
  if (kcal) stats.push({ icon: Flame, value: `${Math.round(kcal)}`, label: 'kcal' });
  if (card.protein_g) stats.push({ icon: Utensils, value: `${Math.round(card.protein_g)}`, label: 'g protein' });
  return (
    <div className={cn('flex flex-col gap-2 rounded-gm-xl border border-accent-border bg-accent-soft', compact ? 'p-2.5' : 'p-3')} role="group" aria-label={`Workout: ${card.title}. ${workoutLine(card)}`}>
      <div className="flex items-center gap-2.5">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-gm-md bg-accent text-on-accent">
          <Icon size={18} aria-hidden />
        </span>
        <span className="min-w-0">
          <span className="t-subtitle block truncate text-ink">{card.title}</span>
          <span className="t-caption block truncate text-ink-muted">
            {[card.source === 'run' ? 'Tracked run' : card.source === 'checkin' ? 'Gym check-in' : 'Logged', card.type?.replace(/_/g, ' '), card.intensity, card.date]
              .filter(Boolean)
              .join(' · ')}
          </span>
        </span>
      </div>
      {stats.length ? (
        <div className="flex flex-wrap gap-x-5 gap-y-1">
          {stats.map(s => (
            <span key={s.label} className="min-w-12">
              <span className="t-title block font-bold text-ink">{s.value}</span>
              <span className="t-caption block text-ink-subtle">{s.label}</span>
            </span>
          ))}
        </div>
      ) : null}
    </div>
  );
}

/** Name bubbles over a photo where people were tagged (x, y are 0..1). */
export function TagBubbles({ tags }: { tags: PeopleTag[] }) {
  return (
    <div className="pointer-events-none absolute inset-0">
      {tags.map(t => {
        const name = t.user?.username ? `@${t.user.username}` : t.user?.name ?? 'Tagged';
        return (
          <Link
            key={t.user_id}
            to={`/app/community/u/${t.user_id}`}
            onClick={e => e.stopPropagation()}
            aria-label={`Tagged: ${t.user?.name ?? name}${t.pending ? ', waiting for approval' : ''}`}
            className={cn('t-caption pointer-events-auto absolute max-w-[140px] -translate-x-1/2 truncate rounded-lg bg-black/75 px-2 py-1 text-white', t.pending && 'opacity-60')}
            style={{ left: `${Math.max(12, Math.min(88, (t.x ?? 0.5) * 100))}%`, top: `${Math.max(2, Math.min(90, (t.y ?? 0.5) * 100))}%` }}>
            {name}
          </Link>
        );
      })}
    </div>
  );
}

/** "with Priya and Arjun" for training-partner (co-author) posts. */
export function Collaborators({ people }: { people: AuthorCard[] }) {
  if (!people.length) return null;
  return (
    <span className="flex min-w-0 items-center gap-1">
      {people.slice(0, 3).map(p => (
        <Link key={p.user_id} to={`/app/community/u/${p.user_id}`} aria-label={`${p.name}’s profile`}>
          <Avatar name={p.name} src={p.avatar_url} size={18} />
        </Link>
      ))}
      <span className="t-caption truncate text-ink-muted">with {people.map(p => p.name).join(' and ')}</span>
    </span>
  );
}
