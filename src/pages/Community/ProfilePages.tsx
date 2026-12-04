import { useMemo, useState } from 'react';
import { Archive, Bell, Bookmark, ExternalLink, IdCard, Lock, MapPin, MoreHorizontal, Pencil, Plus, Shield, UserX } from 'lucide-react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { communityApi, type PostKind, type ProfileTab } from '../../api/community';
import { OfficialMark, PostCard } from '../../components/community/Cards';
import { profileActions, usePostMenu } from '../../features/community/menus';
import { communitySheets } from '../../features/community/sheets';
import { Sentinel } from '../../components/community/Sentinel';
import { HighlightsRow, StoryRing } from '../../components/community/Stories';
import { AppBar, Button, Chip, EmptyState, ErrorState, IconButton, ListGroup, ListItem, SegmentedControl, Skeleton, useToast } from '../../components/kit';
import { useAuth } from '../../context/AuthContext';
import { communityKeys, useCommunityAction, useUserPosts } from '../../features/community/hooks';
import { categoryLabel, compact, mergePages, storiesUrl } from '../../features/community/logic';
import { getApiErrorMessage } from '../../utils/api';
import { FollowButton } from '../People/PeopleBits';
import { SocialChips } from '../../components/fitcard/UniversalCard';

const FILTERS: { value: PostKind | null; label: string }[] = [
  { value: null, label: 'All' },
  { value: 'event', label: 'Events' },
  { value: 'challenge', label: 'Challenges' },
];

/**
 * Community profile (/app/community/u/:userId, "me" = mine): story ring, counts, bio, links, fitness category and
 * pronouns, training stats, highlights, follow (Requested for private accounts) and tabs Posts · Progress · Tagged.
 * A private account you don't follow shows only the header.
 */
export function CommunityProfilePage() {
  const { userId = '' } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const id = userId === 'me' ? user?.id ?? '' : userId;
  const [tab, setTab] = useState<ProfileTab>('posts');
  const [kind, setKind] = useState<PostKind | null>(null);
  const openPostMenu = usePostMenu();
  const run = useCommunityAction();
  const profile = useQuery({ queryKey: communityKeys.profile(id), queryFn: () => communityApi.profile(id), enabled: !!id });
  const p = profile.data;
  const posts = useUserPosts(id, tab === 'posts' ? kind : null, tab, !!p && !p.locked);
  const list = useMemo(() => mergePages(posts.data?.pages), [posts.data]);
  if (profile.isError) {
    return (
      <div className="mx-auto max-w-[640px]">
        <AppBar caption="Profile" backTo="/app/community" />
        <ErrorState title="Profile not available" message="This account may have blocked you or is no longer here." onRetry={() => profile.refetch()} />
      </div>
    );
  }
  const count = (value: string, label: string, to?: string) => {
    const body = (
      <>
        <span className="t-title block text-ink">{value}</span>
        <span className="t-caption block text-ink-subtle">{label}</span>
      </>
    );
    return to ? (
      <Link to={to} className="min-w-16 text-center" aria-label={`${value} ${label}`}>
        {body}
      </Link>
    ) : (
      <span className="min-w-16 text-center">{body}</span>
    );
  };
  const subline = [categoryLabel(p?.category), p?.pronouns].filter(Boolean).join(' · ');

  return (
    <div className="mx-auto flex w-full max-w-[640px] flex-col gap-4">
      {p?.is_me ? (
        <div className="flex items-center justify-between gap-2">
          <h1 className="t-h1 text-ink">Me</h1>
          <div className="flex gap-1">
            <IconButton icon={Bookmark} label="Saved" onClick={() => navigate('/app/community/saved')} />
            <IconButton icon={Archive} label="Archive" onClick={() => navigate('/app/community/archive')} />
            <IconButton icon={Shield} label="Community privacy" onClick={() => navigate('/app/community/privacy')} />
          </div>
        </div>
      ) : (
        <AppBar caption="Profile" onBack={() => navigate(-1)} />
      )}
      <div className="flex items-center gap-4">
        {p ? (
          p.story ? (
            <Link to={storiesUrl([id], id)} aria-label={`${p.name}’s story`}>
              <StoryRing author={p} size={84} ring={p.story} />
            </Link>
          ) : (
            <StoryRing author={p} size={84} ring={null} />
          )
        ) : (
          <Skeleton className="h-[93px] w-[93px]" rounded="full" />
        )}
        <div className="flex flex-1 justify-around">
          {count(p ? compact(p.posts_count) : '–', 'Posts')}
          {count(p ? compact(p.followers_count) : '–', 'Followers', p?.locked ? undefined : `/app/people/followers?user=${id}`)}
          {count(p ? compact(p.following_count) : '–', 'Following', p?.locked ? undefined : `/app/people/following?user=${id}`)}
        </div>
      </div>
      <div className="flex flex-col gap-0.5">
        <div className="flex items-center gap-1.5">
          <h2 className="t-h2 text-ink">{p?.name ?? ' '}</h2>
          {p?.official ? <OfficialMark size={18} /> : null}
          {p?.is_private ? <Lock size={14} className="text-ink-subtle" aria-label="Private account" /> : null}
        </div>
        {p?.username ? <p className="t-callout text-ink-muted">@{p.username}</p> : null}
        {subline ? <p className="t-footnote text-accent-text">{subline}</p> : null}
        {p?.bio ? <p className="t-body mt-1 whitespace-pre-line text-ink">{p.bio}</p> : null}
        {p?.links?.length ? (
          <div className="mt-1 flex flex-col gap-0.5">
            {p.links.map(l => (
              <a key={l.url} href={l.url} target="_blank" rel="noopener noreferrer nofollow" className="t-footnote inline-flex items-center gap-1 text-accent-text hover:underline">
                <ExternalLink size={12} aria-hidden />
                <span className="truncate">{l.title}</span>
              </a>
            ))}
          </div>
        ) : null}
        {p?.social?.length ? <SocialChips accounts={p.social} className="mt-1.5" /> : null}
        <div className="t-caption mt-1 flex flex-wrap gap-3 text-ink-subtle">
          {p?.city ? (
            <span className="inline-flex items-center gap-1">
              <MapPin size={14} aria-hidden /> {p.city}
            </span>
          ) : null}
          {p?.challenges_active ? <span>{p.challenges_active} challenge{p.challenges_active === 1 ? '' : 's'} on</span> : null}
          {p?.hosting ? <span>Hosting {p.hosting}</span> : null}
        </div>
      </div>
      {p?.stats?.length ? (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {p.stats.map(st => (
            <div key={st.key} className="min-w-0 rounded-gm-lg bg-surface-sunken p-2.5" aria-label={`${st.label}: ${st.value}`}>
              <p className="t-subtitle truncate text-ink">{st.value}</p>
              <p className="t-caption truncate text-ink-subtle">{st.label}</p>
            </div>
          ))}
        </div>
      ) : null}
      {p && !p.is_me ? (
        <div className="flex gap-2">
          <div className="flex-1 [&>button]:w-full">
            <FollowButton user={p} size="md" />
          </div>
          {p.fitness_card_code ? (
            <Link
              to={`/fitness-card/${p.fitness_card_code}`}
              aria-label="Fitness Card"
              className="flex h-11 w-11 items-center justify-center rounded-gm-md border border-border hover:bg-surface-sunken">
              <IdCard size={18} />
            </Link>
          ) : null}
          <button
            type="button"
            aria-label="More"
            onClick={() => communitySheets.set({ menu: { type: 'user', id: p.user_id, userId: p.user_id, userName: p.name, actions: profileActions(p, run) } })}
            className="flex h-11 w-11 items-center justify-center rounded-gm-md border border-border hover:bg-surface-sunken">
            <MoreHorizontal size={18} />
          </button>
        </div>
      ) : p?.is_me ? (
        <div className="flex flex-col gap-2">
          <div className="flex gap-2">
            <Button label="Edit profile" icon={Pencil} variant="secondary" to="/app/community/edit-profile" className="flex-1" />
            <Button label="New post" icon={Plus} to="/app/community/new" className="flex-1" />
          </div>
          <ListGroup>
            <ListItem icon={IdCard} title="My Fitness Card" subtitle="Stats, badges, gym and socials in one shareable card" to="/app/profile/card" chevron />
          </ListGroup>
          {p.pending_requests ? (
            <ListGroup>
              <ListItem icon={Bell} title="Follow requests" value={String(p.pending_requests)} to="/app/community/requests" chevron />
            </ListGroup>
          ) : null}
        </div>
      ) : null}
      {p && !p.locked ? <HighlightsRow items={p.highlights ?? []} mine={!!p.is_me} /> : null}
      {p?.locked ? (
        <EmptyState icon={Lock} title="This account is private" message={`Follow ${p.name.split(' ')[0]} to see their posts, progress and stories.`} />
      ) : (
        <>
          <SegmentedControl<ProfileTab>
            aria-label="Profile posts"
            value={tab}
            onChange={setTab}
            options={[
              { value: 'posts', label: 'Posts' },
              { value: 'progress', label: 'Progress' },
              { value: 'tagged', label: 'Tagged' },
            ]}
          />
          {tab === 'posts' ? (
            <div className="-mx-4 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none]">
              {FILTERS.map(f => (
                <Chip key={f.label} label={f.label} selected={kind === f.value} onClick={() => setKind(f.value)} />
              ))}
            </div>
          ) : null}
          <div className="-mx-4 flex flex-col md:mx-0 md:gap-4">
            {posts.isLoading || !p ? (
              <Skeleton className="m-4 h-60" rounded="xl" />
            ) : !list.length ? (
              tab === 'progress' ? (
                <EmptyState title="No progress posts yet" message={p.is_me ? 'Transformations and achievements you share show here.' : undefined} />
              ) : tab === 'tagged' ? (
                <EmptyState title="No tagged posts" message={p.is_me ? 'Posts you’re tagged in show here. You can approve tags first in Community privacy.' : undefined} />
              ) : (
                <EmptyState title={p.is_me ? 'Your first post' : 'No posts yet'} message={p.is_me ? 'Share a workout, a milestone or a before/after.' : undefined} />
              )
            ) : (
              list.map(x => <PostCard key={x.id} post={x} onMenu={y => openPostMenu(y)} />)
            )}
            {list.length ? (
              <Sentinel onVisible={() => posts.hasNextPage && !posts.isFetchingNextPage && posts.fetchNextPage()} loading={posts.isFetchingNextPage} done={!posts.hasNextPage} doneLabel="" />
            ) : null}
          </div>
        </>
      )}
    </div>
  );
}

export const MePage = () => <Navigate to="/app/community/u/me" replace />;

/** Accounts I blocked. */
export function BlockedPage() {
  const qc = useQueryClient();
  const toast = useToast();
  const q = useQuery({ queryKey: ['community', 'blocks'], queryFn: communityApi.blocks });
  const unblock = async (id: string) => {
    try {
      await communityApi.unblock(id);
      qc.invalidateQueries({ queryKey: communityKeys.all });
      toast({ tone: 'success', title: 'Unblocked' });
    } catch (e) {
      toast({ tone: 'error', title: 'Couldn’t unblock', message: getApiErrorMessage(e) });
    }
  };
  return (
    <div className="mx-auto flex w-full max-w-[640px] flex-col gap-4">
      <AppBar caption="Blocked" backTo="/app/community/privacy" />
      {q.isLoading ? (
        <Skeleton className="h-16" rounded="xl" />
      ) : q.data?.items.length ? (
        <ListGroup>
          {q.data.items.map(u => (
            <ListItem key={u.user_id} title={u.name} subtitle={u.city ?? undefined} right={<Button label="Unblock" size="sm" variant="secondary" onClick={() => unblock(u.user_id)} />} />
          ))}
        </ListGroup>
      ) : (
        <EmptyState icon={UserX} title="No one blocked" message="People you block can’t see your posts or profile, and you won’t see theirs." />
      )}
    </div>
  );
}
