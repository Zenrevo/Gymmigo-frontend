import { useMemo, useState } from 'react';
import { CalendarDays, Plus, Target, Trophy, Users } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { communityApi, type FeedTab, type Post } from '../../api/community';
import { PostCard } from '../../components/community/Cards';
import { SafetySheet, type SafetyTarget } from '../../components/community/SafetySheet';
import { Sentinel } from '../../components/community/Sentinel';
import { Button, EmptyState, ErrorState, SegmentedControl, Sheet, Skeleton, Text, useToast } from '../../components/kit';
import { safeStorage } from '../../features/today/store';
import { communityKeys, useFeed } from '../../features/community/hooks';
import { mergePages } from '../../features/community/logic';

const WELCOME_KEY = 'gymmigo_community_welcomed';

/** Community › Feed: For you / Following, endless scroll. */
export default function FeedPage() {
  const [tab, setTab] = useState<FeedTab>('for_you');
  const feed = useFeed(tab);
  const qc = useQueryClient();
  const toast = useToast();
  const posts = useMemo(() => mergePages(feed.data?.pages), [feed.data]);
  const [menu, setMenu] = useState<SafetyTarget | null>(null);
  const [welcome, setWelcome] = useState(() => safeStorage.get(WELCOME_KEY) !== '1');
  const closeWelcome = () => {
    safeStorage.set(WELCOME_KEY, '1');
    setWelcome(false);
  };
  const openMenu = (p: Post) =>
    setMenu({
      type: 'post', id: p.id, userId: p.author.user_id, userName: p.author.name, mine: p.is_mine,
      onDelete: async () => {
        await communityApi.deletePost(p.id);
        qc.invalidateQueries({ queryKey: communityKeys.all });
        toast({ tone: 'success', title: 'Post deleted' });
      },
    });

  return (
    <div className="mx-auto flex w-full max-w-[640px] flex-col gap-4">
      <div className="flex items-center justify-between gap-3">
        <h1 className="t-h1 text-ink">Community</h1>
        <Button label="Create" icon={Plus} size="sm" to="/app/community/new" className="hidden md:inline-flex" />
      </div>
      <SegmentedControl<FeedTab>
        aria-label="Feed"
        value={tab}
        onChange={setTab}
        options={[
          { value: 'for_you', label: 'For you' },
          { value: 'following', label: 'Following' },
        ]}
      />
      <div className="-mx-4 flex flex-col md:mx-0 md:gap-4">
        {feed.isLoading ? (
          [0, 1].map(i => (
            <div key={i} className="flex flex-col gap-3 p-4">
              <Skeleton className="h-5 w-48" />
              <Skeleton className="aspect-[4/5] w-full" rounded="xl" />
            </div>
          ))
        ) : feed.isError ? (
          <ErrorState title="Couldn’t load the feed" onRetry={() => feed.refetch()} />
        ) : !posts.length ? (
          <EmptyState
            icon={Users}
            title={tab === 'following' ? 'Follow people to fill this' : 'Be the first to post'}
            message={tab === 'following' ? 'Posts from people you follow show here.' : 'Share a workout, a progress photo or start a challenge.'}
            actionLabel={tab === 'following' ? 'Find people' : 'Create a post'}
            actionTo={tab === 'following' ? '/app/community/discover' : '/app/community/new'}
          />
        ) : (
          posts.map(p => <PostCard key={p.id} post={p} onMenu={openMenu} />)
        )}
        {posts.length ? (
          <Sentinel onVisible={() => feed.hasNextPage && !feed.isFetchingNextPage && feed.fetchNextPage()} loading={feed.isFetchingNextPage} done={!feed.hasNextPage} />
        ) : null}
      </div>
      <SafetySheet target={menu} onClose={() => setMenu(null)} />
      <Sheet open={welcome} onClose={closeWelcome} eyebrow="NEW" title="Welcome to Community" footer={<Button label="Let’s go" fullWidth onClick={closeWelcome} />}>
        <div className="flex flex-col gap-4">
          <Text tone="muted">Your fitness crew in one place. Switch back to Fitness any time from the pill at the top.</Text>
          {[
            [Trophy, 'Share wins, progress photos and videos. Transformations are visible to followers only unless you choose public.'],
            [Target, 'Join challenges: progress fills itself from your check-ins, logs and runs.'],
            [CalendarDays, 'Find events and group runs near you, or host your own.'],
          ].map(([Icon, t]) => {
            const I = Icon as typeof Trophy;
            return (
              <div key={t as string} className="flex items-start gap-3">
                <I size={20} className="mt-0.5 shrink-0 text-accent" aria-hidden />
                <Text variant="callout">{t as string}</Text>
              </div>
            );
          })}
        </div>
      </Sheet>
    </div>
  );
}
