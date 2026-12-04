import { useEffect, useRef, useState } from 'react';
import { Heart, Play, UserRound, Volume2, VolumeX } from 'lucide-react';
import type { MediaItem, PeopleTag } from '../../api/community';
import { tagsOn } from '../../features/community/logic';
import { TagBubbles } from './PostExtras';

const ratio = (m: MediaItem) => (m.w && m.h ? Math.max(0.8, Math.min(1.91, m.w / m.h)) : m.type === 'video' ? 0.8 : 0.8);

/** Inline video: muted autoplay while on screen (iPhone-safe: playsInline), tap to pause, sound toggle. */
function VideoTile({ item }: { item: MediaItem }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [muted, setMuted] = useState(true);
  const [paused, setPaused] = useState(true);
  useEffect(() => {
    const v = ref.current;
    if (!v || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.intersectionRatio >= 0.6) v.play().then(() => setPaused(false)).catch(() => setPaused(true));
        else {
          v.pause();
          setPaused(true);
        }
      },
      { threshold: [0, 0.6, 1] },
    );
    io.observe(v);
    return () => io.disconnect();
  }, []);
  const toggle = () => {
    const v = ref.current;
    if (!v) return;
    if (v.paused) v.play().then(() => setPaused(false)).catch(() => undefined);
    else {
      v.pause();
      setPaused(true);
    }
  };
  return (
    <div className="relative w-full overflow-hidden bg-black" style={{ aspectRatio: String(ratio(item)) }}>
      <video
        ref={ref}
        src={item.url}
        poster={item.thumb_url}
        muted={muted}
        loop
        playsInline
        preload="metadata"
        onClick={toggle}
        className="h-full w-full object-cover"
        aria-label={`Video${item.alt ? `: ${item.alt}` : ''}. Tap to play or pause`}
      />
      {paused ? (
        <span className="pointer-events-none absolute inset-0 flex items-center justify-center text-white" aria-hidden>
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-black/50">
            <Play size={26} fill="currentColor" />
          </span>
        </span>
      ) : null}
      <button
        type="button"
        onClick={() => setMuted(m => !m)}
        aria-label={muted ? 'Sound on' : 'Sound off'}
        className="absolute bottom-3 right-3 flex h-9 w-9 items-center justify-center rounded-full bg-black/55 text-white">
        {muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
      </button>
      {item.duration_s ? (
        <span className="t-caption pointer-events-none absolute bottom-3 left-3 rounded-md bg-black/55 px-2 py-0.5 text-white">
          0:{String(Math.round(item.duration_s)).padStart(2, '0')}
        </span>
      ) : null}
    </div>
  );
}

/** Photos as a swipe carousel (scroll-snap, works with touch and trackpads), or one video. Double-tap/click likes. */
export function PostMedia({
  media,
  onDoubleTap,
  tags,
  viewerId,
  isAuthor = false,
}: {
  media: MediaItem[];
  onDoubleTap?: () => void;
  tags?: PeopleTag[];
  viewerId?: string;
  isAuthor?: boolean;
}) {
  const [index, setIndex] = useState(0);
  const [burst, setBurst] = useState(false);
  const [showTags, setShowTags] = useState(false);
  const track = useRef<HTMLDivElement>(null);
  const tapTimer = useRef<number | undefined>(undefined);
  if (!media.length) return null;
  if (media[0].type === 'video') return <VideoTile item={media[0]} />;
  const like = () => {
    if (!onDoubleTap) return;
    onDoubleTap();
    setBurst(true);
    setTimeout(() => setBurst(false), 650);
  };
  const here = tagsOn(tags, index, viewerId, isAuthor);
  // One tap shows who's tagged (like Instagram); a quick second tap is a like instead.
  const tap = () => {
    if (!(tags ?? []).some(t => t.x != null)) return;
    window.clearTimeout(tapTimer.current);
    tapTimer.current = window.setTimeout(() => setShowTags(v => !v), 260);
  };
  const dbl = () => {
    window.clearTimeout(tapTimer.current);
    like();
  };
  const go = (i: number) => track.current?.scrollTo({ left: i * track.current.clientWidth, behavior: 'smooth' });
  return (
    <div className="relative">
      <div
        ref={track}
        onScroll={e => setIndex(Math.round(e.currentTarget.scrollLeft / Math.max(1, e.currentTarget.clientWidth)))}
        onClick={tap}
        onDoubleClick={dbl}
        className="flex snap-x snap-mandatory overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        style={{ aspectRatio: String(ratio(media[0])) }}>
        {media.map((m, i) => {
          const who = tagsOn(tags, i, viewerId, isAuthor).map(t => t.user?.name).filter(Boolean).join(', ');
          return (
            <div key={m.url + i} className="relative h-full w-full shrink-0 snap-center">
              <img
                src={m.url}
                alt={`${m.alt || `Photo ${i + 1} of ${media.length}`}${who ? `. Tagged: ${who}` : ''}`}
                loading="lazy"
                draggable={false}
                className="h-full w-full bg-surface-sunken object-cover"
              />
              {showTags && i === index ? <TagBubbles tags={tagsOn(tags, i, viewerId, isAuthor)} /> : null}
            </div>
          );
        })}
      </div>
      {here.length ? (
        <button
          type="button"
          onClick={() => setShowTags(v => !v)}
          aria-pressed={showTags}
          aria-label={showTags ? 'Hide tags' : 'Show tagged people'}
          className="absolute left-3 top-3 flex h-8 w-8 items-center justify-center rounded-full bg-black/60 text-white">
          <UserRound size={16} />
        </button>
      ) : null}
      {burst ? (
        <span className="pointer-events-none absolute inset-0 flex items-center justify-center text-white" aria-hidden>
          <Heart size={88} fill="currentColor" className="animate-pop-in drop-shadow-lg" />
        </span>
      ) : null}
      {media.length > 1 ? (
        <>
          <span className="t-caption pointer-events-none absolute right-3 top-3 rounded-full bg-black/55 px-2 py-0.5 text-white">
            {index + 1}/{media.length}
          </span>
          <div className="mt-2 flex justify-center gap-1.5">
            {media.map((_, i) => (
              <button
                key={i}
                type="button"
                aria-label={`Photo ${i + 1}`}
                onClick={() => go(i)}
                className={`h-1.5 rounded-full transition-all ${i === index ? 'w-4 bg-accent' : 'w-1.5 bg-border-strong'}`}
              />
            ))}
          </div>
        </>
      ) : null}
    </div>
  );
}

/** Transformation: before and after side by side. */
export function BeforeAfter({ media }: { media: MediaItem[] }) {
  return (
    <div className="grid grid-cols-2 gap-0.5">
      {media.slice(0, 2).map(m => (
        <div key={m.url + m.label} className="relative aspect-[3/4] overflow-hidden bg-surface-sunken">
          <img src={m.url} alt={m.label === 'after' ? 'After' : 'Before'} loading="lazy" className="h-full w-full object-cover" />
          <span className={`t-label-sm absolute left-2 top-2 rounded-md px-2 py-1 text-white ${m.label === 'after' ? 'bg-accent' : 'bg-black/60'}`}>
            {m.label === 'after' ? 'After' : 'Before'}
            {m.taken_on ? ` · ${new Date(m.taken_on).toLocaleDateString('en-IN', { month: 'short', year: '2-digit' })}` : ''}
          </span>
        </div>
      ))}
    </div>
  );
}
