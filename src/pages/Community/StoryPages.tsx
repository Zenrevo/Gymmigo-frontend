import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  Bookmark,
  CalendarClock,
  Check,
  Dumbbell,
  Eye,
  Hash,
  ImagePlus,
  MapPin,
  MessageCircle,
  MoreHorizontal,
  Music2,
  Plus,
  Send,
  Sticker as StickerIcon,
  Target,
  Trash2,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useInfiniteQuery, useQuery, useQueryClient } from '@tanstack/react-query';
import { communityApi, type MediaItem, type NewSticker, type PostMusicInput, type Sticker, type Story, type WorkoutCard } from '../../api/community';
import { MusicSheet, PeopleSheet, PlaceSheet, WorkoutSheet } from '../../components/community/Pickers';
import { MusicChip, WorkoutCardView } from '../../components/community/PostExtras';
import { communitySheets } from '../../features/community/sheets';
import type { SheetAction } from '../../components/community/SafetySheet';
import { Avatar, Button, Chip, cn, confirmDialog, DateField, EmptyState, ListGroup, ListItem, Sheet, Spinner, Text, TextField, TimeField, useToast } from '../../components/kit';
import { useAuth } from '../../context/AuthContext';
import { communityKeys, useCommunityAction } from '../../features/community/hooks';
import { countdownLabel, firstUnseen, STORY_REACTIONS, stickerLabel, storyDuration, storyStep, timeAgo } from '../../features/community/logic';
import { describe, uploadBlob, videoCover, type LocalMedia } from '../../features/community/upload';
import { getApiErrorMessage } from '../../utils/api';

/** Full-screen black stage (above the app's bars), centred 9:16 frame on wide screens. */
function Stage({ children, label }: { children: ReactNode; label: string }) {
  return (
    <div className="fixed inset-0 z-[60] flex flex-col items-center bg-black pb-[env(safe-area-inset-bottom)] pt-[env(safe-area-inset-top)] text-white" role="dialog" aria-modal="true" aria-label={label}>
      <div className="flex h-full w-full max-w-[min(100vw,calc((100dvh-72px)*9/16))] flex-col">{children}</div>
    </div>
  );
}

// ─── Viewer ─────────────────────────────────────────────────────────────────

/**
 * Plays one list of stories: progress bars, tap left/right (or arrow keys), hold (or space) to pause, stickers,
 * reactions and replies — or, for your own, views and answers. Runs off either end via onPrev / onNext.
 */
function StoryPlayer({
  stories,
  initialIndex,
  onNext,
  onPrev,
  onClose,
  title,
  extraMenu,
}: {
  stories: Story[];
  initialIndex: number;
  onNext: () => void;
  onPrev: () => void;
  onClose: () => void;
  title?: string;
  extraMenu?: SheetAction[];
}) {
  const qc = useQueryClient();
  const toast = useToast();
  const run = useCommunityAction();
  const navigate = useNavigate();
  const [index, setIndex] = useState(Math.min(initialIndex, Math.max(0, stories.length - 1)));
  const [elapsed, setElapsed] = useState(0);
  const [held, setHeld] = useState(false);
  const [loading, setLoading] = useState(true);
  const [typing, setTyping] = useState(false);
  const [muted, setMuted] = useState(true);
  const [reply, setReply] = useState('');
  const [sheet, setSheet] = useState<'viewers' | 'answer' | 'highlight' | null>(null);
  const [answerFor, setAnswerFor] = useState<Sticker | null>(null);
  const [patched, setPatched] = useState<Record<string, Story>>({});
  const seen = useRef(new Set<string>());
  const holdTimer = useRef<number | undefined>(undefined);
  const wasHold = useRef(false);
  const menuOpen = communitySheets.use(s => !!s.menu);
  const story = stories[index] ? patched[stories[index].id] ?? stories[index] : null;
  const paused = held || loading || typing || !!sheet || menuOpen;
  const total = story ? storyDuration(story) * 1000 : 1;

  // A new story starts from zero and waits for its photo or video to load.
  const [shownId, setShownId] = useState(story?.id);
  if (story?.id !== shownId) {
    setShownId(story?.id);
    setElapsed(0);
    setLoading(true);
  }
  const elapsedRef = useRef(0);
  useEffect(() => {
    elapsedRef.current = 0;
    if (story && !story.is_mine && !seen.current.has(story.id)) {
      seen.current.add(story.id);
      communityApi.viewStory(story.id).then(() => qc.invalidateQueries({ queryKey: communityKeys.tray })).catch(() => undefined);
    }
  }, [story?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const step = (dir: 1 | -1) => {
    const next = storyStep({ author: 0, story: index }, [stories.length], dir);
    if (!next) return onNext();
    if (dir === -1 && index === 0) return onPrev();
    setIndex(next.story);
  };
  const stepRef = useRef(step);
  useEffect(() => {
    stepRef.current = step;
  });

  // Progress ticks every 50 ms while playing; at the end, on to the next story.
  useEffect(() => {
    if (paused || !story) return;
    const t = window.setInterval(() => {
      elapsedRef.current += 50;
      if (elapsedRef.current >= total) {
        window.clearInterval(t);
        stepRef.current(1);
      } else setElapsed(elapsedRef.current);
    }, 50);
    return () => window.clearInterval(t);
  }, [paused, story, total]);

  // Keyboard: ← → to move, space to pause, Esc to close (not while typing a reply).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (typing || sheet || menuOpen) return;
      if (e.key === 'ArrowRight') step(1);
      else if (e.key === 'ArrowLeft') step(-1);
      else if (e.key === 'Escape') onClose();
      else if (e.key === ' ') {
        e.preventDefault();
        setHeld(h => !h);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  if (!story) return null;

  const react = async (emoji: string) => {
    try {
      await communityApi.reactStory(story.id, emoji);
      setPatched(p => ({ ...p, [story.id]: { ...story, my_reaction: emoji } }));
      toast({ tone: 'success', title: `Sent ${emoji}` });
    } catch (e) {
      toast({ tone: 'error', title: 'Couldn’t react', message: getApiErrorMessage(e) });
    }
  };
  const sendReply = async () => {
    const t = reply.trim();
    if (!t) return;
    try {
      await communityApi.replyStory(story.id, t);
      setReply('');
      setTyping(false);
      toast({ tone: 'success', title: 'Reply sent', message: 'Only they can see it.' });
    } catch (e) {
      toast({ tone: 'error', title: 'Couldn’t send', message: getApiErrorMessage(e) });
    }
  };
  const answer = async (s: Sticker, body: { option_index?: number; text?: string }) => {
    try {
      const next = await communityApi.answerStory(story.id, s.id, body);
      setPatched(p => ({ ...p, [story.id]: next }));
      if (body.text) toast({ tone: 'success', title: 'Answer sent' });
    } catch (e) {
      toast({ tone: 'error', title: 'Couldn’t send', message: getApiErrorMessage(e) });
    }
  };
  const openMenu = () =>
    communitySheets.set({
      menu: {
        type: 'story',
        id: story.id,
        userId: story.author.user_id,
        userName: story.author.name,
        mine: story.is_mine,
        actions: [
          ...(extraMenu ?? []),
          ...(story.is_mine
            ? [{ key: 'highlight', icon: Bookmark, title: 'Add to highlight', onPress: () => setSheet('highlight') }]
            : [{ key: 'mute', icon: VolumeX, title: `Mute ${story.author.name}’s stories`, onPress: () => void run(() => communityApi.mute(story.author.user_id, false, true), { title: 'Stories muted' }) }]),
        ],
        onDelete: async () => {
          try {
            await communityApi.deleteStory(story.id);
            qc.invalidateQueries({ queryKey: communityKeys.all });
            toast({ tone: 'success', title: 'Story deleted' });
            onClose();
          } catch (e) {
            toast({ tone: 'error', title: 'Couldn’t delete', message: getApiErrorMessage(e) });
          }
        },
      },
    });

  // Tap left third = back, elsewhere = next; press and hold = pause.
  const down = () => {
    wasHold.current = false;
    holdTimer.current = window.setTimeout(() => {
      wasHold.current = true;
      setHeld(true);
    }, 180);
  };
  const up = (e: React.PointerEvent<HTMLDivElement>) => {
    window.clearTimeout(holdTimer.current);
    if (wasHold.current) {
      setHeld(false);
      return;
    }
    const r = e.currentTarget.getBoundingClientRect();
    step(e.clientX - r.left < r.width / 3 ? -1 : 1);
  };

  return (
    <>
      <div className="relative min-h-0 flex-1 overflow-hidden rounded-gm-xl bg-[#111]">
        {story.media.type === 'video' ? (
          <StoryVideo key={story.id} media={story.media} paused={paused && !loading} muted={muted} onReady={() => setLoading(false)} />
        ) : (
          <img
            key={story.id}
            src={story.media.url}
            alt={story.media.alt ?? `Story by ${story.author.name}`}
            className="absolute inset-0 h-full w-full object-cover"
            onLoad={() => setLoading(false)}
            onError={() => setLoading(false)}
            draggable={false}
          />
        )}
        <div
          className="absolute inset-0 select-none"
          onPointerDown={down}
          onPointerUp={up}
          onPointerLeave={() => {
            window.clearTimeout(holdTimer.current);
            setHeld(false);
          }}
          onContextMenu={e => e.preventDefault()}
          role="button"
          tabIndex={-1}
          aria-label="Story. Tap right for next, left for previous, hold to pause"
        />
        {story.stickers.map(s => (
          <StickerView
            key={s.id}
            s={s}
            mine={story.is_mine}
            onAnswer={answer}
            onAsk={() => {
              setAnswerFor(s);
              setSheet('answer');
            }}
            onOpen={to => navigate(to)}
          />
        ))}
        <div className="pointer-events-none absolute inset-x-0 top-0 flex flex-col gap-2 bg-gradient-to-b from-black/50 to-transparent p-2.5">
          <div className="flex gap-[3px]">
            {stories.map((s, i) => (
              <div key={s.id} className="h-[2.5px] flex-1 overflow-hidden rounded bg-white/35">
                <div className="h-full bg-white" style={{ width: `${i < index ? 100 : i > index ? 0 : Math.min(100, (elapsed / total) * 100)}%` }} />
              </div>
            ))}
          </div>
          <div className="pointer-events-auto flex items-center gap-2">
            <Link to={`/app/community/u/${story.author.user_id}`} className="flex min-w-0 flex-1 items-center gap-2" aria-label={`${story.author.name}’s profile`}>
              <Avatar name={story.author.name} src={story.author.avatar_url} size={32} />
              <span className="min-w-0">
                <span className="t-subtitle block truncate">
                  {title ?? story.author.name}
                  <span className="t-caption text-white/75"> {timeAgo(story.created_at)}</span>
                </span>
                {story.audience === 'close_friends' ? <span className="t-caption block text-success">Training circle</span> : null}
              </span>
            </Link>
            {loading ? <Spinner /> : null}
            {story.media.type === 'video' ? (
              <button type="button" onClick={() => setMuted(m => !m)} aria-label={muted ? 'Sound on' : 'Sound off'} className="flex h-9 w-9 items-center justify-center">
                {muted ? <VolumeX size={20} /> : <Volume2 size={20} />}
              </button>
            ) : null}
            <button type="button" onClick={openMenu} aria-label="Story options" className="flex h-9 w-9 items-center justify-center">
              <MoreHorizontal size={22} />
            </button>
            <button type="button" onClick={onClose} aria-label="Close stories" className="flex h-9 w-9 items-center justify-center">
              <X size={24} />
            </button>
          </div>
          {story.music ? (
            <div className="pointer-events-auto">
              <MusicChip music={story.music} id={`story:${story.id}`} light />
            </div>
          ) : null}
        </div>
      </div>

      <div className="flex min-h-[72px] flex-col justify-center gap-2 px-3 py-2">
        {story.is_mine ? (
          <button type="button" onClick={() => setSheet('viewers')} className="t-callout flex items-center gap-2" aria-label={`${story.view_count ?? 0} views. See activity`}>
            <Eye size={20} /> {story.view_count ?? 0} views · Activity
          </button>
        ) : (
          <>
            {typing ? null : (
              <div className="flex justify-between">
                {STORY_REACTIONS.map(e => (
                  <button key={e} type="button" onClick={() => react(e)} aria-label={`React ${e}`} aria-pressed={story.my_reaction === e} className={cn('text-2xl transition-transform', story.my_reaction === e && 'scale-125')}>
                    {e}
                  </button>
                ))}
              </div>
            )}
            <form
              className="flex h-11 items-center gap-2 rounded-full border border-white/60 px-4"
              onSubmit={e => {
                e.preventDefault();
                sendReply();
              }}>
              <input
                value={reply}
                onChange={e => setReply(e.target.value)}
                onFocus={() => setTyping(true)}
                onBlur={() => setTyping(false)}
                placeholder={`Reply to ${story.author.name.split(' ')[0]}…`}
                maxLength={500}
                aria-label="Reply to story"
                className="t-callout min-w-0 flex-1 bg-transparent text-white outline-none placeholder:text-white/60"
              />
              {reply.trim() ? (
                <button type="submit" aria-label="Send reply">
                  <Send size={20} />
                </button>
              ) : null}
            </form>
          </>
        )}
      </div>
      {story.is_mine ? <ViewersSheet storyId={sheet === 'viewers' ? story.id : null} onClose={() => setSheet(null)} /> : null}
      <AnswerSheet
        sticker={sheet === 'answer' ? answerFor : null}
        onClose={() => setSheet(null)}
        onSend={t => {
          if (answerFor) answer(answerFor, { text: t });
          setSheet(null);
        }}
      />
      {story.is_mine ? <AddToHighlightSheet storyId={sheet === 'highlight' ? story.id : null} onClose={() => setSheet(null)} /> : null}
    </>
  );
}

function StoryVideo({ media, paused, muted, onReady }: { media: MediaItem; paused: boolean; muted: boolean; onReady: () => void }) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    if (paused) v.pause();
    else v.play().catch(() => undefined);
  }, [paused]);
  return (
    <video
      ref={ref}
      src={media.url}
      poster={media.thumb_url}
      autoPlay
      playsInline
      muted={muted}
      onLoadedData={onReady}
      onError={onReady}
      className="absolute inset-0 h-full w-full object-cover"
      aria-label={media.alt ?? 'Story video'}
    />
  );
}

/** A sticker on the story (x, y are 0..1 of the frame). Polls and questions are interactive. */
function StickerView({ s, mine, onAnswer, onAsk, onOpen }: { s: Sticker; mine: boolean; onAnswer: (s: Sticker, body: { option_index?: number }) => void; onAsk: () => void; onOpen: (to: string) => void }) {
  const style = { left: `${s.x * 100}%`, top: `${s.y * 100}%`, transform: `translate(-50%, -50%) rotate(${s.rotation ?? 0}deg) scale(${s.scale ?? 1})` };
  const wrap = 'absolute flex w-[260px] max-w-[80%] justify-center';
  const chip = (label: string, to?: string, icon?: ReactNode) => (
    <div className={wrap} style={style}>
      <button type="button" disabled={!to} onClick={() => to && onOpen(to)} aria-label={stickerLabel(s)} className="t-subtitle flex items-center gap-1.5 rounded-gm-lg bg-white px-3 py-2 text-[#111] shadow">
        {icon}
        <span className="line-clamp-2">{label}</span>
      </button>
    </div>
  );
  switch (s.type) {
    case 'text':
      return (
        <div className={cn(wrap, 'pointer-events-none')} style={style}>
          <p
            className={cn('text-center [text-shadow:0_1px_6px_rgba(0,0,0,0.6)]', s.style === 'bold' ? 't-h2' : 't-title', s.style === 'typewriter' && 'font-mono', s.style === 'neon' && '[text-shadow:0_0_14px_#FF5A36]')}
            style={{ color: s.color ?? '#FFFFFF' }}>
            {s.text}
          </p>
        </div>
      );
    case 'poll': {
      const voted = s.my_vote != null || mine;
      return (
        <div className={wrap} style={style}>
          <div className="flex w-[240px] flex-col gap-2 rounded-gm-xl bg-white p-3 text-[#111] shadow">
            {s.question ? <p className="t-subtitle text-center">{s.question}</p> : null}
            {(s.options ?? []).map((o, i) => {
              const pct = s.results?.[i]?.percent ?? 0;
              return (
                <button
                  key={o}
                  type="button"
                  disabled={voted}
                  onClick={() => onAnswer(s, { option_index: i })}
                  aria-label={voted ? `${o}: ${pct}%` : `Vote ${o}`}
                  className={cn('t-subtitle relative flex h-10 items-center justify-center overflow-hidden rounded-gm-md border-[1.5px]', s.my_vote === i ? 'border-accent' : 'border-[#DDD]')}>
                  {voted ? <span className={cn('absolute inset-y-0 left-0', s.my_vote === i ? 'bg-accent-soft' : 'bg-[#EEE]')} style={{ width: `${pct}%` }} /> : null}
                  <span className="relative">
                    {o}
                    {voted ? `  ${pct}%` : ''}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      );
    }
    case 'question':
      return (
        <div className={wrap} style={style}>
          <button type="button" disabled={mine} onClick={onAsk} aria-label={`${s.prompt}. ${mine ? 'See answers in Activity' : 'Tap to answer'}`} className="flex w-[240px] flex-col gap-2 rounded-gm-xl bg-white p-3 text-[#111] shadow">
            <span className="t-subtitle text-center">{s.prompt}</span>
            <span className="t-footnote flex h-10 items-center justify-center rounded-gm-md border-[1.5px] border-[#DDD] text-[#666]">
              {mine ? 'Answers show in Activity' : s.my_answer ? `You said: ${s.my_answer}` : 'Type something…'}
            </span>
          </button>
        </div>
      );
    case 'workout':
      return s.card ? (
        <div className={cn(wrap, 'pointer-events-none')} style={style}>
          <div className="w-[250px] rounded-gm-xl bg-white">
            <WorkoutCardView card={s.card} compact />
          </div>
        </div>
      ) : null;
    case 'countdown':
      return chip(`${s.title} · ${countdownLabel(s.ends_at ?? '')}`, s.event_id ? `/app/community/e/${s.event_id}` : undefined, <CalendarClock size={16} className="text-accent" />);
    case 'challenge':
      return chip(s.title ?? 'Challenge', s.challenge_id ? `/app/community/c/${s.challenge_id}` : undefined, <Target size={16} className="text-accent" />);
    case 'mention':
      return chip(`@${s.username ?? s.name ?? ''}`, s.user_id ? `/app/community/u/${s.user_id}` : undefined);
    case 'gym':
      return chip(s.name ?? '', s.gym_id ? `/app/gyms/${s.gym_id}` : undefined, <MapPin size={16} className="text-accent" />);
    case 'hashtag':
      return chip(`#${s.tag}`, `/app/community/discover?q=${encodeURIComponent(`#${s.tag}`)}`, <Hash size={16} className="text-accent" />);
    default:
      return null;
  }
}

/** Your story's activity: who viewed (with reactions), replies, poll results and question answers. */
function ViewersSheet({ storyId, onClose }: { storyId: string | null; onClose: () => void }) {
  const q = useQuery({ queryKey: ['community', 'story-viewers', storyId], queryFn: () => communityApi.storyViewers(storyId!), enabled: !!storyId });
  const d = q.data;
  if (!storyId) return null;
  const answers = d ? Object.values(d.answers).flat().filter(a => a.text) : [];
  return (
    <Sheet open onClose={onClose} title={d ? `${d.view_count} view${d.view_count === 1 ? '' : 's'}` : 'Activity'}>
      <div className="flex max-h-[60vh] flex-col gap-4 overflow-y-auto">
        {q.isLoading ? (
          <div className="flex justify-center p-4">
            <Spinner />
          </div>
        ) : null}
        {d
          ? Object.entries(d.polls).map(([sid, res]) => (
              <div key={sid} className="flex flex-col gap-1">
                <Text variant="label" tone="subtle">
                  Poll
                </Text>
                {res.map(r => (
                  <Text key={r.option} variant="callout">
                    {r.option}: {r.votes} vote{r.votes === 1 ? '' : 's'} ({r.percent}%)
                  </Text>
                ))}
              </div>
            ))
          : null}
        {answers.length ? (
          <ListGroup label="Answers">
            {answers.map((a, i) => (
              <ListItem key={i} title={a.text!} subtitle={a.user.name} />
            ))}
          </ListGroup>
        ) : null}
        {d?.replies.length ? (
          <ListGroup label="Replies">
            {d.replies.map(r => (
              <ListItem key={r.id} icon={MessageCircle} title={r.text} subtitle={r.user.name} />
            ))}
          </ListGroup>
        ) : null}
        <div className="flex flex-col gap-1">
          <Text variant="label" tone="subtle">
            Viewers
          </Text>
          {d?.viewers.map(v => (
            <div key={v.user.user_id} className="flex items-center gap-3 py-1">
              <Avatar name={v.user.name} src={v.user.avatar_url} size={36} />
              <span className="t-callout min-w-0 flex-1 truncate text-ink">{v.user.name}</span>
              {v.reaction ? <span className="text-lg">{v.reaction}</span> : null}
            </div>
          ))}
          {d && !d.viewers.length ? (
            <Text variant="footnote" tone="subtle">
              No views yet.
            </Text>
          ) : null}
        </div>
      </div>
    </Sheet>
  );
}

function AnswerSheet({ sticker, onClose, onSend }: { sticker: Sticker | null; onClose: () => void; onSend: (t: string) => void }) {
  const [text, setText] = useState('');
  if (!sticker) return null;
  return (
    <Sheet
      open
      onClose={onClose}
      title={sticker.prompt ?? 'Answer'}
      footer={
        <Button
          label="Send"
          onClick={() => {
            onSend(text.trim());
            setText('');
          }}
          disabled={!text.trim()}
          fullWidth
        />
      }>
      <TextField label="Your answer" value={text} onChange={e => setText(e.target.value)} maxLength={200} autoFocus />
    </Sheet>
  );
}

/** Put a story into one of your highlights, or start a new one. */
function AddToHighlightSheet({ storyId, onClose }: { storyId: string | null; onClose: () => void }) {
  const { user } = useAuth();
  const me = user?.id ?? '';
  const qc = useQueryClient();
  const toast = useToast();
  const navigate = useNavigate();
  const q = useQuery({ queryKey: communityKeys.highlights(me), queryFn: async () => (await communityApi.highlights(me)).items, enabled: !!storyId && !!me });
  if (!storyId) return null;
  const add = async (id: string) => {
    try {
      const h = await communityApi.highlight(id);
      const ids = h.stories.map(s => s.id);
      if (!ids.includes(storyId)) await communityApi.updateHighlight(id, { story_ids: [...ids, storyId] });
      qc.invalidateQueries({ queryKey: communityKeys.all });
      toast({ tone: 'success', title: `Added to ${h.title}` });
      onClose();
    } catch (e) {
      toast({ tone: 'error', title: 'Couldn’t add', message: getApiErrorMessage(e) });
    }
  };
  return (
    <Sheet open onClose={onClose} title="Add to highlight">
      <ListGroup>
        {q.data?.map(h => (
          <ListItem key={h.id} icon={Bookmark} title={h.title} subtitle={`${h.count} stories`} onClick={() => add(h.id)} />
        ))}
        <ListItem
          icon={Plus}
          title="New highlight"
          onClick={() => {
            onClose();
            navigate(`/app/community/highlights/new?story=${encodeURIComponent(storyId)}`);
          }}
        />
      </ListGroup>
    </Sheet>
  );
}

function Closed({ title, message, loading, onClose }: { title: string; message?: string; loading?: boolean; onClose: () => void }) {
  return (
    <Stage label="Stories">
      <div className="flex flex-1 items-center justify-center">
        {loading ? (
          <Spinner />
        ) : (
          <div className="flex flex-col items-center gap-3 px-6 text-center">
            <p className="t-title">{title}</p>
            {message ? <p className="t-callout text-white/70">{message}</p> : null}
            <Button label="Close" variant="secondary" onClick={onClose} />
          </div>
        )}
      </div>
    </Stage>
  );
}

/** /app/community/stories?authors=a,b&start=b (tray or profile), or ?story=<id> (one story: archive, notification). */
export function StoryViewerPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const storyId = params.get('story');
  const authors = useMemo(() => (params.get('authors') ?? '').split(',').filter(Boolean), [params]);
  const start = params.get('start') ?? authors[0];
  const [a, setA] = useState(Math.max(0, authors.indexOf(start ?? '')));
  const [fromEnd, setFromEnd] = useState(false);
  const authorId = authors[a];
  const single = useQuery({ queryKey: ['community', 'story', storyId], queryFn: () => communityApi.story(storyId!), enabled: !!storyId });
  const q = useQuery({ queryKey: communityKeys.stories(authorId ?? ''), queryFn: async () => (await communityApi.userStories(authorId!)).items, enabled: !storyId && !!authorId });
  const stories = useMemo(() => (storyId ? (single.data ? [single.data] : []) : q.data ?? []), [storyId, single.data, q.data]);
  const close = () => (window.history.length > 1 ? navigate(-1) : navigate('/app/community', { replace: true }));
  const err = storyId ? single.isError : q.isError;
  if (err || (!storyId && !authorId)) return <Closed title="This story isn’t available" message="It may have expired or been deleted." onClose={close} />;
  if (!stories.length) return <Closed title="No stories right now" loading={storyId ? single.isLoading : q.isLoading} onClose={close} />;
  return (
    <Stage label="Stories">
      <StoryPlayer
        key={storyId ?? authorId}
        stories={stories}
        initialIndex={fromEnd ? stories.length - 1 : firstUnseen(stories)}
        onClose={close}
        onNext={() => {
          if (storyId || a >= authors.length - 1) return close();
          setFromEnd(false);
          setA(a + 1);
        }}
        onPrev={() => {
          if (storyId || a === 0) return;
          setFromEnd(true);
          setA(a - 1);
        }}
      />
    </Stage>
  );
}

/** A highlight ("PRs", "Race day") played like stories; the owner can edit or delete it. */
export function HighlightViewerPage() {
  const { highlightId = '' } = useParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: communityKeys.highlight(highlightId), queryFn: () => communityApi.highlight(highlightId) });
  const h = q.data;
  const close = () => navigate(-1);
  if (!h || !h.stories.length) return <Closed title={q.isError ? 'This highlight isn’t available' : 'Nothing in this highlight'} loading={q.isLoading} onClose={close} />;
  return (
    <Stage label={`Highlight: ${h.title}`}>
      <StoryPlayer
        stories={h.stories}
        initialIndex={0}
        title={h.title}
        onClose={close}
        onNext={close}
        onPrev={() => undefined}
        extraMenu={
          h.is_mine
            ? [
                { key: 'edit-h', icon: Bookmark, title: 'Edit highlight', onPress: () => navigate(`/app/community/highlights/${highlightId}/edit`) },
                {
                  key: 'delete-h',
                  icon: Trash2,
                  title: 'Delete highlight',
                  destructive: true,
                  onPress: async () => {
                    if (!(await confirmDialog({ title: `Delete “${h.title}”?`, message: 'The stories stay in your archive.', confirmLabel: 'Delete', tone: 'danger' }))) return;
                    await communityApi.deleteHighlight(highlightId).catch(() => undefined);
                    qc.invalidateQueries({ queryKey: communityKeys.all });
                    navigate('/app/community/u/me', { replace: true });
                  },
                },
              ]
            : undefined
        }
      />
    </Stage>
  );
}

// ─── Creator ────────────────────────────────────────────────────────────────

type Draft = NewSticker & { key: string; card?: WorkoutCard };
const TEXT_COLORS = ['#FFFFFF', '#111111', '#FF5A36', '#FFD60A', '#34C759', '#0A84FF', '#BF5AF2'];
let stickerSeq = 0;

/** Drag a sticker anywhere on the canvas (kept as 0..1 of the frame); × removes it. */
function DraggableSticker({ d, onMove, onRemove, children }: { d: Draft; onMove: (x: number, y: number) => void; onRemove: () => void; children: ReactNode }) {
  const [pos, setPos] = useState({ x: d.x ?? 0.5, y: d.y ?? 0.5 });
  const drag = useRef<{ px: number; py: number; x: number; y: number; w: number; h: number } | null>(null);
  const clamp = (v: number) => Math.max(0.05, Math.min(0.95, v));
  return (
    <div
      className="absolute flex w-[260px] max-w-[80%] touch-none cursor-grab justify-center active:cursor-grabbing"
      style={{ left: `${pos.x * 100}%`, top: `${pos.y * 100}%`, transform: 'translate(-50%, -50%)' }}
      onPointerDown={e => {
        const frame = e.currentTarget.parentElement!.getBoundingClientRect();
        drag.current = { px: e.clientX, py: e.clientY, x: pos.x, y: pos.y, w: frame.width, h: frame.height };
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerMove={e => {
        const g = drag.current;
        if (g) setPos({ x: clamp(g.x + (e.clientX - g.px) / g.w), y: clamp(g.y + (e.clientY - g.py) / g.h) });
      }}
      onPointerUp={() => {
        if (drag.current) onMove(pos.x, pos.y);
        drag.current = null;
      }}
      aria-label="Sticker. Drag to move">
      {children}
      <button
        type="button"
        onPointerDown={e => e.stopPropagation()}
        onClick={onRemove}
        aria-label="Remove sticker"
        className="absolute -right-1 -top-3 flex h-6 w-6 items-center justify-center rounded-full bg-black/70 text-white">
        <X size={12} />
      </button>
    </div>
  );
}

function StickerPreview({ d }: { d: Draft }) {
  if (d.type === 'text') {
    return (
      <p className={cn('text-center [text-shadow:0_1px_6px_rgba(0,0,0,0.6)]', d.style === 'bold' ? 't-h2' : 't-title', d.style === 'typewriter' && 'font-mono', d.style === 'neon' && '[text-shadow:0_0_14px_#FF5A36]')} style={{ color: d.color ?? '#FFFFFF' }}>
        {d.text}
      </p>
    );
  }
  if (d.type === 'workout' && d.card) {
    return (
      <div className="w-[250px] rounded-gm-xl bg-white">
        <WorkoutCardView card={d.card} compact />
      </div>
    );
  }
  if (d.type === 'poll') {
    return (
      <div className="flex w-[240px] flex-col gap-2 rounded-gm-xl bg-white p-3 text-[#111]">
        {d.question ? <p className="t-subtitle text-center">{d.question}</p> : null}
        {(d.options ?? ['Yes', 'No']).map(o => (
          <span key={o} className="t-subtitle flex h-10 items-center justify-center rounded-gm-md border-[1.5px] border-[#DDD]">
            {o}
          </span>
        ))}
      </div>
    );
  }
  const s = { ...d, id: d.key, x: d.x ?? 0.5, y: d.y ?? 0.5 } as Sticker;
  return <span className="t-subtitle line-clamp-2 rounded-gm-lg bg-white px-3 py-2 text-[#111]">{d.type === 'question' ? `❓ ${d.prompt ?? 'Ask me anything'}` : stickerLabel(s)}</span>;
}

/** New story (/app/community/stories/new): photo or video, then text, stickers, music and audience. */
export function StoryCreatePage() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const toast = useToast();
  const fileInput = useRef<HTMLInputElement>(null);
  const [local, setLocal] = useState<LocalMedia | null>(null);
  const [stickers, setStickers] = useState<Draft[]>([]);
  const [music, setMusic] = useState<(PostMusicInput & { label: string }) | null>(null);
  const [audience, setAudience] = useState<'everyone' | 'close_friends'>('everyone');
  const [sheet, setSheet] = useState<null | 'stickers' | 'text' | 'poll' | 'question' | 'countdown' | 'challenge' | 'hashtag' | 'music' | 'workout' | 'mention' | 'gym'>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => () => (local ? URL.revokeObjectURL(local.preview) : undefined), [local]);
  const isVid = !!local?.mime.startsWith('video/');
  const add = (s: NewSticker & { card?: WorkoutCard }) => {
    const y = 0.35 + (stickers.length % 4) * 0.12;
    setStickers(cur => [...cur, { x: 0.5, y, ...s, key: `k${++stickerSeq}` }]);
    setSheet(null);
  };
  const choose = async (files: FileList | null) => {
    const f = files?.[0];
    if (!f) return;
    const m = await describe(f);
    if (!m.mime.startsWith('image/') && !m.mime.startsWith('video/')) return toast({ tone: 'warning', title: 'Pick a photo or a video.' });
    setLocal(m);
  };
  const share = async () => {
    if (!local) return;
    if (isVid && (local.durationMs ?? 0) > 60_500) return toast({ tone: 'warning', title: 'Videos can be up to 60 seconds.' });
    setBusy(true);
    try {
      const url = await uploadBlob(local.file, local.mime);
      const media: MediaItem = { url, type: isVid ? 'video' : 'image' };
      if (local.width) media.w = Math.round(local.width);
      if (local.height) media.h = Math.round(local.height);
      if (isVid) {
        media.duration_s = Math.round((local.durationMs ?? 0) / 100) / 10 || 1;
        const cover = await videoCover(local.preview);
        if (cover) media.thumb_url = await uploadBlob(cover, 'image/jpeg').catch(() => undefined);
      }
      await communityApi.createStory({
        media,
        stickers: stickers.map(({ key: _k, card: _c, ...s }) => s), // eslint-disable-line @typescript-eslint/no-unused-vars
        music: music ? { track_id: music.track_id, start_s: music.start_s, link: music.link } : null,
        audience,
      });
      qc.invalidateQueries({ queryKey: communityKeys.tray });
      qc.invalidateQueries({ queryKey: communityKeys.storyArchive });
      toast({ tone: 'success', title: 'Added to your story', message: audience === 'close_friends' ? 'Your Training circle can see it for 24 hours.' : 'Visible for 24 hours.' });
      navigate('/app/community', { replace: true });
    } catch (e) {
      toast({ tone: 'error', title: 'Couldn’t share', message: e instanceof Error && !('response' in e) ? e.message : getApiErrorMessage(e) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Stage label="New story">
      <div className="relative min-h-0 flex-1 overflow-hidden rounded-gm-xl bg-[#111]">
        {local ? (
          isVid ? (
            <video src={local.preview} autoPlay loop muted playsInline className="absolute inset-0 h-full w-full object-cover" />
          ) : (
            <img src={local.preview} alt="Your story" className="absolute inset-0 h-full w-full object-cover" draggable={false} />
          )
        ) : (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 px-6 text-center">
            <ImagePlus size={40} className="text-white/70" aria-hidden />
            <p className="t-callout text-white/80">Share a workout, a PR or your gym view. Stories last 24 hours.</p>
            <Button label="Choose photo or video" icon={ImagePlus} onClick={() => fileInput.current?.click()} />
          </div>
        )}
        {stickers.map(d => (
          <DraggableSticker key={d.key} d={d} onMove={(x, y) => setStickers(cur => cur.map(s => (s.key === d.key ? { ...s, x, y } : s)))} onRemove={() => setStickers(cur => cur.filter(s => s.key !== d.key))}>
            <StickerPreview d={d} />
          </DraggableSticker>
        ))}
        <div className="absolute inset-x-0 top-0 flex items-center gap-3 p-3">
          <button type="button" onClick={() => navigate(-1)} aria-label="Close" className="flex h-10 w-10 items-center justify-center">
            <X size={26} />
          </button>
          <span className="flex-1" />
          {local ? (
            <>
              <ToolButton a11y="Change photo or video" onClick={() => fileInput.current?.click()}>
                <ImagePlus size={18} />
              </ToolButton>
              <ToolButton a11y="Add text" onClick={() => setSheet('text')}>
                <span className="t-subtitle">Aa</span>
              </ToolButton>
              <ToolButton a11y="Add sticker" onClick={() => setSheet('stickers')}>
                <StickerIcon size={18} />
              </ToolButton>
              <ToolButton a11y={music ? `Music: ${music.label}` : 'Add music'} active={!!music} onClick={() => setSheet('music')}>
                <Music2 size={18} />
              </ToolButton>
            </>
          ) : null}
        </div>
        {music ? <span className="t-caption absolute bottom-4 left-4 max-w-[70%] truncate rounded-full bg-black/50 px-2.5 py-1">♪ {music.label}</span> : null}
        {local && stickers.length ? <span className="t-caption absolute bottom-4 right-4 text-white/80">Drag to move</span> : null}
      </div>
      <div className="flex min-h-[72px] items-center gap-2 px-3">
        <Chip label="Everyone" selected={audience === 'everyone'} onClick={() => setAudience('everyone')} />
        <Chip label="Training circle" icon={<Users size={14} aria-hidden />} selected={audience === 'close_friends'} onClick={() => setAudience('close_friends')} />
        <span className="flex-1" />
        <Button label="Share" onClick={share} loading={busy} disabled={!local || busy} />
      </div>
      <input
        ref={fileInput}
        type="file"
        hidden
        accept="image/jpeg,image/png,image/webp,image/heic,video/mp4,video/quicktime"
        onChange={e => {
          choose(e.target.files);
          e.target.value = '';
        }}
      />

      <Sheet open={sheet === 'stickers'} onClose={() => setSheet(null)} title="Stickers">
        <div className="flex flex-wrap gap-2">
          <Chip label="Poll" onClick={() => setSheet('poll')} />
          <Chip label="Question" onClick={() => setSheet('question')} />
          <Chip label="Workout stats" icon={<Dumbbell size={14} aria-hidden />} onClick={() => setSheet('workout')} />
          <Chip label="Countdown" icon={<CalendarClock size={14} aria-hidden />} onClick={() => setSheet('countdown')} />
          <Chip label="Challenge" icon={<Target size={14} aria-hidden />} onClick={() => setSheet('challenge')} />
          <Chip label="Mention" onClick={() => setSheet('mention')} />
          <Chip label="Gym" icon={<MapPin size={14} aria-hidden />} onClick={() => setSheet('gym')} />
          <Chip label="Hashtag" icon={<Hash size={14} aria-hidden />} onClick={() => setSheet('hashtag')} />
        </div>
      </Sheet>
      <TextStickerSheet open={sheet === 'text'} onClose={() => setSheet(null)} onAdd={add} />
      <PollSheet open={sheet === 'poll'} onClose={() => setSheet(null)} onAdd={add} />
      <SimpleSheet open={sheet === 'question'} title="Question" placeholder="Ask me anything" max={80} onClose={() => setSheet(null)} onAdd={v => add({ type: 'question', prompt: v || 'Ask me anything' })} />
      <SimpleSheet open={sheet === 'hashtag'} title="Hashtag" placeholder="legday" max={40} required onClose={() => setSheet(null)} onAdd={v => add({ type: 'hashtag', tag: v.replace(/^#/, '') })} />
      <CountdownSheet open={sheet === 'countdown'} onClose={() => setSheet(null)} onAdd={add} />
      <ChallengeSheet open={sheet === 'challenge'} onClose={() => setSheet(null)} onAdd={add} />
      <WorkoutSheet open={sheet === 'workout'} onClose={() => setSheet(null)} onPick={w => add({ type: 'workout', source: w.source, source_id: w.id, card: w })} />
      <PeopleSheet open={sheet === 'mention'} title="Mention someone" onClose={() => setSheet(null)} onPick={u => add({ type: 'mention', user_id: u.user_id, name: u.name, username: u.username })} />
      <PlaceSheet open={sheet === 'gym'} onClose={() => setSheet(null)} onPick={p => add({ type: 'gym', gym_id: p.gym_id, name: p.name })} />
      <MusicSheet
        open={sheet === 'music'}
        onClose={() => setSheet(null)}
        onPick={m => {
          setMusic(m);
          setSheet(null);
        }}
        onRemove={
          music
            ? () => {
                setMusic(null);
                setSheet(null);
              }
            : undefined
        }
      />
    </Stage>
  );
}

function ToolButton({ a11y, onClick, active, children }: { a11y: string; onClick: () => void; active?: boolean; children: ReactNode }) {
  return (
    <button type="button" onClick={onClick} aria-label={a11y} className={cn('flex h-10 w-10 items-center justify-center rounded-full', active ? 'bg-accent text-on-accent' : 'bg-black/45 text-white')}>
      {children}
    </button>
  );
}

function TextStickerSheet({ open, onClose, onAdd }: { open: boolean; onClose: () => void; onAdd: (s: NewSticker) => void }) {
  const [text, setText] = useState('');
  const [color, setColor] = useState(TEXT_COLORS[0]);
  const [style, setStyle] = useState<'classic' | 'bold' | 'neon' | 'typewriter'>('bold');
  if (!open) return null;
  return (
    <Sheet
      open
      onClose={onClose}
      title="Text"
      footer={
        <Button
          label="Add"
          disabled={!text.trim()}
          fullWidth
          onClick={() => {
            onAdd({ type: 'text', text: text.trim(), color, style });
            setText('');
          }}
        />
      }>
      <div className="flex flex-col gap-3">
        <TextField label="Text" value={text} onChange={e => setText(e.target.value)} placeholder="PR day 💪" maxLength={200} autoFocus />
        <div className="flex flex-wrap gap-2">
          {(['classic', 'bold', 'neon', 'typewriter'] as const).map(s => (
            <Chip key={s} label={s[0].toUpperCase() + s.slice(1)} selected={style === s} onClick={() => setStyle(s)} />
          ))}
        </div>
        <div className="flex gap-2" role="radiogroup" aria-label="Colour">
          {TEXT_COLORS.map(c => (
            <button
              key={c}
              type="button"
              role="radio"
              aria-checked={color === c}
              aria-label={`Colour ${c}`}
              onClick={() => setColor(c)}
              className={cn('flex h-8 w-8 items-center justify-center rounded-full border border-[#888]', color === c && 'ring-2 ring-accent ring-offset-2')}
              style={{ backgroundColor: c }}>
              {color === c ? <Check size={12} color={c === '#FFFFFF' || c === '#FFD60A' ? '#111' : '#FFF'} /> : null}
            </button>
          ))}
        </div>
      </div>
    </Sheet>
  );
}

function PollSheet({ open, onClose, onAdd }: { open: boolean; onClose: () => void; onAdd: (s: NewSticker) => void }) {
  const [question, setQuestion] = useState('');
  const [a, setA] = useState('Yes');
  const [b, setB] = useState('No');
  if (!open) return null;
  return (
    <Sheet open onClose={onClose} title="Poll" footer={<Button label="Add poll" disabled={!a.trim() || !b.trim()} fullWidth onClick={() => onAdd({ type: 'poll', question: question.trim(), options: [a.trim(), b.trim()] })} />}>
      <div className="flex flex-col gap-3">
        <TextField label="Question" optional placeholder="Leg day or rest day?" value={question} onChange={e => setQuestion(e.target.value)} maxLength={80} />
        <div className="grid grid-cols-2 gap-2">
          <TextField label="Option 1" value={a} onChange={e => setA(e.target.value)} maxLength={25} />
          <TextField label="Option 2" value={b} onChange={e => setB(e.target.value)} maxLength={25} />
        </div>
      </div>
    </Sheet>
  );
}

function SimpleSheet({ open, title, placeholder, max, onClose, onAdd, required }: { open: boolean; title: string; placeholder: string; max: number; onClose: () => void; onAdd: (v: string) => void; required?: boolean }) {
  const [v, setV] = useState('');
  if (!open) return null;
  return (
    <Sheet
      open
      onClose={onClose}
      title={title}
      footer={
        <Button
          label="Add"
          disabled={required && !v.trim()}
          fullWidth
          onClick={() => {
            onAdd(v.trim());
            setV('');
          }}
        />
      }>
      <TextField label={title} value={v} onChange={e => setV(e.target.value)} placeholder={placeholder} maxLength={max} autoFocus autoCapitalize="none" />
    </Sheet>
  );
}

/** Countdown to one of your events (going or hosting) or your own date ("Race day"). */
function CountdownSheet({ open, onClose, onAdd }: { open: boolean; onClose: () => void; onAdd: (s: NewSticker) => void }) {
  const toast = useToast();
  const [title, setTitle] = useState('');
  const [date, setDate] = useState('');
  const [time, setTime] = useState('06:00');
  const going = useQuery({ queryKey: ['community', 'events', 'going', 'sticker'], queryFn: async () => (await communityApi.events('going')).items, enabled: open });
  const hosting = useQuery({ queryKey: ['community', 'events', 'hosting', 'sticker'], queryFn: async () => (await communityApi.events('hosting')).items, enabled: open });
  if (!open) return null;
  const events = [...(hosting.data ?? []), ...(going.data ?? [])].filter((e, i, all) => e.state === 'upcoming' && all.findIndex(x => x.id === e.id) === i);
  const custom = () => {
    const at = new Date(`${date}T${time || '06:00'}:00`);
    if (!title.trim() || Number.isNaN(at.getTime()) || at.getTime() <= Date.now()) return toast({ tone: 'warning', title: 'Add a title and a time in the future.' });
    onAdd({ type: 'countdown', title: title.trim(), ends_at: at.toISOString() });
  };
  return (
    <Sheet open onClose={onClose} title="Countdown">
      <div className="flex max-h-[65vh] flex-col gap-3 overflow-y-auto">
        {events.length ? (
          <ListGroup>
            {events.map(e => (
              <ListItem
                key={e.id}
                icon={CalendarClock}
                title={e.title}
                subtitle={new Date(e.starts_at).toLocaleString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}
                onClick={() => onAdd({ type: 'countdown', title: e.title.slice(0, 40), ends_at: e.starts_at, event_id: e.id })}
              />
            ))}
          </ListGroup>
        ) : null}
        <Text variant="label" tone="subtle">
          Or your own
        </Text>
        <TextField label="Title" placeholder="Race day" value={title} onChange={e => setTitle(e.target.value)} maxLength={40} />
        <div className="grid grid-cols-2 gap-2">
          <DateField label="Date" value={date} onChange={setDate} min={new Date().toISOString().slice(0, 10)} />
          <TimeField label="Time" value={time} onChange={setTime} />
        </div>
        <Button label="Add countdown" variant="secondary" onClick={custom} disabled={!title.trim() || !date} />
      </div>
    </Sheet>
  );
}

/** Challenge sticker: viewers can open and join it. */
function ChallengeSheet({ open, onClose, onAdd }: { open: boolean; onClose: () => void; onAdd: (s: NewSticker) => void }) {
  const joined = useQuery({ queryKey: ['community', 'challenges', 'joined', 'sticker'], queryFn: async () => (await communityApi.challenges('joined')).items, enabled: open });
  const active = useQuery({ queryKey: ['community', 'challenges', 'active', 'sticker'], queryFn: async () => (await communityApi.challenges('active')).items, enabled: open });
  if (!open) return null;
  const list = [...(joined.data ?? []), ...(active.data ?? [])].filter((c, i, all) => c.state !== 'ended' && all.findIndex(x => x.id === c.id) === i);
  return (
    <Sheet open onClose={onClose} title="Challenge">
      <div className="max-h-[60vh] overflow-y-auto">
        {list.length ? (
          <ListGroup>
            {list.map(c => (
              <ListItem key={c.id} icon={Target} title={c.title} subtitle={`${c.participants} in`} onClick={() => onAdd({ type: 'challenge', challenge_id: c.id, title: c.title })} />
            ))}
          </ListGroup>
        ) : !joined.isLoading ? (
          <EmptyState icon={Target} title="No live challenges" message="Join or start a challenge first." />
        ) : (
          <div className="flex justify-center p-4">
            <Spinner />
          </div>
        )}
      </div>
    </Sheet>
  );
}

// ─── Highlights ─────────────────────────────────────────────────────────────

/** Create (/highlights/new?story=) or edit (/highlights/:id/edit) a highlight: a title and stories from your archive (the first is the cover). */
export function HighlightEditPage() {
  const { highlightId } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const toast = useToast();
  const [title, setTitle] = useState('');
  const [ids, setIds] = useState<string[]>(params.get('story') ? [params.get('story')!] : []);
  const [busy, setBusy] = useState(false);
  const [loadedFor, setLoadedFor] = useState<string | null>(null);
  const existing = useQuery({ queryKey: communityKeys.highlight(highlightId ?? ''), queryFn: () => communityApi.highlight(highlightId!), enabled: !!highlightId });
  if (existing.data && loadedFor !== existing.data.id) {
    setLoadedFor(existing.data.id);
    setTitle(existing.data.title);
    setIds(existing.data.stories.map(s => s.id));
  }
  const archive = useInfiniteQuery({
    queryKey: communityKeys.storyArchive,
    queryFn: ({ pageParam }) => communityApi.storyArchive(pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: last => last.next_cursor ?? undefined,
  });
  const stories = archive.data?.pages.flatMap(p => p.items) ?? [];
  const save = async () => {
    setBusy(true);
    try {
      const cover = stories.find(s => s.id === ids[0]) ?? existing.data?.stories.find(s => s.id === ids[0]);
      const body = { title: title.trim(), story_ids: ids, cover_url: cover ? cover.media.thumb_url ?? cover.media.url : undefined };
      if (highlightId) await communityApi.updateHighlight(highlightId, body);
      else await communityApi.createHighlight(body);
      qc.invalidateQueries({ queryKey: communityKeys.all });
      toast({ tone: 'success', title: highlightId ? 'Highlight updated' : 'Highlight added to your profile' });
      navigate('/app/community/u/me', { replace: true });
    } catch (e) {
      toast({ tone: 'error', title: 'Couldn’t save', message: getApiErrorMessage(e) });
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="mx-auto flex w-full max-w-[640px] flex-col gap-3">
      <div className="flex items-center gap-3">
        <button type="button" onClick={() => navigate(-1)} aria-label="Close" className="flex h-10 w-10 items-center justify-center rounded-full text-ink hover:bg-surface-sunken">
          <X size={22} />
        </button>
        <h1 className="t-title min-w-0 flex-1 text-ink">{highlightId ? 'Edit highlight' : 'New highlight'}</h1>
        <Button label="Save" size="sm" onClick={save} loading={busy} disabled={!title.trim() || !ids.length} />
      </div>
      <TextField label="Title" placeholder="PRs, Race day, Transformation…" value={title} onChange={e => setTitle(e.target.value)} maxLength={30} />
      <Text variant="caption" tone="subtle">
        {ids.length} selected · the first is the cover
      </Text>
      <div className="grid grid-cols-3 gap-1">
        {stories.map(s => {
          const at = ids.indexOf(s.id);
          return (
            <button
              key={s.id}
              type="button"
              role="checkbox"
              aria-checked={at >= 0}
              aria-label={`Story from ${new Date(s.created_at).toLocaleDateString('en-IN')}`}
              onClick={() => setIds(cur => (at >= 0 ? cur.filter(x => x !== s.id) : [...cur, s.id]))}
              className="relative aspect-[9/16] overflow-hidden rounded-gm-sm bg-surface-sunken">
              <img src={s.media.thumb_url ?? s.media.url} alt="" className="h-full w-full object-cover" loading="lazy" />
              <span className={cn('t-caption absolute right-1.5 top-1.5 flex h-6 w-6 items-center justify-center rounded-full border-[1.5px] border-white text-white', at >= 0 ? 'bg-accent' : 'bg-black/35')}>
                {at >= 0 ? at + 1 : ''}
              </span>
            </button>
          );
        })}
      </div>
      {!stories.length && !archive.isLoading ? <EmptyState title="No stories yet" message="Share a story first; it stays in your archive for highlights." actionLabel="New story" actionTo="/app/community/stories/new" /> : null}
    </div>
  );
}
