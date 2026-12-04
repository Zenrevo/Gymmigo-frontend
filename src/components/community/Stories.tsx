import { Plus } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import type { AuthorCard, HighlightSummary, TrayItem } from '../../api/communityTypes';
import { useAuth } from '../../context/AuthContext';
import { useStoryTray } from '../../features/community/hooks';
import { storiesUrl } from '../../features/community/logic';
import { Avatar, cn } from '../kit';

/** Avatar with a story ring: accent for unseen, green for Training circle, grey once seen; none when nothing to watch. */
export function StoryRing({ author, size = 64, ring }: { author: Pick<AuthorCard, 'name' | 'avatar_url'>; size?: number; ring: { has_unseen: boolean; close_friends: boolean } | null | undefined }) {
  const color = !ring ? 'border-transparent' : ring.close_friends && ring.has_unseen ? 'border-success' : ring.has_unseen ? 'border-accent' : 'border-border';
  return (
    <span className={cn('inline-flex items-center justify-center rounded-full border-[2.5px] p-[2px]', color)} style={{ width: size + 9, height: size + 9 }}>
      <Avatar name={author.name} src={author.avatar_url} size={size} />
    </span>
  );
}

/** Stories row at the top of the feed: "Your story" first, then people with unseen stories. */
export function StoryTray() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const tray = useStoryTray();
  const items = tray.data ?? [];
  const me = items.find(i => i.is_me);
  const mine = me && me.count > 0 ? me : undefined;
  const others = items.filter(i => !i.is_me && i.count > 0);
  const authors = items.filter(i => i.count > 0).map(i => i.author.user_id);
  const open = (item: TrayItem) => navigate(storiesUrl(authors, item.author.user_id));
  return (
    <div className="-mx-4 flex gap-3 overflow-x-auto border-b border-border px-4 pb-3 [scrollbar-width:none] md:mx-0 md:rounded-gm-xl md:border md:bg-surface md:p-3" aria-label="Stories">
      <div className="flex w-[76px] shrink-0 flex-col items-center gap-1">
        <span className="relative">
          <button type="button" onClick={() => (mine ? open(mine) : navigate('/app/community/stories/new'))} aria-label={mine ? 'Your story' : 'Add to your story'}>
            <StoryRing author={me?.author ?? { name: user?.full_name ?? 'Me', avatar_url: user?.avatar_url ?? null }} ring={mine} />
          </button>
          <Link
            to="/app/community/stories/new"
            aria-label="Add to your story"
            className="absolute bottom-0 right-0 flex h-6 w-6 items-center justify-center rounded-full border-2 border-background bg-accent text-on-accent">
            <Plus size={14} strokeWidth={3} />
          </Link>
        </span>
        <span className="t-caption max-w-[76px] truncate text-ink-muted">Your story</span>
      </div>
      {others.map(item => (
        <button
          key={item.author.user_id}
          type="button"
          onClick={() => open(item)}
          className="flex w-[76px] shrink-0 flex-col items-center gap-1"
          aria-label={`${item.author.name}’s story${item.has_unseen ? ', new' : ''}${item.close_friends ? ', Training circle' : ''}`}>
          <StoryRing author={item.author} ring={item} />
          <span className={cn('t-caption max-w-[76px] truncate', item.has_unseen ? 'text-ink' : 'text-ink-muted')}>{item.author.username ?? item.author.name.split(' ')[0]}</span>
        </button>
      ))}
    </div>
  );
}

/** Highlights under a profile header ("PRs", "Race day"). Owners get a New button. */
export function HighlightsRow({ items, mine }: { items: HighlightSummary[]; mine: boolean }) {
  if (!items.length && !mine) return null;
  return (
    <div className="-mx-4 flex gap-3 overflow-x-auto px-4 [scrollbar-width:none]" aria-label="Highlights">
      {items.map(h => (
        <Link key={h.id} to={`/app/community/highlights/${h.id}`} className="flex w-[76px] shrink-0 flex-col items-center gap-1" aria-label={`Highlight: ${h.title}, ${h.count} stories`}>
          <span className="h-16 w-16 overflow-hidden rounded-full border-[1.5px] border-border bg-surface-sunken">{h.cover_url ? <img src={h.cover_url} alt="" className="h-full w-full object-cover" /> : null}</span>
          <span className="t-caption max-w-[76px] truncate text-ink">{h.title}</span>
        </Link>
      ))}
      {mine ? (
        <Link to="/app/community/highlights/new" className="flex w-[76px] shrink-0 flex-col items-center gap-1" aria-label="New highlight">
          <span className="flex h-16 w-16 items-center justify-center rounded-full border-[1.5px] border-border text-ink">
            <Plus size={22} />
          </span>
          <span className="t-caption text-ink">New</span>
        </Link>
      ) : null}
    </div>
  );
}
