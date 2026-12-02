import { useInfiniteQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { communityApi, type FeedTab, type Post } from '../../api/community';
import { useToast } from '../../components/kit';
import { getApiErrorMessage } from '../../utils/api';

export const communityKeys = {
  all: ['community'] as const,
  feed: (tab: FeedTab) => ['community', 'feed', tab] as const,
  post: (id: string) => ['community', 'post', id] as const,
  comments: (id: string) => ['community', 'comments', id] as const,
  profile: (id: string) => ['community', 'profile', id] as const,
  userPosts: (id: string, kind: string | null) => ['community', 'user-posts', id, kind] as const,
  events: (tab: string) => ['community', 'events', tab] as const,
  event: (id: string) => ['community', 'event', id] as const,
  attendees: (id: string) => ['community', 'attendees', id] as const,
  challenges: (tab: string) => ['community', 'challenges', tab] as const,
  challenge: (id: string) => ['community', 'challenge', id] as const,
  search: (q: string, type: string) => ['community', 'search', q, type] as const,
  trending: ['community', 'trending'] as const,
  people: ['community', 'people'] as const,
  achievements: ['community', 'achievements'] as const,
};

/** Walks any cached shape and patches every copy of an object that matches (posts in pages, refs inside posts…). */
export function patchDeep<T>(data: T, match: (o: Record<string, unknown>) => boolean, patch: (o: Record<string, unknown>) => Record<string, unknown>): T {
  const walk = (v: unknown): unknown => {
    if (Array.isArray(v)) {
      let changed = false;
      const out = v.map(x => {
        const y = walk(x);
        if (y !== x) changed = true;
        return y;
      });
      return changed ? out : v;
    }
    if (v && typeof v === 'object') {
      const o = v as Record<string, unknown>;
      let next = o;
      for (const k of Object.keys(o)) {
        const y = walk(o[k]);
        if (y !== o[k]) next = { ...next, [k]: y };
      }
      return match(next) ? patch(next) : next;
    }
    return v;
  };
  return walk(data) as T;
}

export function patchPost(qc: QueryClient, id: string, patch: Partial<Post>) {
  qc.setQueriesData({ queryKey: communityKeys.all }, (old: unknown) =>
    old === undefined ? old : patchDeep(old, o => o.id === id && 'like_count' in o, o => ({ ...o, ...patch })),
  );
}

export function patchRef(qc: QueryClient, ref: { id: string; type: 'event' | 'challenge' }) {
  qc.setQueriesData({ queryKey: communityKeys.all }, (old: unknown) =>
    old === undefined ? old : patchDeep(old, o => o.id === ref.id && o.type === ref.type, o => ({ ...o, ...ref })),
  );
}

export function useFeed(tab: FeedTab) {
  return useInfiniteQuery({
    queryKey: communityKeys.feed(tab),
    queryFn: ({ pageParam }) => communityApi.feed(tab, pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: last => last.next_cursor ?? undefined,
    staleTime: 30_000,
  });
}

export function useUserPosts(userId: string, kind: string | null) {
  return useInfiniteQuery({
    queryKey: communityKeys.userPosts(userId, kind),
    queryFn: ({ pageParam }) => communityApi.userPosts(userId, kind as never, pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: last => last.next_cursor ?? undefined,
    enabled: !!userId,
  });
}

/** Like / unlike (count updates at once, rolled back on failure) and share (native share sheet, else copy link). */
export function usePostActions() {
  const qc = useQueryClient();
  const toast = useToast();
  const toggleLike = async (post: Post) => {
    const liked = !post.liked_by_me;
    patchPost(qc, post.id, { liked_by_me: liked, like_count: Math.max(0, post.like_count + (liked ? 1 : -1)) });
    try {
      const res = liked ? await communityApi.like(post.id) : await communityApi.unlike(post.id);
      patchPost(qc, post.id, { liked_by_me: liked, like_count: res.like_count });
    } catch (e) {
      patchPost(qc, post.id, { liked_by_me: post.liked_by_me, like_count: post.like_count });
      toast({ tone: 'error', title: 'Couldn’t save that', message: getApiErrorMessage(e) });
    }
  };
  const share = async (post: Post) => {
    if (post.visibility !== 'public') return toast({ tone: 'info', title: 'Followers only', message: 'Only public posts can be shared outside Gymmigo.' });
    try {
      const { url } = await communityApi.share(post.id);
      patchPost(qc, post.id, { share_count: post.share_count + 1 });
      if (navigator.share) await navigator.share({ title: `${post.author.name} on Gymmigo`, url }).catch(() => undefined);
      else {
        await navigator.clipboard?.writeText(url);
        toast({ tone: 'success', title: 'Link copied' });
      }
    } catch (e) {
      toast({ tone: 'error', title: 'Couldn’t share', message: getApiErrorMessage(e) });
    }
  };
  return { toggleLike, share };
}
