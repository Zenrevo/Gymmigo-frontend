import { useEffect, useState } from 'react';
import { Hash, Search, SearchX, X } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { communityApi, type AuthorCard, type Post, type SearchType } from '../../api/community';
import { ChallengeCard, EventCard, OfficialMark, PostCard } from '../../components/community/Cards';
import { Avatar, Chip, EmptyState, SectionHeader, Skeleton } from '../../components/kit';
import { FollowButton } from '../People/PeopleBits';
import { communityKeys } from '../../features/community/hooks';

const TYPES: { value: SearchType; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'people', label: 'People' },
  { value: 'posts', label: 'Posts' },
  { value: 'events', label: 'Events' },
  { value: 'challenges', label: 'Challenges' },
];

function useDebounced<T>(v: T, ms = 300) {
  const [d, setD] = useState(v);
  useEffect(() => {
    const t = setTimeout(() => setD(v), ms);
    return () => clearTimeout(t);
  }, [v, ms]);
  return d;
}

/** Community › Discover: search people, #tags, posts, events, challenges; trending; people near you. */
export default function DiscoverPage() {
  const [params, setParams] = useSearchParams();
  // The search box follows the URL, so #tag links from posts land here filled in.
  const q = params.get('q') ?? '';
  const [picked, setType] = useState<SearchType>('all');
  const type: SearchType = q.startsWith('#') && picked === 'all' ? 'posts' : picked;
  const query = useDebounced(q.trim());
  const searching = query.replace(/^#/, '').length >= 2;
  const results = useQuery({ queryKey: communityKeys.search(query, type), queryFn: () => communityApi.search(query, type), enabled: searching, staleTime: 15_000 });
  const trending = useQuery({ queryKey: communityKeys.trending, queryFn: communityApi.trending, enabled: !searching });
  const people = useQuery({ queryKey: communityKeys.suggestedPeople, queryFn: communityApi.suggestedPeople, enabled: !searching });
  const r = results.data;
  const nothing = r && !r.people?.length && !r.posts?.length && !r.events?.length && !r.challenges?.length;
  const setQuery = (v: string) => setParams(v ? { q: v } : {}, { replace: true });

  return (
    <div className="mx-auto flex w-full max-w-[640px] flex-col gap-5">
      <h1 className="t-h1 text-ink">Discover</h1>
      <label className="flex h-12 items-center gap-2 rounded-full border border-border bg-surface px-4 focus-within:border-accent-border">
        <Search size={18} className="text-ink-subtle" aria-hidden />
        <input
          value={q}
          onChange={e => setQuery(e.target.value)}
          placeholder="People, #tags, events, challenges"
          aria-label="Search Community"
          autoCapitalize="none"
          enterKeyHint="search"
          className="t-body min-w-0 flex-1 bg-transparent text-ink outline-none placeholder:text-ink-subtle"
        />
        {q ? (
          <button type="button" onClick={() => setQuery('')} aria-label="Clear search" className="flex h-9 w-9 items-center justify-center text-ink-subtle">
            <X size={18} />
          </button>
        ) : null}
      </label>
      {searching ? (
        <>
          <div className="-mx-4 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none]">
            {TYPES.map(t => (
              <Chip key={t.value} label={t.label} selected={type === t.value} onClick={() => setType(t.value)} />
            ))}
          </div>
          {results.isLoading ? <Skeleton className="h-32" rounded="xl" /> : null}
          {nothing ? <EmptyState icon={SearchX} title={`Nothing for “${query}”`} message="Try a shorter word or a #tag." /> : null}
          {r?.people?.length ? (
            <section className="flex flex-col gap-2">
              <SectionHeader label="People" />
              {r.people.map(p => <PersonRow key={p.user_id} person={p} />)}
            </section>
          ) : null}
          {r?.events?.length ? (
            <section className="flex flex-col gap-2">
              <SectionHeader label="Events" />
              {r.events.map(e => <EventCard key={e.id} event={e} />)}
            </section>
          ) : null}
          {r?.challenges?.length ? (
            <section className="flex flex-col gap-2">
              <SectionHeader label="Challenges" />
              {r.challenges.map(c => <ChallengeCard key={c.id} challenge={c} />)}
            </section>
          ) : null}
          {r?.posts?.length ? (
            <section className="-mx-4 flex flex-col md:mx-0 md:gap-4">
              <div className="px-4 md:px-0">
                <SectionHeader label="Posts" />
              </div>
              {r.posts.map(p => <PostCard key={p.id} post={p} />)}
            </section>
          ) : null}
        </>
      ) : (
        <>
          {trending.data?.tags.length ? (
            <section className="flex flex-col gap-2">
              <SectionHeader label="Trending this week" />
              <div className="flex flex-wrap gap-2">
                {trending.data.tags.map(t => (
                  <Chip key={t.tag} icon={<Hash size={14} aria-hidden />} label={`${t.tag} · ${t.count}`} onClick={() => setQuery(`#${t.tag}`)} />
                ))}
              </div>
            </section>
          ) : null}
          {people.data?.items.length ? (
            <section className="flex flex-col gap-2">
              <SectionHeader label={people.data.city ? `People in ${people.data.city}` : 'People to follow'} />
              {people.data.items.slice(0, 6).map(p => <PersonRow key={p.user_id} person={p} />)}
            </section>
          ) : null}
          {trending.data?.posts.length ? (
            <section className="flex flex-col gap-2">
              <SectionHeader label="Top posts" />
              <div className="grid grid-cols-3 gap-0.5 overflow-hidden rounded-gm-lg">
                {trending.data.posts.map(p => <Tile key={p.id} post={p} />)}
              </div>
            </section>
          ) : trending.isLoading ? (
            <Skeleton className="h-48" rounded="xl" />
          ) : (
            <EmptyState icon={Hash} title="Nothing trending yet" message="Posts with the most love this week show up here." />
          )}
        </>
      )}
    </div>
  );
}

function PersonRow({ person: p }: { person: AuthorCard }) {
  return (
    <div className="flex items-center gap-3">
      <Link to={`/app/community/u/${p.user_id}`} className="flex min-w-0 flex-1 items-center gap-3">
        <Avatar name={p.name} src={p.avatar_url} size={44} />
        <span className="min-w-0">
          <span className="flex items-center gap-1">
            <span className="t-subtitle truncate text-ink">{p.name}</span>
            {p.official ? <OfficialMark /> : null}
          </span>
          {p.city || p.username ? <span className="t-caption block truncate text-ink-subtle">{[p.username ? `@${p.username}` : null, p.city].filter(Boolean).join(' · ')}</span> : null}
        </span>
      </Link>
      {!p.is_me ? <FollowButton user={{ ...p, follows_you: false }} /> : null}
    </div>
  );
}

function Tile({ post }: { post: Post }) {
  const m = post.media[0];
  const thumb = m?.type === 'video' ? m.thumb_url : m?.url;
  return (
    <Link to={`/app/community/p/${post.id}`} aria-label={`Post by ${post.author.name}`} className="relative aspect-square overflow-hidden bg-surface-raised">
      {thumb ? (
        <img src={thumb} alt="" loading="lazy" className="h-full w-full object-cover" />
      ) : (
        <span className="t-caption line-clamp-5 p-2 text-ink">{post.text || post.details?.title || post.ref?.title || ''}</span>
      )}
    </Link>
  );
}
