import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowUp, EyeOff, Heart, Lock, MoreHorizontal, Pencil, Pin, Shield } from 'lucide-react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { useInfiniteQuery, useQuery, useQueryClient } from '@tanstack/react-query';
import { communityApi, type Comment, type CommentsPage } from '../../api/community';
import { PostCard, RichText } from '../../components/community/Cards';
import { MentionSuggestions } from '../../components/community/Pickers';
import { usePostMenu } from '../../features/community/menus';
import { communitySheets } from '../../features/community/sheets';
import type { SheetAction } from '../../components/community/SafetySheet';
import { Sentinel } from '../../components/community/Sentinel';
import { AppBar, Avatar, cn, ErrorState, Skeleton, Spinner, Text, useToast } from '../../components/kit';
import { communityKeys, patchPost, useCommunityAction } from '../../features/community/hooks';
import { compact, insertMention, thread, timeAgo } from '../../features/community/logic';
import { getApiErrorMessage } from '../../utils/api';

/**
 * One post with its comments (one level of replies); the composer sits above the tab bar.
 * Comments can be liked, edited for 15 minutes, pinned by the post's author (3 max) and @mention people.
 * The author can open comments hidden by Hidden Words or from restricted accounts.
 */
export default function PostPage() {
  const { postId = '' } = useParams();
  const { hash } = useLocation();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const toast = useToast();
  const run = useCommunityAction();
  const openPostMenu = usePostMenu();
  const input = useRef<HTMLTextAreaElement>(null);
  const [text, setText] = useState('');
  const [cursor, setCursor] = useState(0);
  const [replyTo, setReplyTo] = useState<Comment | null>(null);
  const [editing, setEditing] = useState<Comment | null>(null);
  const [sending, setSending] = useState(false);
  const [hidden, setHidden] = useState(false);
  const post = useQuery({ queryKey: communityKeys.post(postId), queryFn: () => communityApi.post(postId) });
  const comments = useInfiniteQuery({
    queryKey: [...communityKeys.comments(postId), hidden ? 'hidden' : 'shown'],
    queryFn: ({ pageParam }) => communityApi.comments(postId, pageParam, hidden),
    initialPageParam: null as string | null,
    getNextPageParam: (last: CommentsPage) => last.next_cursor ?? undefined,
  });
  const p = post.data;
  const canComment = p?.can_comment !== false;
  const hiddenCount = comments.data?.pages[0]?.hidden_count ?? 0;
  useEffect(() => {
    if (hash === '#comment' && p && canComment) input.current?.focus();
  }, [hash, p, canComment]);
  const list = useMemo(() => thread(comments.data?.pages.flatMap(pg => pg.items) ?? []), [comments.data]);

  const patchComment = (id: string, patch: Partial<Comment>) =>
    qc.setQueriesData({ queryKey: communityKeys.comments(postId) }, (old: unknown) => {
      const o = old as { pages: CommentsPage[] } | undefined;
      if (!o?.pages) return old;
      return { ...o, pages: o.pages.map(pg => ({ ...pg, items: pg.items.map(c => (c.id === id ? { ...c, ...patch } : c)) })) };
    });

  const like = async (c: Comment) => {
    const on = !c.liked_by_me;
    patchComment(c.id, { liked_by_me: on, like_count: Math.max(0, (c.like_count ?? 0) + (on ? 1 : -1)) });
    try {
      const r = await communityApi.likeComment(c.id, on);
      patchComment(c.id, { liked_by_me: r.liked, like_count: r.like_count });
    } catch (e) {
      patchComment(c.id, { liked_by_me: c.liked_by_me, like_count: c.like_count });
      toast({ tone: 'error', title: 'Couldn’t like', message: getApiErrorMessage(e) });
    }
  };

  const send = async () => {
    const body = text.trim();
    if (!body || sending) return;
    setSending(true);
    try {
      if (editing) {
        await communityApi.editComment(editing.id, body);
        setEditing(null);
      } else {
        const c = await communityApi.comment(postId, body, replyTo?.parent_id ?? replyTo?.id);
        if (p && !c.filtered) patchPost(qc, postId, { comment_count: p.comment_count + 1 });
        if (c.filtered === 'hidden_words') toast({ tone: 'info', title: 'Only you can see this comment', message: 'It matched words this person has hidden.' });
      }
      setText('');
      setReplyTo(null);
      await comments.refetch();
    } catch (e) {
      toast({ tone: 'error', title: editing ? 'Couldn’t edit' : 'Comment not sent', message: getApiErrorMessage(e) });
    } finally {
      setSending(false);
    }
  };

  const commentMenu = (c: Comment) => {
    const actions: SheetAction[] = [];
    if (c.can_edit) {
      actions.push({
        key: 'edit',
        icon: Pencil,
        title: 'Edit',
        subtitle: 'Within 15 minutes of posting',
        onPress: () => {
          setEditing(c);
          setReplyTo(null);
          setText(c.text);
          setTimeout(() => input.current?.focus(), 0);
        },
      });
    }
    if (c.can_pin) {
      actions.push({
        key: 'pin',
        icon: Pin,
        title: c.pinned ? 'Unpin' : 'Pin comment',
        subtitle: c.pinned ? undefined : 'Up to 3, shown first',
        onPress: () => void run(() => communityApi.pinComment(c.id, !c.pinned), { title: c.pinned ? 'Unpinned' : 'Pinned' }),
      });
    }
    if (c.filtered && p?.is_mine) {
      actions.push({
        key: 'show',
        icon: EyeOff,
        title: 'Show to everyone',
        subtitle: 'Approve this hidden comment',
        onPress: async () => {
          await run(() => communityApi.showComment(c.id), { title: 'Comment shown' });
          comments.refetch();
        },
      });
    }
    if (p?.is_mine && !c.is_mine) {
      actions.push({
        key: 'restrict',
        icon: Shield,
        title: `Restrict ${c.author.name}`,
        subtitle: 'Their new comments are seen only by them',
        onPress: () => void run(() => communityApi.setRestrict(c.author.user_id, true), { title: 'Restricted' }),
      });
    }
    communitySheets.set({
      menu: {
        type: 'comment',
        id: c.id,
        userId: c.author.user_id,
        userName: c.author.name,
        mine: c.can_delete && c.is_mine,
        actions,
        onDelete: async () => {
          try {
            await communityApi.deleteComment(c.id);
            if (p && !c.filtered) patchPost(qc, postId, { comment_count: Math.max(0, p.comment_count - 1) });
            comments.refetch();
          } catch (e) {
            toast({ tone: 'error', title: 'Couldn’t delete', message: getApiErrorMessage(e) });
          }
        },
      },
    });
  };

  if (post.isError) {
    return (
      <div className="mx-auto max-w-[640px]">
        <AppBar caption="Post" backTo="/app/community" />
        <ErrorState title="This post isn’t available" message="It may have been deleted, archived, or the account is private." onRetry={() => post.refetch()} />
      </div>
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-[640px] flex-col pb-28 md:pb-6">
      <AppBar caption="Post" onBack={() => navigate(-1)} />
      <div className="-mx-4 md:mx-0">
        {p ? (
          <PostCard post={p} full onMenu={x => openPostMenu(x, { onDeleted: () => navigate('/app/community', { replace: true }) })} />
        ) : (
          <div className="flex flex-col gap-3 p-4">
            <Skeleton className="h-5 w-48" />
            <Skeleton className="aspect-[4/5]" rounded="xl" />
          </div>
        )}
      </div>
      {p?.is_mine && (hiddenCount > 0 || hidden) ? (
        <button type="button" onClick={() => setHidden(h => !h)} className="t-footnote flex items-center gap-2 py-2 text-accent-text">
          <EyeOff size={16} className="text-ink-subtle" aria-hidden />
          {hidden ? 'Back to all comments' : `View hidden comments (${hiddenCount})`}
        </button>
      ) : null}

      <section aria-label="Comments" className="flex flex-col">
        {list.map(c => (
          <div key={c.id} className={cn('flex items-start gap-3 py-2', c.parent_id && 'pl-10')}>
            <Link to={`/app/community/u/${c.author.user_id}`} aria-label={`${c.author.name}’s profile`}>
              <Avatar name={c.author.name} src={c.author.avatar_url} size={c.parent_id ? 28 : 34} />
            </Link>
            <div className="min-w-0 flex-1">
              {c.pinned ? <p className="t-caption text-ink-subtle">📌 Pinned by {p?.author.name ?? 'the author'}</p> : null}
              <p className="t-callout font-bold text-ink">{c.author.name}</p>
              <RichText text={c.text} mentions={c.mentions} small />
              {c.filtered ? (
                <p className="t-caption text-warning">
                  {c.filtered === 'restricted' ? 'Restricted: only they and you can see this' : 'Hidden by Hidden Words: only they and you can see this'}
                </p>
              ) : null}
              <div className="mt-0.5 flex gap-4">
                <span className="t-caption text-ink-subtle">
                  {timeAgo(c.created_at)}
                  {c.edited ? ' · Edited' : ''}
                </span>
                {c.like_count ? (
                  <span className="t-caption text-ink-subtle">
                    {compact(c.like_count)} like{c.like_count === 1 ? '' : 's'}
                  </span>
                ) : null}
                {canComment ? (
                  <button
                    type="button"
                    className="t-caption font-bold text-ink-muted hover:text-ink"
                    aria-label={`Reply to ${c.author.name}`}
                    onClick={() => {
                      setEditing(null);
                      setReplyTo(c);
                      if (c.author.username && !text.includes(`@${c.author.username}`)) setText(`@${c.author.username} `);
                      input.current?.focus();
                    }}>
                    Reply
                  </button>
                ) : null}
              </div>
            </div>
            <div className="flex flex-col items-center">
              <button type="button" aria-label="Comment options" className="flex h-8 w-8 items-center justify-center rounded-full text-ink-subtle hover:bg-surface-sunken" onClick={() => commentMenu(c)}>
                <MoreHorizontal size={16} />
              </button>
              <button
                type="button"
                aria-pressed={!!c.liked_by_me}
                aria-label={c.liked_by_me ? 'Unlike comment' : 'Like comment'}
                className={cn('flex h-8 w-8 items-center justify-center rounded-full hover:bg-surface-sunken', c.liked_by_me ? 'text-danger' : 'text-ink-subtle')}
                onClick={() => like(c)}>
                <Heart size={16} className={c.liked_by_me ? 'fill-current' : ''} />
              </button>
            </div>
          </div>
        ))}
        {!comments.isLoading && !list.length ? (
          <Text variant="footnote" tone="subtle" align="center" className="py-6">
            {hidden ? 'No hidden comments.' : canComment ? 'No comments yet. Say something nice.' : 'No comments.'}
          </Text>
        ) : null}
        {comments.hasNextPage ? <Sentinel onVisible={() => !comments.isFetchingNextPage && comments.fetchNextPage()} loading={comments.isFetchingNextPage} /> : null}
      </section>

      {p && !canComment ? (
        <p className="t-footnote flex items-center gap-2 py-3 text-ink-subtle">
          <Lock size={14} aria-hidden />
          {p.comment_policy === 'off' ? 'Comments are turned off.' : `Only people ${p.author.name} follows back can comment.`}
        </p>
      ) : (
        <div className="fixed inset-x-0 bottom-[calc(64px+env(safe-area-inset-bottom))] z-20 flex flex-col gap-1 border-t border-border bg-background px-4 py-2 md:sticky md:bottom-0 md:mt-4 md:rounded-gm-xl md:border">
          <MentionSuggestions
            text={text}
            cursor={cursor}
            onInsert={u => {
              const next = insertMention(text, cursor, u);
              setText(next.text);
              setCursor(next.cursor);
              requestAnimationFrame(() => {
                input.current?.focus();
                input.current?.setSelectionRange(next.cursor, next.cursor);
              });
            }}
          />
          {replyTo || editing ? (
            <button
              type="button"
              onClick={() => {
                setReplyTo(null);
                if (editing) {
                  setEditing(null);
                  setText('');
                }
              }}
              className="t-caption self-start text-ink-muted">
              {editing ? 'Editing your comment' : `Replying to ${replyTo!.author.name}`} · tap to cancel
            </button>
          ) : null}
          <div className="flex items-end gap-2 rounded-[24px] border border-border bg-surface py-1 pl-4 pr-1 focus-within:border-accent-border">
            <textarea
              ref={input}
              value={text}
              onChange={e => {
                setText(e.target.value);
                setCursor(e.target.selectionEnd ?? e.target.value.length);
              }}
              onSelect={e => setCursor(e.currentTarget.selectionEnd ?? 0)}
              onKeyDown={e => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  send();
                }
              }}
              placeholder={p?.comment_policy === 'followers' ? 'Add a comment (followers only)…' : 'Add a comment…'}
              aria-label={editing ? 'Edit comment' : 'Comment'}
              maxLength={500}
              rows={1}
              className="t-body max-h-28 min-h-10 flex-1 resize-none bg-transparent py-2 text-ink outline-none placeholder:text-ink-subtle"
            />
            <button
              type="button"
              onClick={send}
              disabled={!text.trim() || sending}
              aria-label={editing ? 'Save comment' : 'Send comment'}
              className={cn('mb-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full', text.trim() ? 'bg-accent text-on-accent' : 'bg-surface-sunken text-ink-subtle')}>
              {sending ? <Spinner /> : <ArrowUp size={18} strokeWidth={2.6} />}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
