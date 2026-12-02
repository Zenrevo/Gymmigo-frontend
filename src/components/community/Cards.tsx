import { useState, type ReactNode } from 'react';
import { BadgeCheck, CalendarDays, Heart, MapPin, MessageCircle, MoreHorizontal, Footprints, Share2, Target, Trophy, Users } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { communityApi, type AuthorCard, type Challenge, type CommunityEvent, type Post } from '../../api/community';
import { patchRef, usePostActions } from '../../features/community/hooks';
import { compact, EVENT_KIND_LABEL, eventWhen, progressPct, rsvpAction, timeAgo } from '../../features/community/logic';
import { getApiErrorMessage } from '../../utils/api';
import { Avatar, Badge, Button, cn, useToast } from '../kit';
import { BeforeAfter, PostMedia } from './PostMedia';

export function OfficialMark({ size = 14 }: { size?: number }) {
  return <BadgeCheck size={size} className="shrink-0 fill-accent-soft text-accent" aria-label="Official" />;
}

export function AuthorLine({ author, sub, right }: { author: AuthorCard; sub?: string; right?: ReactNode }) {
  return (
    <div className="flex items-center gap-3">
      <Link to={`/app/community/u/${author.user_id}`} className="flex min-w-0 flex-1 items-center gap-3" aria-label={`${author.name}’s profile`}>
        <Avatar name={author.name} src={author.avatar_url} size={40} />
        <span className="min-w-0">
          <span className="flex items-center gap-1">
            <span className="t-subtitle truncate text-ink">{author.name}</span>
            {author.official ? <OfficialMark /> : null}
          </span>
          {sub ? <span className="t-caption block truncate text-ink-subtle">{sub}</span> : null}
        </span>
      </Link>
      {right}
    </div>
  );
}

/** Text with #tags as links to Discover. */
export function RichText({ text, clamp }: { text: string; clamp?: boolean }) {
  const parts = text.split(/(#[A-Za-z0-9_]{2,40})/g);
  return (
    <p className={cn('t-body whitespace-pre-line break-words text-ink', clamp && 'line-clamp-6')}>
      {parts.map((p, i) =>
        /^#[A-Za-z0-9_]{2,40}$/.test(p) ? (
          <Link key={i} to={`/app/community/discover?q=${encodeURIComponent(p)}`} className="font-semibold text-accent-text hover:underline">
            {p}
          </Link>
        ) : (
          <span key={i}>{p}</span>
        ),
      )}
    </p>
  );
}

const KIND_LABEL: Partial<Record<Post['kind'], string>> = {
  achievement: 'Achievement',
  transformation: 'Transformation',
  challenge: 'Started a challenge',
  event: 'Hosting an event',
  group_run: 'Group run',
};

/** A feed post. `full`: on its own page (no clamping, no link to itself). */
export function PostCard({ post, onMenu, full = false }: { post: Post; onMenu?: (p: Post) => void; full?: boolean }) {
  const { toggleLike, share } = usePostActions();
  const navigate = useNavigate();
  const sub = [post.suggested ? 'Suggested' : null, KIND_LABEL[post.kind], post.city, timeAgo(post.created_at), post.visibility === 'followers' ? 'Followers' : null]
    .filter(Boolean)
    .join(' · ');
  const stat = post.details?.stat;
  const openPost = () => !full && navigate(`/app/community/p/${post.id}`);
  return (
    <article className="flex flex-col gap-3 border-b border-border py-4 md:rounded-gm-xl md:border md:bg-surface md:px-0" aria-label={`Post by ${post.author.name}`}>
      <div className="px-4">
        <AuthorLine
          author={post.author}
          sub={sub}
          right={
            onMenu ? (
              <button type="button" onClick={() => onMenu(post)} aria-label="More" className="flex h-10 w-10 items-center justify-center rounded-full text-ink-subtle hover:bg-surface-sunken">
                <MoreHorizontal size={20} />
              </button>
            ) : null
          }
        />
      </div>
      {post.kind === 'achievement' && post.details?.title ? (
        <div className="mx-4 flex flex-col items-start gap-1 rounded-gm-xl border border-accent-border bg-accent-soft p-4">
          <Trophy size={28} className="text-accent" aria-hidden />
          <p className="t-title text-ink">{post.details.title}</p>
          {stat?.value != null ? (
            <p className="t-metric text-accent-text">
              {compact(Number(stat.value))}
              <span className="t-callout text-ink-muted">{stat.unit ? ` ${stat.unit}` : ''}</span>
            </p>
          ) : null}
        </div>
      ) : null}
      {post.text ? (
        <div className={cn('px-4', !full && 'cursor-pointer')} onClick={openPost}>
          <RichText text={post.text} clamp={!full} />
        </div>
      ) : null}
      {post.kind === 'transformation' ? (
        <div className="flex flex-col gap-2">
          <BeforeAfter media={post.media} />
          {post.details?.weeks || post.details?.weight_change_kg ? (
            <div className="flex gap-2 px-4">
              {post.details.weeks ? <Badge label={`${post.details.weeks} weeks`} tone="accent" /> : null}
              {post.details.weight_change_kg ? <Badge label={`${post.details.weight_change_kg > 0 ? '+' : ''}${post.details.weight_change_kg} kg`} tone="info" /> : null}
            </div>
          ) : null}
        </div>
      ) : post.media.length ? (
        <PostMedia media={post.media} onDoubleTap={() => (!post.liked_by_me ? toggleLike(post) : undefined)} />
      ) : null}
      {post.ref?.type === 'event' ? (
        <div className="px-4">
          <EventCard event={post.ref} />
        </div>
      ) : post.ref?.type === 'challenge' ? (
        <div className="px-4">
          <ChallengeCard challenge={post.ref} />
        </div>
      ) : null}
      <div className="flex px-2">
        <Action icon={Heart} label={post.like_count ? compact(post.like_count) : 'Like'} active={post.liked_by_me} a11y={post.liked_by_me ? 'Unlike' : 'Like'} onClick={() => toggleLike(post)} />
        <Action icon={MessageCircle} label={post.comment_count ? compact(post.comment_count) : 'Comment'} a11y="Comment" onClick={() => navigate(`/app/community/p/${post.id}#comment`)} />
        <Action icon={Share2} label={post.share_count ? compact(post.share_count) : 'Share'} a11y="Share" onClick={() => share(post)} />
      </div>
    </article>
  );
}

function Action({ icon: Icon, label, active, onClick, a11y }: { icon: typeof Heart; label: string; active?: boolean; onClick: () => void; a11y: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={a11y}
      aria-pressed={active}
      className={cn('t-callout flex h-11 flex-1 items-center justify-center gap-1.5 rounded-gm-md font-semibold hover:bg-surface-sunken', active ? 'text-danger' : 'text-ink-muted')}>
      <Icon size={20} className={active ? 'fill-current' : ''} aria-hidden />
      {label}
    </button>
  );
}

function Meta({ icon: Icon, text }: { icon: typeof MapPin; text: string }) {
  return (
    <span className="t-footnote flex min-w-0 items-center gap-1.5 text-ink-muted">
      <Icon size={14} className="shrink-0 text-ink-subtle" aria-hidden />
      <span className="truncate">{text}</span>
    </span>
  );
}

/** Event card with the Join / Going button. */
export function EventCard({ event: e }: { event: CommunityEvent }) {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const act = rsvpAction(e);
  const open = () => navigate(`/app/community/e/${e.id}`);
  const press = async (ev: React.MouseEvent) => {
    ev.stopPropagation();
    if (act.action === 'open' || !act.action) return open();
    setBusy(true);
    try {
      const next = act.action === 'rsvp' ? await communityApi.rsvp(e.id) : await communityApi.leaveEvent(e.id);
      patchRef(qc, next);
      qc.invalidateQueries({ queryKey: ['community', 'events'] });
      if (act.action === 'rsvp') toast({ tone: 'success', title: next.my_status === 'waitlist' ? 'You’re on the waitlist' : 'You’re going!', message: 'We’ll remind you an hour before.' });
    } catch (err) {
      toast({ tone: 'error', title: 'Couldn’t update', message: getApiErrorMessage(err) });
    } finally {
      setBusy(false);
    }
  };
  return (
    <div role="link" tabIndex={0} onClick={open} onKeyDown={k => k.key === 'Enter' && open()} className="flex cursor-pointer flex-col gap-2 rounded-gm-xl border border-border bg-surface p-3 hover:border-border-strong">
      <div className="flex items-center gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-gm-md bg-accent-soft text-accent-text">
          {e.kind === 'group_run' ? <Footprints size={20} /> : <CalendarDays size={20} />}
        </span>
        <div className="min-w-0 flex-1">
          <span className="flex items-center gap-1.5">
            <span className="t-label-sm text-accent-text">{EVENT_KIND_LABEL[e.kind]}</span>
            {e.official ? <OfficialMark size={12} /> : null}
            {e.state === 'live' ? <Badge label="Live" tone="success" dot /> : e.state === 'cancelled' ? <Badge label="Cancelled" tone="danger" /> : null}
          </span>
          <p className="t-subtitle line-clamp-2 text-ink">{e.title}</p>
        </div>
      </div>
      <div className="flex flex-col gap-1">
        <Meta icon={CalendarDays} text={eventWhen(e.starts_at)} />
        {e.venue_name || e.city ? <Meta icon={MapPin} text={[e.venue_name, e.city].filter(Boolean).join(', ')} /> : null}
        <Meta icon={Users} text={`${e.going_count} going${e.capacity ? ` · ${e.spots_left ?? 0} spots left` : ''}${e.waitlist_count ? ` · ${e.waitlist_count} waiting` : ''}`} />
      </div>
      <Button label={act.label} size="sm" variant={act.tone} loading={busy} disabled={!act.action} onClick={press} fullWidth />
    </div>
  );
}

/** Challenge card: target, days left, my progress bar or Join. */
export function ChallengeCard({ challenge: c }: { challenge: Challenge }) {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const pct = progressPct(c);
  const open = () => navigate(`/app/community/c/${c.id}`);
  const join = async (ev: React.MouseEvent) => {
    ev.stopPropagation();
    setBusy(true);
    try {
      patchRef(qc, await communityApi.joinChallenge(c.id));
      qc.invalidateQueries({ queryKey: ['community', 'challenges'] });
      toast({ tone: 'success', title: 'You’re in!', message: c.metric === 'custom' ? 'Tick each day you do it.' : 'Progress fills itself from your activity.' });
    } catch (err) {
      toast({ tone: 'error', title: 'Couldn’t join', message: getApiErrorMessage(err) });
    } finally {
      setBusy(false);
    }
  };
  return (
    <div role="link" tabIndex={0} onClick={open} onKeyDown={k => k.key === 'Enter' && open()} className={cn('flex cursor-pointer flex-col gap-2 rounded-gm-xl border bg-surface p-3 hover:border-border-strong', c.completed ? 'border-accent-border' : 'border-border')}>
      <div className="flex items-center gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-gm-md bg-accent-soft text-accent-text">{c.completed ? <Trophy size={20} /> : <Target size={20} />}</span>
        <div className="min-w-0 flex-1">
          <span className="flex items-center gap-1.5">
            <span className="t-label-sm text-accent-text">Challenge</span>
            {c.official ? <OfficialMark size={12} /> : null}
          </span>
          <p className="t-subtitle line-clamp-2 text-ink">{c.title}</p>
        </div>
      </div>
      <p className="t-footnote text-ink-muted">
        {compact(c.target)} {c.unit} · {c.state === 'upcoming' ? `starts ${c.starts_on}` : c.state === 'live' ? `${c.days_left} day${c.days_left === 1 ? '' : 's'} left` : 'ended'} · {c.participants} in
      </p>
      {c.joined ? (
        <div className="flex flex-col gap-1">
          <div className="h-2 overflow-hidden rounded-full bg-surface-sunken" role="progressbar" aria-valuenow={Math.round(pct * 100)} aria-valuemin={0} aria-valuemax={100}>
            <div className="h-full rounded-full bg-accent transition-[width] duration-500" style={{ width: `${Math.round(pct * 100)}%` }} />
          </div>
          <span className={cn('t-caption', c.completed ? 'text-accent-text' : 'text-ink-subtle')}>
            {c.completed ? 'Completed 🏆' : `${compact(c.my_progress ?? 0)} / ${compact(c.target)} ${c.unit}`}
          </span>
        </div>
      ) : c.state !== 'ended' && c.state !== 'cancelled' ? (
        <Button label="Join challenge" size="sm" loading={busy} onClick={join} fullWidth />
      ) : null}
    </div>
  );
}
