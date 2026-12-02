import { useMemo, useState } from 'react';
import { MapPin, MoreHorizontal, Pencil, Plus, UserX } from 'lucide-react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { communityApi, type PostKind } from '../../api/community';
import { OfficialMark, PostCard } from '../../components/community/Cards';
import { SafetySheet, type SafetyTarget } from '../../components/community/SafetySheet';
import { Sentinel } from '../../components/community/Sentinel';
import { AppBar, Avatar, Button, Chip, EmptyState, ErrorState, ListGroup, ListItem, Skeleton, useToast } from '../../components/kit';
import { useAuth } from '../../context/AuthContext';
import { communityKeys, useUserPosts } from '../../features/community/hooks';
import { compact, mergePages } from '../../features/community/logic';
import { getApiErrorMessage } from '../../utils/api';
import { FollowButton } from '../People/PeopleBits';

const FILTERS: { value: PostKind | null; label: string }[] = [
  { value: null, label: 'All' },
  { value: 'transformation', label: 'Transformations' },
  { value: 'achievement', label: 'Achievements' },
  { value: 'event', label: 'Events' },
  { value: 'challenge', label: 'Challenges' },
];

/** Community profile: /app/community/u/:userId ("me" = mine). */
export function CommunityProfilePage() {
  const { userId = '' } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const id = userId === 'me' ? user?.id ?? '' : userId;
  const [kind, setKind] = useState<PostKind | null>(null);
  const [menu, setMenu] = useState<SafetyTarget | null>(null);
  const profile = useQuery({ queryKey: communityKeys.profile(id), queryFn: () => communityApi.profile(id), enabled: !!id });
  const posts = useUserPosts(id, kind);
  const list = useMemo(() => mergePages(posts.data?.pages), [posts.data]);
  const p = profile.data;
  if (profile.isError) {
    return (
      <div className="mx-auto max-w-[640px]">
        <AppBar caption="Profile" backTo="/app/community" />
        <ErrorState title="Profile not available" message="This account may be private to you or no longer here." onRetry={() => profile.refetch()} />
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
    return to ? <Link to={to} className="min-w-16 text-center">{body}</Link> : <span className="min-w-16 text-center">{body}</span>;
  };

  return (
    <div className="mx-auto flex w-full max-w-[640px] flex-col gap-4">
      {p?.is_me ? (
        <div className="flex items-center justify-between">
          <h1 className="t-h1 text-ink">Me</h1>
          <Button label="Blocked" icon={UserX} size="sm" variant="ghost" to="/app/community/blocked" />
        </div>
      ) : (
        <AppBar caption="Profile" onBack={() => navigate(-1)} />
      )}
      <div className="flex items-center gap-4">
        {p ? <Avatar name={p.name} src={p.avatar_url} size={84} ring="var(--color-accent)" /> : <Skeleton className="h-[84px] w-[84px]" rounded="full" />}
        <div className="flex flex-1 justify-around">
          {count(p ? compact(p.posts_count) : '–', 'Posts')}
          {count(p ? compact(p.followers_count) : '–', 'Followers', `/app/people/followers?user=${id}`)}
          {count(p ? compact(p.following_count) : '–', 'Following', `/app/people/following?user=${id}`)}
        </div>
      </div>
      <div>
        <div className="flex items-center gap-1.5">
          <h2 className="t-h2 text-ink">{p?.name ?? ' '}</h2>
          {p?.official ? <OfficialMark size={18} /> : null}
        </div>
        {p?.username ? <p className="t-callout text-ink-muted">@{p.username}</p> : null}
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
      {p && !p.is_me ? (
        <div className="flex gap-2">
          <div className="flex-1 [&>button]:w-full">
            <FollowButton user={p} size="md" />
          </div>
          <button type="button" aria-label="More" onClick={() => setMenu({ type: 'user', id: p.user_id, userId: p.user_id, userName: p.name })} className="flex h-11 w-11 items-center justify-center rounded-gm-md border border-border hover:bg-surface-sunken">
            <MoreHorizontal size={18} />
          </button>
        </div>
      ) : p?.is_me ? (
        <div className="flex gap-2">
          <Button label="New post" icon={Plus} to="/app/community/new" className="flex-1" />
          <Button label="Edit profile" icon={Pencil} variant="secondary" to="/app/profile" />
        </div>
      ) : null}
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none]">
        {FILTERS.map(f => (
          <Chip key={f.label} label={f.label} selected={kind === f.value} onClick={() => setKind(f.value)} />
        ))}
      </div>
      <div className="-mx-4 flex flex-col md:mx-0 md:gap-4">
        {posts.isLoading ? (
          <Skeleton className="m-4 h-60" rounded="xl" />
        ) : !list.length ? (
          <EmptyState title={p?.is_me ? 'Your first post' : 'No posts yet'} message={p?.is_me ? 'Share a workout, a milestone or a before/after.' : undefined} />
        ) : (
          list.map(x => (
            <PostCard
              key={x.id}
              post={x}
              onMenu={y =>
                setMenu({
                  type: 'post', id: y.id, userId: y.author.user_id, userName: y.author.name, mine: y.is_mine,
                  onDelete: async () => {
                    await communityApi.deletePost(y.id);
                    qc.invalidateQueries({ queryKey: communityKeys.all });
                  },
                })
              }
            />
          ))
        )}
        {list.length ? <Sentinel onVisible={() => posts.hasNextPage && !posts.isFetchingNextPage && posts.fetchNextPage()} loading={posts.isFetchingNextPage} done={!posts.hasNextPage} doneLabel="" /> : null}
      </div>
      <SafetySheet target={menu} onClose={() => setMenu(null)} />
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
      <AppBar caption="Blocked" backTo="/app/community/u/me" />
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
