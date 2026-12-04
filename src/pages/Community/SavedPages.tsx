import { useMemo, useState } from 'react';
import { Bookmark, Inbox, MoreHorizontal, Pencil, Plus, Trash2 } from 'lucide-react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useInfiniteQuery, useQuery, useQueryClient } from '@tanstack/react-query';
import { communityApi } from '../../api/community';
import { PostCard } from '../../components/community/Cards';
import { usePostMenu } from '../../features/community/menus';
import { communitySheets } from '../../features/community/sheets';
import { Sentinel } from '../../components/community/Sentinel';
import { AppBar, Button, confirmDialog, EmptyState, IconButton, SegmentedControl, Sheet, Skeleton, Spinner, Text, TextField, useToast } from '../../components/kit';
import { communityKeys, usePostTools } from '../../features/community/hooks';
import { mergePages, storyLeft } from '../../features/community/logic';
import { getApiErrorMessage } from '../../utils/api';

/** Saved: All saved plus your private collections ("Leg day ideas", "Meal prep"). */
export function SavedPage() {
  const qc = useQueryClient();
  const toast = useToast();
  const [naming, setNaming] = useState(false);
  const [name, setName] = useState('');
  const q = useQuery({ queryKey: communityKeys.collections, queryFn: communityApi.collections });
  const create = async () => {
    try {
      await communityApi.createCollection(name.trim());
      setName('');
      setNaming(false);
      qc.invalidateQueries({ queryKey: communityKeys.collections });
    } catch (e) {
      toast({ tone: 'error', title: 'Couldn’t create it', message: getApiErrorMessage(e) });
    }
  };
  const cards = q.data ? [{ id: 'all', name: 'All saved', count: q.data.all.count, cover_url: q.data.all.cover_url }, ...q.data.items] : [];
  return (
    <div className="mx-auto flex w-full max-w-[640px] flex-col gap-4">
      <AppBar caption="Saved" backTo="/app/community/u/me" right={<IconButton icon={Plus} label="New collection" onClick={() => setNaming(true)} />} />
      <Text variant="footnote" tone="muted">
        Only you can see what you’ve saved.
      </Text>
      {q.isLoading ? <Skeleton className="aspect-square w-1/2" rounded="xl" /> : null}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {cards.map(c => (
          <Link key={c.id} to={`/app/community/saved/${c.id}`} className="flex min-w-0 flex-col gap-1" aria-label={`${c.name}, ${c.count} saved`}>
            <span className="flex aspect-square items-center justify-center overflow-hidden rounded-gm-xl bg-surface-sunken">
              {c.cover_url ? <img src={c.cover_url} alt="" className="h-full w-full object-cover" /> : <Bookmark size={28} className="text-ink-subtle" aria-hidden />}
            </span>
            <span className="t-subtitle truncate text-ink">{c.name}</span>
            <span className="t-caption text-ink-subtle">{c.count} saved</span>
          </Link>
        ))}
      </div>
      {q.data && !q.data.all.count ? <EmptyState icon={Bookmark} title="Nothing saved yet" message="Tap Save on a post (or right-click it to choose a collection) to keep workouts, recipes and tips." /> : null}
      <Sheet open={naming} onClose={() => setNaming(false)} title="New collection" footer={<Button label="Create" onClick={create} disabled={!name.trim()} fullWidth />}>
        <TextField label="Name" placeholder="e.g. Leg day ideas" value={name} onChange={e => setName(e.target.value)} maxLength={40} autoFocus />
      </Sheet>
    </div>
  );
}

/** Posts in one collection (/saved/:collectionId, "all" = All saved); collections can be renamed or deleted (posts stay saved). */
export function CollectionPage() {
  const { collectionId: raw = 'all' } = useParams();
  const collectionId = raw === 'all' ? null : raw;
  const navigate = useNavigate();
  const qc = useQueryClient();
  const toast = useToast();
  const openMenu = usePostMenu();
  const cols = useQuery({ queryKey: communityKeys.collections, queryFn: communityApi.collections });
  const current = cols.data?.items.find(c => c.id === collectionId);
  const [renaming, setRenaming] = useState<string | null>(null);
  const q = useInfiniteQuery({
    queryKey: communityKeys.saved(collectionId),
    queryFn: ({ pageParam }) => communityApi.saved(collectionId, pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: last => last.next_cursor ?? undefined,
  });
  const list = useMemo(() => mergePages(q.data?.pages), [q.data]);
  const title = collectionId ? current?.name ?? 'Collection' : 'All saved';
  const rename = async () => {
    if (!collectionId || !renaming?.trim()) return;
    try {
      await communityApi.renameCollection(collectionId, renaming.trim());
      setRenaming(null);
      qc.invalidateQueries({ queryKey: communityKeys.collections });
    } catch (e) {
      toast({ tone: 'error', title: 'Couldn’t rename', message: getApiErrorMessage(e) });
    }
  };
  const remove = async () => {
    if (!collectionId) return;
    if (!(await confirmDialog({ title: `Delete “${title}”?`, message: 'The posts stay in All saved.', confirmLabel: 'Delete', tone: 'danger' }))) return;
    try {
      await communityApi.deleteCollection(collectionId);
      qc.invalidateQueries({ queryKey: communityKeys.collections });
      navigate('/app/community/saved', { replace: true });
    } catch (e) {
      toast({ tone: 'error', title: 'Couldn’t delete', message: getApiErrorMessage(e) });
    }
  };
  const menu = () =>
    communitySheets.set({
      menu: {
        type: 'post',
        id: collectionId ?? '',
        mine: true,
        actions: [
          { key: 'rename', icon: Pencil, title: 'Rename', onPress: () => setRenaming(title) },
          { key: 'delete', icon: Trash2, title: 'Delete collection', subtitle: 'Posts stay in All saved', destructive: true, onPress: () => void remove() },
        ],
      },
    });
  return (
    <div className="mx-auto flex w-full max-w-[640px] flex-col gap-4">
      <AppBar caption={title} backTo="/app/community/saved" right={collectionId ? <IconButton icon={MoreHorizontal} label="Collection options" onClick={menu} /> : undefined} />
      <div className="-mx-4 flex flex-col md:mx-0 md:gap-4">
        {q.isLoading ? (
          <div className="flex justify-center p-6">
            <Spinner />
          </div>
        ) : !list.length ? (
          <EmptyState icon={Bookmark} title="Nothing here yet" />
        ) : (
          list.map(p => <PostCard key={p.id} post={p} onMenu={x => openMenu(x)} />)
        )}
        {list.length ? <Sentinel onVisible={() => q.hasNextPage && !q.isFetchingNextPage && q.fetchNextPage()} loading={q.isFetchingNextPage} done={!q.hasNextPage} doneLabel="" /> : null}
      </div>
      <Sheet open={renaming != null} onClose={() => setRenaming(null)} title="Rename collection" footer={<Button label="Save" onClick={rename} disabled={!renaming?.trim()} fullWidth />}>
        <TextField label="Name" value={renaming ?? ''} onChange={e => setRenaming(e.target.value)} maxLength={40} autoFocus />
      </Sheet>
    </div>
  );
}

/** Archive: posts you hid from your profile, and every story you've shared (kept after 24 hours, only for you). */
export function ArchivePage() {
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') === 'stories' ? 'stories' : 'posts';
  const openMenu = usePostMenu();
  const posts = useInfiniteQuery({
    queryKey: communityKeys.archive,
    queryFn: ({ pageParam }) => communityApi.archived(pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: last => last.next_cursor ?? undefined,
    enabled: tab === 'posts',
  });
  const stories = useInfiniteQuery({
    queryKey: communityKeys.storyArchive,
    queryFn: ({ pageParam }) => communityApi.storyArchive(pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: last => last.next_cursor ?? undefined,
    enabled: tab === 'stories',
  });
  const postList = useMemo(() => mergePages(posts.data?.pages), [posts.data]);
  const storyList = useMemo(() => stories.data?.pages.flatMap(p => p.items) ?? [], [stories.data]);
  return (
    <div className="mx-auto flex w-full max-w-[640px] flex-col gap-4">
      <AppBar caption="Archive" backTo="/app/community/u/me" />
      <SegmentedControl<'posts' | 'stories'>
        aria-label="Archive"
        value={tab}
        onChange={v => setParams(v === 'stories' ? { tab: 'stories' } : {}, { replace: true })}
        options={[
          { value: 'posts', label: 'Posts' },
          { value: 'stories', label: 'Stories' },
        ]}
      />
      <Text variant="caption" tone="subtle">
        {tab === 'posts' ? 'Only you can see archived posts. Use “Show on profile” to bring one back.' : 'Your stories stay here after 24 hours. Add them to a highlight to show them on your profile.'}
      </Text>
      {tab === 'posts' ? (
        <div className="-mx-4 flex flex-col md:mx-0 md:gap-4">
          {posts.isLoading ? <Skeleton className="m-4 h-48" rounded="xl" /> : !postList.length ? <EmptyState icon={Inbox} title="No archived posts" /> : postList.map(p => <PostCard key={p.id} post={p} onMenu={x => openMenu(x)} />)}
          {postList.length ? <Sentinel onVisible={() => posts.hasNextPage && !posts.isFetchingNextPage && posts.fetchNextPage()} loading={posts.isFetchingNextPage} done={!posts.hasNextPage} doneLabel="" /> : null}
        </div>
      ) : (
        <>
          <Button label="New highlight" size="sm" variant="secondary" to="/app/community/highlights/new" />
          {stories.isLoading ? <Skeleton className="h-48" rounded="xl" /> : null}
          {stories.data && !storyList.length ? <EmptyState icon={Inbox} title="No stories yet" /> : null}
          <div className="grid grid-cols-3 gap-1">
            {storyList.map(s => (
              <Link key={s.id} to={`/app/community/stories?story=${s.id}`} className="relative aspect-[9/16] overflow-hidden rounded-gm-sm bg-surface-sunken" aria-label={`Story from ${new Date(s.created_at).toLocaleDateString('en-IN')}`}>
                <img src={s.media.thumb_url ?? s.media.url} alt="" className="h-full w-full object-cover" loading="lazy" />
                <span className="t-caption absolute bottom-1 left-1 rounded bg-black/60 px-1.5 text-white">
                  {s.expired ? new Date(s.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) : `${storyLeft(s.expires_at)} left`}
                </span>
              </Link>
            ))}
          </div>
          {storyList.length ? <Sentinel onVisible={() => stories.hasNextPage && !stories.isFetchingNextPage && stories.fetchNextPage()} loading={stories.isFetchingNextPage} done={!stories.hasNextPage} doneLabel="" /> : null}
        </>
      )}
    </div>
  );
}

/** Tags waiting for your approval and training-partner invites. */
export function TagInboxPage() {
  const tools = usePostTools();
  const tags = useQuery({ queryKey: [...communityKeys.inbox, 'tags'], queryFn: async () => (await communityApi.pendingTags()).items });
  const invites = useQuery({ queryKey: [...communityKeys.inbox, 'collabs'], queryFn: async () => (await communityApi.collabInvites()).items });
  const refresh = () => {
    tags.refetch();
    invites.refetch();
  };
  const loading = tags.isLoading || invites.isLoading;
  return (
    <div className="mx-auto flex w-full max-w-[640px] flex-col gap-4">
      <AppBar caption="Tags & invites" backTo="/app/community/privacy" />
      {loading ? (
        <div className="flex justify-center p-6">
          <Spinner />
        </div>
      ) : null}
      {invites.data?.length ? (
        <section className="flex flex-col gap-2">
          <Text variant="label" tone="subtle">
            Co-author invites
          </Text>
          {invites.data.map(p => (
            <div key={p.id} className="-mx-4 flex flex-col gap-2 md:mx-0">
              <PostCard post={p} />
              <div className="flex gap-2 px-4 md:px-0">
                <Button label="Accept" size="sm" className="flex-1" onClick={async () => { await tools.collab(p, true); refresh(); }} />
                <Button label="Decline" size="sm" variant="secondary" className="flex-1" onClick={async () => { await tools.collab(p, false); refresh(); }} />
              </div>
            </div>
          ))}
        </section>
      ) : null}
      {tags.data?.length ? (
        <section className="flex flex-col gap-2">
          <Text variant="label" tone="subtle">
            Tags to approve
          </Text>
          {tags.data.map(p => (
            <div key={p.id} className="-mx-4 flex flex-col gap-2 md:mx-0">
              <PostCard post={p} />
              <div className="flex gap-2 px-4 md:px-0">
                <Button label="Show on my profile" size="sm" className="flex-1" onClick={async () => { await tools.approveTag(p); refresh(); }} />
                <Button label="Remove tag" size="sm" variant="secondary" className="flex-1" onClick={async () => { await tools.removeTag(p); refresh(); }} />
              </div>
            </div>
          ))}
        </section>
      ) : null}
      {!loading && !tags.data?.length && !invites.data?.length ? <EmptyState icon={Inbox} title="All clear" message="Tags waiting for approval and training-partner invites show here." /> : null}
    </div>
  );
}
