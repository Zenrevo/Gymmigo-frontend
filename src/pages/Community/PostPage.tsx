import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowUp, MoreHorizontal } from 'lucide-react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { useInfiniteQuery, useQuery, useQueryClient } from '@tanstack/react-query';
import { communityApi, type Comment } from '../../api/community';
import { PostCard } from '../../components/community/Cards';
import { SafetySheet, type SafetyTarget } from '../../components/community/SafetySheet';
import { Sentinel } from '../../components/community/Sentinel';
import { AppBar, Avatar, ErrorState, Skeleton, Spinner, Text, useToast } from '../../components/kit';
import { communityKeys, patchPost } from '../../features/community/hooks';
import { timeAgo } from '../../features/community/logic';
import { getApiErrorMessage } from '../../utils/api';

/** One post with its comments (one level of replies); the composer sits above the keyboard / tab bar. */
export default function PostPage() {
  const { postId = '' } = useParams();
  const { hash } = useLocation();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const toast = useToast();
  const input = useRef<HTMLTextAreaElement>(null);
  const [text, setText] = useState('');
  const [replyTo, setReplyTo] = useState<Comment | null>(null);
  const [sending, setSending] = useState(false);
  const [menu, setMenu] = useState<SafetyTarget | null>(null);
  const post = useQuery({ queryKey: communityKeys.post(postId), queryFn: () => communityApi.post(postId) });
  const comments = useInfiniteQuery({
    queryKey: communityKeys.comments(postId),
    queryFn: ({ pageParam }) => communityApi.comments(postId, pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: last => last.next_cursor ?? undefined,
  });
  useEffect(() => {
    if (hash === '#comment' && post.data) input.current?.focus();
  }, [hash, post.data]);
  const list = useMemo(() => {
    const all = comments.data?.pages.flatMap(p => p.items) ?? [];
    const top = all.filter(c => !c.parent_id);
    return top.flatMap(t => [t, ...all.filter(c => c.parent_id === t.id)]);
  }, [comments.data]);

  const send = async () => {
    const body = text.trim();
    if (!body || sending) return;
    setSending(true);
    try {
      await communityApi.comment(postId, body, replyTo?.parent_id ?? replyTo?.id);
      setText('');
      setReplyTo(null);
      if (post.data) patchPost(qc, postId, { comment_count: post.data.comment_count + 1 });
      await comments.refetch();
    } catch (e) {
      toast({ tone: 'error', title: 'Comment not sent', message: getApiErrorMessage(e) });
    } finally {
      setSending(false);
    }
  };

  if (post.isError) {
    return (
      <div className="mx-auto max-w-[640px]">
        <AppBar caption="Post" backTo="/app/community" />
        <ErrorState title="This post isn’t available" message="It may have been deleted or hidden." onRetry={() => post.refetch()} />
      </div>
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-[640px] flex-col pb-28 md:pb-6">
      <AppBar caption="Post" onBack={() => navigate(-1)} />
      <div className="-mx-4 md:mx-0">
        {post.data ? (
          <PostCard
            post={post.data}
            full
            onMenu={p =>
              setMenu({
                type: 'post', id: p.id, userId: p.author.user_id, userName: p.author.name, mine: p.is_mine,
                onDelete: async () => {
                  await communityApi.deletePost(p.id);
                  qc.invalidateQueries({ queryKey: communityKeys.all });
                  navigate('/app/community', { replace: true });
                },
              })
            }
          />
        ) : (
          <div className="flex flex-col gap-3 p-4">
            <Skeleton className="h-5 w-48" />
            <Skeleton className="aspect-[4/5]" rounded="xl" />
          </div>
        )}
      </div>

      <section aria-label="Comments" className="flex flex-col">
        {list.map(c => (
          <div key={c.id} className={`flex items-start gap-3 py-2 ${c.parent_id ? 'pl-10' : ''}`}>
            <Link to={`/app/community/u/${c.author.user_id}`} aria-label={`${c.author.name}’s profile`}>
              <Avatar name={c.author.name} src={c.author.avatar_url} size={c.parent_id ? 28 : 34} />
            </Link>
            <div className="min-w-0 flex-1">
              <p className="t-callout break-words text-ink">
                <span className="font-bold">{c.author.name} </span>
                {c.text}
              </p>
              <div className="mt-0.5 flex gap-4">
                <span className="t-caption text-ink-subtle">{timeAgo(c.created_at)}</span>
                <button
                  type="button"
                  className="t-caption font-bold text-ink-muted hover:text-ink"
                  onClick={() => {
                    setReplyTo(c);
                    input.current?.focus();
                  }}>
                  Reply
                </button>
              </div>
            </div>
            <button
              type="button"
              aria-label="Comment options"
              className="flex h-9 w-9 items-center justify-center rounded-full text-ink-subtle hover:bg-surface-sunken"
              onClick={() =>
                setMenu({
                  type: 'comment', id: c.id, userId: c.author.user_id, userName: c.author.name, mine: c.can_delete && c.is_mine,
                  onDelete: async () => {
                    await communityApi.deleteComment(c.id);
                    if (post.data) patchPost(qc, postId, { comment_count: Math.max(0, post.data.comment_count - 1) });
                    comments.refetch();
                  },
                })
              }>
              <MoreHorizontal size={16} />
            </button>
          </div>
        ))}
        {!comments.isLoading && !list.length ? (
          <Text variant="footnote" tone="subtle" align="center" className="py-6">
            No comments yet. Say something nice.
          </Text>
        ) : null}
        {comments.hasNextPage ? <Sentinel onVisible={() => !comments.isFetchingNextPage && comments.fetchNextPage()} loading={comments.isFetchingNextPage} /> : null}
      </section>

      <div className="fixed inset-x-0 bottom-[calc(64px+env(safe-area-inset-bottom))] z-20 border-t border-border bg-background px-4 py-2 md:sticky md:bottom-0 md:mt-4 md:rounded-gm-xl md:border">
        {replyTo ? (
          <button type="button" onClick={() => setReplyTo(null)} className="t-caption mb-1 text-ink-muted">
            Replying to {replyTo.author.name} · tap to cancel
          </button>
        ) : null}
        <div className="flex items-end gap-2 rounded-[24px] border border-border bg-surface py-1 pl-4 pr-1 focus-within:border-accent-border">
          <textarea
            ref={input}
            value={text}
            onChange={e => setText(e.target.value)}
            onKeyDown={e => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                send();
              }
            }}
            placeholder="Add a comment…"
            aria-label="Comment"
            maxLength={500}
            rows={1}
            className="t-body max-h-28 min-h-10 flex-1 resize-none bg-transparent py-2 text-ink outline-none placeholder:text-ink-subtle"
          />
          <button
            type="button"
            onClick={send}
            disabled={!text.trim() || sending}
            aria-label="Send comment"
            className={`mb-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${text.trim() ? 'bg-accent text-on-accent' : 'bg-surface-sunken text-ink-subtle'}`}>
            {sending ? <Spinner /> : <ArrowUp size={18} strokeWidth={2.6} />}
          </button>
        </div>
      </div>
      <SafetySheet target={menu} onClose={() => setMenu(null)} />
    </div>
  );
}
