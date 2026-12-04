import { useInfiniteQuery, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { communityApi, type CommentPolicy, type FeedTab, type Post, type ProfileTab } from '../../api/community';
import { useToast } from '../../components/kit';
import { getApiErrorMessage } from '../../utils/api';

export const communityKeys = {
  all: ['community'] as const,
  feed: (tab: FeedTab) => ['community', 'feed', tab] as const,
  post: (id: string) => ['community', 'post', id] as const,
  comments: (id: string) => ['community', 'comments', id] as const,
  profile: (id: string) => ['community', 'profile', id] as const,
  userPosts: (id: string, kind: string | null, tab: ProfileTab = 'posts') => ['community', 'user-posts', id, kind, tab] as const,
  settings: ['community', 'settings'] as const,
  requests: ['community', 'follow-requests'] as const,
  people: (list: 'circle' | 'mutes' | 'restricts') => ['community', 'list', list] as const,
  collections: ['community', 'collections'] as const,
  saved: (collectionId: string | null) => ['community', 'saved', collectionId] as const,
  archive: ['community', 'archive'] as const,
  storyArchive: ['community', 'story-archive'] as const,
  tray: ['community', 'tray'] as const,
  stories: (userId: string) => ['community', 'stories', userId] as const,
  highlights: (userId: string) => ['community', 'highlights', userId] as const,
  highlight: (id: string) => ['community', 'highlight', id] as const,
  inbox: ['community', 'tag-inbox'] as const,
  music: (category: string | null, q: string) => ['community', 'music', category, q] as const,
  workouts: ['community', 'workouts'] as const,
  events: (tab: string) => ['community', 'events', tab] as const,
  event: (id: string) => ['community', 'event', id] as const,
  attendees: (id: string) => ['community', 'attendees', id] as const,
  challenges: (tab: string) => ['community', 'challenges', tab] as const,
  challenge: (id: string) => ['community', 'challenge', id] as const,
  search: (q: string, type: string) => ['community', 'search', q, type] as const,
  trending: ['community', 'trending'] as const,
  suggestedPeople: ['community', 'people'] as const,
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

export function useUserPosts(userId: string, kind: string | null, tab: ProfileTab = 'posts', enabled = true) {
  return useInfiniteQuery({
    queryKey: communityKeys.userPosts(userId, kind, tab),
    queryFn: ({ pageParam }) => communityApi.userPosts(userId, kind as never, pageParam, tab),
    initialPageParam: null as string | null,
    getNextPageParam: last => last.next_cursor ?? undefined,
    enabled: !!userId && enabled,
  });
}

export function useCommunitySettings() {
  return useQuery({ queryKey: communityKeys.settings, queryFn: communityApi.settings, staleTime: 60_000 });
}

/** Stories tray (me first, then unseen). */
export function useStoryTray() {
  return useQuery({ queryKey: communityKeys.tray, queryFn: async () => (await communityApi.tray()).items, staleTime: 30_000 });
}

/** Runs an API call, toasts on failure, and refreshes Community caches on success. */
export function useCommunityAction() {
  const qc = useQueryClient();
  const toast = useToast();
  return async <T,>(fn: () => Promise<T>, ok?: { title: string; message?: string }, fail = 'Couldn’t save that'): Promise<T | null> => {
    try {
      const out = await fn();
      if (ok) toast({ tone: 'success', ...ok });
      qc.invalidateQueries({ queryKey: communityKeys.all });
      return out;
    } catch (e) {
      toast({ tone: 'error', title: fail, message: getApiErrorMessage(e) });
      return null;
    }
  };
}

/** Owner and viewer tools from a post's "…" menu (optimistic where it's cheap). */
export function usePostTools() {
  const qc = useQueryClient();
  const toast = useToast();
  const run = useCommunityAction();
  return {
    pin: (p: Post) => run(() => communityApi.pin(p.id, !p.pinned), { title: p.pinned ? 'Unpinned' : 'Pinned to your profile' }),
    archive: (p: Post) =>
      run(() => communityApi.archive(p.id, !p.archived), {
        title: p.archived ? 'Back on your profile' : 'Archived',
        message: p.archived ? undefined : 'Only you can see it. Find it in Me › Archive.',
      }),
    hideLikes: async (p: Post) => {
      const out = await run(() => communityApi.editPost(p.id, { hide_likes: !p.likes_hidden }), {
        title: p.likes_hidden ? 'Like count shown' : 'Like count hidden',
        message: p.likes_hidden ? undefined : 'Only you can see how many people liked it.',
      });
      if (out) patchPost(qc, p.id, out);
    },
    commentPolicy: async (p: Post, policy: CommentPolicy) => {
      const out = await run(() => communityApi.editPost(p.id, { comment_policy: policy }), {
        title: policy === 'off' ? 'Comments turned off' : policy === 'followers' ? 'Followers can comment' : 'Everyone can comment',
      });
      if (out) patchPost(qc, p.id, out);
    },
    save: async (p: Post, collectionId?: string | null) => {
      const was = { saved_by_me: p.saved_by_me, collection_id: p.collection_id };
      patchPost(qc, p.id, { saved_by_me: true, collection_id: collectionId ?? null });
      try {
        await communityApi.save(p.id, collectionId);
        qc.invalidateQueries({ queryKey: ['community', 'saved'] });
        qc.invalidateQueries({ queryKey: communityKeys.collections });
      } catch (e) {
        patchPost(qc, p.id, was);
        toast({ tone: 'error', title: 'Couldn’t save', message: getApiErrorMessage(e) });
      }
    },
    unsave: async (p: Post) => {
      patchPost(qc, p.id, { saved_by_me: false, collection_id: null });
      try {
        await communityApi.unsave(p.id);
        qc.invalidateQueries({ queryKey: ['community', 'saved'] });
        qc.invalidateQueries({ queryKey: communityKeys.collections });
      } catch (e) {
        patchPost(qc, p.id, { saved_by_me: true, collection_id: p.collection_id });
        toast({ tone: 'error', title: 'Couldn’t remove', message: getApiErrorMessage(e) });
      }
    },
    removeTag: (p: Post) => run(() => communityApi.removeMyTag(p.id), { title: 'Tag removed', message: 'It no longer shows on your Tagged tab.' }),
    approveTag: (p: Post) => run(() => communityApi.approveTag(p.id), { title: 'Tag approved', message: 'It shows on your Tagged tab now.' }),
    collab: (p: Post, accept: boolean) =>
      run(() => communityApi.collabAnswer(p.id, accept), accept ? { title: 'You’re a co-author', message: 'It shows on both profiles now.' } : { title: 'Invite declined' }),
  };
}

/** Like / unlike (count updates at once, rolled back on failure) and share (native share sheet, else copy link). */
export function usePostActions() {
  const qc = useQueryClient();
  const toast = useToast();
  const toggleLike = async (post: Post) => {
    const liked = !post.liked_by_me;
    const count = post.like_count == null ? null : Math.max(0, post.like_count + (liked ? 1 : -1));
    patchPost(qc, post.id, { liked_by_me: liked, like_count: count });
    try {
      const res = liked ? await communityApi.like(post.id) : await communityApi.unlike(post.id);
      patchPost(qc, post.id, { liked_by_me: liked, like_count: post.like_count == null ? null : res.like_count });
    } catch (e) {
      patchPost(qc, post.id, { liked_by_me: post.liked_by_me, like_count: post.like_count });
      toast({ tone: 'error', title: 'Couldn’t save that', message: getApiErrorMessage(e) });
    }
  };
  const share = async (post: Post) => {
    if (post.visibility !== 'public') return toast({ tone: 'info', title: post.visibility === 'close_friends' ? 'Training circle only' : 'Followers only', message: 'Only public posts can be shared outside Gymmigo.' });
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
