import { useEffect, useRef, useState } from 'react';
import {
  Award,
  CalendarDays,
  Camera,
  ChevronLeft,
  ChevronRight,
  Dumbbell,
  FileText,
  Footprints,
  ImagePlus,
  MapPin,
  Music2,
  Target,
  Trophy,
  UserPlus,
  UserRound,
  X,
} from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { communityApi, type Achievement, type CommentPolicy, type MediaItem, type NewPost, type PeopleTagInput, type PostEdit, type PostMusicInput, type Visibility, type WorkoutCard } from '../../api/community';
import { MentionSuggestions, MusicSheet, PeopleSheet, PlaceSheet, WorkoutSheet } from '../../components/community/Pickers';
import { WorkoutCardView } from '../../components/community/PostExtras';
import { AppBar, Button, Chip, cn, confirmDialog, DateField, ListGroup, ListItem, Sheet, Skeleton, Text, TextArea, TextField, Toggle, useToast } from '../../components/kit';
import { draftHasContent, loadDrafts, removeDraft, saveDraft, type PostDraft } from '../../features/community/drafts';
import { communityKeys, patchPost } from '../../features/community/hooks';
import { draftError, insertMention, MAX_ALT, MAX_IMAGES, moveItem, remapTags, tagPoint, toMedia } from '../../features/community/logic';
import { describe, uploadAll, uploadBlob, type LocalMedia } from '../../features/community/upload';
import { getApiErrorMessage } from '../../utils/api';

type Kind = NewPost['kind'];
const KINDS: { key: Kind | 'challenge' | 'event' | 'group_run'; label: string; icon: typeof Trophy }[] = [
  { key: 'post', label: 'Post', icon: ImagePlus },
  { key: 'transformation', label: 'Transformation', icon: Camera },
  { key: 'achievement', label: 'Achievement', icon: Trophy },
  { key: 'challenge', label: 'Challenge', icon: Target },
  { key: 'event', label: 'Event', icon: CalendarDays },
  { key: 'group_run', label: 'Group run', icon: Footprints },
];

/** One tile: a new local file, or (when editing) media already posted. */
type Item = { key: string; local?: LocalMedia; media?: MediaItem; alt: string; cover?: File };
type Tag = PeopleTagInput & { name?: string };
type Music = (PostMusicInput & { label?: string }) | null;

let seq = 0;
const newKey = () => `i${Date.now()}_${++seq}`;
const isVideo = (i: Item) => (i.local ? i.local.mime.startsWith('video/') : i.media?.type === 'video');
const srcOf = (i: Item) => i.local?.preview ?? i.media?.thumb_url ?? i.media?.url ?? '';

/**
 * Create or edit a post (/app/community/new, ?edit=<postId>, ?draft=<id>, ?kind=).
 * New: up to 20 photos or one video, a before/after, or an achievement — with tags on photos, gym or place,
 * workout music, a workout card, audience (incl. Training circle), comment controls, hidden likes, a co-author
 * and alt text. Words and settings are kept as a draft in this browser while you write.
 * Edit: caption, alt text, photo order (or remove), tags, place, music, workout, audience and controls.
 */
export default function CreatePage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const qc = useQueryClient();
  const toast = useToast();
  const fileInput = useRef<HTMLInputElement>(null);
  const coverInput = useRef<HTMLInputElement>(null);
  const caption = useRef<HTMLTextAreaElement>(null);
  const postId = params.get('edit');
  const editing = !!postId;
  const draftId = useRef(params.get('draft') ?? `d${Date.now()}`);
  const initialKind = params.get('kind') as Kind | null;

  const [kind, setKind] = useState<Kind>(initialKind && ['post', 'transformation', 'achievement'].includes(initialKind) ? initialKind : 'post');
  const [text, setText] = useState('');
  const [cursor, setCursor] = useState(0);
  const [items, setItems] = useState<Item[]>([]);
  const [dates, setDates] = useState<string[]>(['', '']);
  const [visibility, setVisibility] = useState<Visibility | null>(null);
  const [weeks, setWeeks] = useState('');
  const [kg, setKg] = useState('');
  const [achievement, setAchievement] = useState<Achievement | null>(null);
  const [tags, setTags] = useState<Tag[]>([]);
  const [place, setPlace] = useState<{ gym_id?: string; name: string } | null>(null);
  const [music, setMusic] = useState<Music>(null);
  const [musicChanged, setMusicChanged] = useState(false);
  const [workout, setWorkout] = useState<WorkoutCard | null>(null);
  const [policy, setPolicy] = useState<CommentPolicy | null>(null);
  const [hideLikes, setHideLikes] = useState(false);
  const [collab, setCollab] = useState<{ user_id: string; name: string } | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [sheet, setSheet] = useState<'place' | 'music' | 'workout' | 'collab' | 'people' | 'drafts' | null>(null);
  const [tagging, setTagging] = useState<number | null>(null);
  const [altFor, setAltFor] = useState<number | null>(null);
  const [coverFor, setCoverFor] = useState<number | null>(null);
  const [drafts, setDrafts] = useState<PostDraft[]>(() => (editing ? [] : loadDrafts()));
  const [loaded, setLoaded] = useState(!editing);
  const posted = useRef(false);

  const achievements = useQuery({ queryKey: communityKeys.achievements, queryFn: communityApi.achievements, enabled: kind === 'achievement' && !editing });
  const settings = useQuery({ queryKey: communityKeys.settings, queryFn: communityApi.settings, enabled: !editing });
  const original = useQuery({ queryKey: communityKeys.post(postId ?? ''), queryFn: () => communityApi.post(postId!), enabled: editing });

  // Edit: start from the post as it is now.
  useEffect(() => {
    const p = original.data;
    if (!p || loaded) return;
    setKind(p.kind === 'achievement' || p.kind === 'transformation' ? p.kind : 'post');
    setText(p.text);
    setItems(p.media.map(m => ({ key: newKey(), media: m, alt: m.alt ?? '' })));
    setVisibility(p.visibility);
    setTags((p.people_tags ?? []).map(t => ({ user_id: t.user_id, media_index: t.media_index, x: t.x, y: t.y, name: t.user?.name })));
    setPlace(p.location ? { gym_id: p.location.gym_id, name: p.location.name } : null);
    setMusic(p.music ? { track_id: p.music.track_id, start_s: p.music.start_s, label: [p.music.title ?? p.music.link?.title, p.music.artist].filter(Boolean).join(' · ') || 'Song' } : null);
    setWorkout(p.workout ?? null);
    setPolicy(p.comment_policy ?? 'everyone');
    setHideLikes(!!p.likes_hidden);
    setLoaded(true);
  }, [original.data, loaded]);

  const restore = (d: PostDraft) => {
    draftId.current = d.id;
    setKind(d.kind);
    setText(d.text);
    setVisibility(d.visibility);
    setTags(d.tags.map(t => ({ ...t, x: null, y: null, media_index: 0 })));
    setPlace(d.place);
    setMusic(d.music);
    setWorkout(d.workout);
    setPolicy(d.commentPolicy);
    setHideLikes(d.hideLikes);
    setCollab(d.collab);
    if (d.mediaCount) toast({ tone: 'info', title: 'Add your photos again', message: 'Drafts keep your words and settings; the browser can’t keep photos.' });
  };

  // Open a draft from ?draft=.
  useEffect(() => {
    const d = drafts.find(x => x.id === params.get('draft'));
    if (d && !editing) restore(d);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const draft = (): Omit<PostDraft, 'savedAt'> => ({
    id: draftId.current, kind, text, visibility, tags, place, music, workout, commentPolicy: policy, hideLikes, collab, mediaCount: items.length,
  });

  // Keep a draft while writing (words and settings), so closing the tab loses nothing.
  useEffect(() => {
    if (editing || posted.current) return;
    const d = draft();
    if (!draftHasContent(d)) return;
    const t = window.setTimeout(() => setDrafts(saveDraft(d)), 800);
    return () => window.clearTimeout(t);
  }, [kind, text, visibility, tags, place, music, workout, policy, hideLikes, collab, items.length]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => () => items.forEach(i => i.local && URL.revokeObjectURL(i.local.preview)), [items]);

  const locals = items.filter(i => i.local).map(i => i.local!);
  const vis: Visibility = visibility ?? (kind === 'transformation' ? 'followers' : 'public');
  const commentPolicy: CommentPolicy = policy ?? settings.data?.default_comment_policy ?? 'everyone';
  const error = editing
    ? kind === 'post' && !text.trim() && !items.length
      ? 'Write something or keep a photo.'
      : null
    : draftError(kind, text, locals) ?? (kind === 'achievement' && !achievement ? 'Pick the achievement to share.' : null);
  const maxItems = kind === 'transformation' ? 2 : MAX_IMAGES;
  const hasVideo = items.some(isVideo);

  const choose = (k: (typeof KINDS)[number]['key']) => {
    if (k === 'challenge') return navigate('/app/community/challenges/new', { replace: true });
    if (k === 'event' || k === 'group_run') return navigate(`/app/community/events/new?kind=${k === 'group_run' ? 'group_run' : 'meetup'}`, { replace: true });
    setKind(k);
    setItems([]);
    setTags([]);
  };

  const add = async (files: FileList | null) => {
    if (!files?.length) return;
    const picked = await Promise.all(Array.from(files).map(describe));
    const ok = picked.filter(p => kind === 'post' || p.mime.startsWith('image/'));
    setItems(cur => [...cur, ...ok.map(local => ({ key: newKey(), local, alt: '' }))].slice(0, maxItems));
  };

  const move = (from: number, to: number) => {
    const order = moveItem(items.map((_, i) => i), from, to);
    setItems(moveItem(items, from, to));
    setTags(t => remapTags(t, order));
  };
  const removeAt = (index: number) => {
    const order = items.map((_, i) => i).filter(i => i !== index);
    setItems(items.filter((_, i) => i !== index));
    setTags(t => remapTags(t, order));
  };

  const tagInput = (): PeopleTagInput[] => tags.map(t => ({ user_id: t.user_id, media_index: t.media_index, x: t.x ?? null, y: t.y ?? null }));
  const musicInput = (m: Music) => (m ? { track_id: m.track_id, start_s: m.start_s, link: m.link } : null);

  const submit = async () => {
    if (error) return toast({ tone: 'warning', title: error });
    setProgress(0);
    try {
      if (editing) {
        const body: PostEdit = {
          text,
          media: items.map(i => ({ ...i.media!, alt: i.alt.trim() || undefined })),
          visibility: vis,
          people_tags: tagInput(),
          location: place,
          workout: workout ? { source: workout.source, id: workout.id } : null,
          comment_policy: commentPolicy,
          hide_likes: hideLikes,
          ...(musicChanged ? { music: musicInput(music) } : {}),
        };
        const out = await communityApi.editPost(postId!, body);
        patchPost(qc, postId!, out);
        qc.invalidateQueries({ queryKey: communityKeys.all });
        toast({ tone: 'success', title: 'Post updated' });
        navigate(`/app/community/p/${postId}`, { replace: true });
        return;
      }
      const { urls, thumb } = locals.length ? await uploadAll(locals, s => setProgress(s * 0.95)) : { urls: [] as string[], thumb: undefined };
      const extra: { alt?: string; thumbUrl?: string }[] = [];
      for (const it of items) {
        let thumbUrl: string | undefined;
        if (isVideo(it)) {
          // A chosen cover wins; otherwise the frame we grabbed from the video. A missing cover never blocks the post.
          thumbUrl = it.cover ? await uploadBlob(it.cover, it.cover.type || 'image/jpeg').catch(() => thumb) : thumb;
        }
        extra.push({ alt: it.alt, thumbUrl });
      }
      setProgress(1);
      const details: Record<string, unknown> = {};
      if (kind === 'transformation') {
        if (weeks) details.weeks = Number(weeks);
        if (kg) details.weight_change_kg = Number(kg);
      }
      if (kind === 'achievement' && achievement) Object.assign(details, { title: achievement.title, key: achievement.key, stat: achievement.stat });
      const post = await communityApi.createPost({
        kind,
        text,
        media: toMedia(kind, locals, urls, dates, extra),
        visibility: vis,
        ...(Object.keys(details).length ? { details } : {}),
        ...(tags.length ? { people_tags: tagInput() } : {}),
        ...(place ? { location: place } : {}),
        ...(music ? { music: musicInput(music) } : {}),
        ...(workout ? { workout: { source: workout.source, id: workout.id } } : {}),
        comment_policy: commentPolicy,
        hide_likes: hideLikes,
        ...(collab ? { collab_user_id: collab.user_id } : {}),
      });
      posted.current = true;
      removeDraft(draftId.current);
      qc.invalidateQueries({ queryKey: communityKeys.all });
      toast({
        tone: 'success',
        title: 'Posted',
        message: collab ? `${collab.name} will be asked to co-author it.` : vis === 'public' ? 'Your crew can see it now.' : vis === 'close_friends' ? 'Shared with your Training circle.' : 'Visible to your followers.',
      });
      navigate(`/app/community/p/${post.id}`, { replace: true });
    } catch (e) {
      toast({ tone: 'error', title: editing ? 'Couldn’t save changes' : 'Couldn’t post', message: e instanceof Error && !('response' in e) ? e.message : getApiErrorMessage(e) });
    } finally {
      setProgress(null);
    }
  };

  const discard = async () => {
    if (!(await confirmDialog({ title: 'Discard this post?', message: 'Your draft is deleted.', confirmLabel: 'Discard', tone: 'danger' }))) return;
    posted.current = true;
    setDrafts(removeDraft(draftId.current));
    navigate('/app/community', { replace: true });
  };

  const busy = progress !== null;
  const tagCount = (i: number) => tags.filter(t => t.media_index === i && t.x != null).length;

  if (editing && !loaded) {
    return (
      <div className="mx-auto flex w-full max-w-[640px] flex-col gap-4">
        <AppBar caption="Edit post" onBack={() => navigate(-1)} />
        {original.isError ? (
          <Text tone="muted">This post can’t be edited. It may have been deleted.</Text>
        ) : (
          <>
            <Skeleton className="h-32" rounded="xl" />
            <Skeleton className="h-14" rounded="xl" />
          </>
        )}
      </div>
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-[640px] flex-col gap-5 pb-24 md:pb-0">
      <AppBar caption={editing ? 'Edit post' : 'Create'} onBack={() => navigate(-1)} />
      {!editing ? (
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none]" role="radiogroup" aria-label="What to create">
          {drafts.filter(d => d.id !== draftId.current).length ? (
            <Chip label={`Drafts (${drafts.filter(d => d.id !== draftId.current).length})`} icon={<FileText size={14} aria-hidden />} onClick={() => setSheet('drafts')} />
          ) : null}
          {KINDS.map(k => (
            <Chip key={k.key} label={k.label} icon={<k.icon size={14} aria-hidden />} selected={k.key === kind} onClick={() => choose(k.key)} />
          ))}
        </div>
      ) : null}

      {kind === 'achievement' && !editing ? (
        <section className="flex flex-col gap-2">
          <Text variant="label" tone="subtle">
            Your milestones
          </Text>
          {achievements.data?.length ? (
            achievements.data.map(a => (
              <button
                key={a.key}
                type="button"
                role="radio"
                aria-checked={achievement?.key === a.key}
                onClick={() => setAchievement(a)}
                className={cn('flex items-center gap-3 rounded-gm-xl border-[1.5px] bg-surface p-3 text-left', achievement?.key === a.key ? 'border-accent' : 'border-border')}>
                <Award size={22} className="text-accent" aria-hidden />
                <span className="min-w-0">
                  <span className="t-subtitle block text-ink">{a.title}</span>
                  <span className="t-footnote block text-ink-muted">{a.body}</span>
                </span>
              </button>
            ))
          ) : (
            <Text variant="footnote" tone="muted">
              {achievements.isLoading ? 'Finding your milestones…' : 'No milestones yet: a 7-day streak, 10 check-ins, a 5 km run or a finished challenge will show here.'}
            </Text>
          )}
        </section>
      ) : null}

      <div className="flex flex-col gap-1.5">
        <TextArea
          ref={caption}
          label={kind === 'transformation' ? 'Your story' : 'Caption'}
          placeholder={kind === 'transformation' ? '12 weeks of consistency…' : 'What did you train today? Add #tags and @mention your crew'}
          value={text}
          onChange={e => {
            setText(e.target.value);
            setCursor(e.target.selectionEnd ?? e.target.value.length);
          }}
          onSelect={e => setCursor(e.currentTarget.selectionEnd ?? 0)}
          maxLength={2000}
          rows={4}
          optional={kind !== 'post'}
        />
        <MentionSuggestions
          text={text}
          cursor={cursor}
          onInsert={u => {
            const next = insertMention(text, cursor, u);
            setText(next.text);
            setCursor(next.cursor);
            requestAnimationFrame(() => {
              caption.current?.focus();
              caption.current?.setSelectionRange(next.cursor, next.cursor);
            });
          }}
        />
      </div>

      {kind !== 'achievement' ? (
        <section className="flex flex-col gap-2">
          <Text variant="label" tone="subtle">
            {kind === 'transformation' ? 'Before and after photos' : editing ? 'Photos (reorder, remove, describe)' : `Photos (up to ${MAX_IMAGES}) or a video (up to 60 s)`}
          </Text>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
            {items.map((it, i) => (
              <div key={it.key} className="relative aspect-square overflow-hidden rounded-gm-md bg-surface-sunken">
                {it.cover ? (
                  <CoverPreview file={it.cover} />
                ) : isVideo(it) && it.local ? (
                  <video src={it.local.preview} muted playsInline className="h-full w-full object-cover" />
                ) : (
                  <img src={srcOf(it)} alt={it.alt} className="h-full w-full object-cover" />
                )}
                {isVideo(it) ? (
                  <span className="t-caption absolute left-1.5 top-1.5 rounded bg-black/60 px-1.5 text-white">Video{it.local ? ` · ${Math.round((it.local.durationMs ?? 0) / 1000)}s` : ''}</span>
                ) : kind === 'transformation' ? (
                  <span className={cn('t-label-sm absolute left-1.5 top-1.5 rounded px-1.5 py-0.5 text-white', i === 0 ? 'bg-black/60' : 'bg-accent')}>{i === 0 ? 'Before' : 'After'}</span>
                ) : tagCount(i) ? (
                  <span className="t-caption absolute left-1.5 top-1.5 flex items-center gap-0.5 rounded bg-black/60 px-1.5 text-white">
                    <UserRound size={10} aria-hidden /> {tagCount(i)}
                  </span>
                ) : null}
                <button type="button" onClick={() => removeAt(i)} aria-label={`Remove item ${i + 1}`} className="absolute right-1 top-1 flex h-7 w-7 items-center justify-center rounded-full bg-black/60 text-white">
                  <X size={14} />
                </button>
                <div className="absolute inset-x-0 bottom-0 flex h-8 items-center justify-evenly bg-black/60 text-white">
                  {i > 0 && kind !== 'transformation' ? (
                    <button type="button" onClick={() => move(i, i - 1)} aria-label={`Move item ${i + 1} earlier`} className="flex h-8 w-7 items-center justify-center">
                      <ChevronLeft size={16} />
                    </button>
                  ) : null}
                  <button type="button" onClick={() => setAltFor(i)} aria-label={`Alt text for item ${i + 1}${it.alt ? `: ${it.alt}` : ''}`} className={cn('t-label-sm h-8 px-1', it.alt && 'text-accent')}>
                    ALT
                  </button>
                  {!isVideo(it) && kind === 'post' ? (
                    <button type="button" onClick={() => setTagging(i)} aria-label={`Tag people on photo ${i + 1}`} className="flex h-8 w-7 items-center justify-center">
                      <UserRound size={14} />
                    </button>
                  ) : null}
                  {isVideo(it) && it.local ? (
                    <button
                      type="button"
                      onClick={() => {
                        setCoverFor(i);
                        coverInput.current?.click();
                      }}
                      aria-label="Choose cover image"
                      className="flex h-8 w-7 items-center justify-center">
                      <ImagePlus size={14} />
                    </button>
                  ) : null}
                  {i < items.length - 1 && kind !== 'transformation' ? (
                    <button type="button" onClick={() => move(i, i + 1)} aria-label={`Move item ${i + 1} later`} className="flex h-8 w-7 items-center justify-center">
                      <ChevronRight size={16} />
                    </button>
                  ) : null}
                </div>
              </div>
            ))}
            {!editing && items.length < maxItems && !hasVideo ? (
              <button
                type="button"
                onClick={() => fileInput.current?.click()}
                className="t-caption flex aspect-square flex-col items-center justify-center gap-1 rounded-gm-md border-[1.5px] border-dashed border-border bg-surface text-ink-muted hover:border-accent-border">
                <ImagePlus size={22} className="text-accent" aria-hidden />
                {kind === 'transformation' ? (items.length ? 'After' : 'Before') : 'Add'}
              </button>
            ) : null}
          </div>
          {hasVideo && !editing ? (
            <Text variant="caption" tone="subtle">
              We use a frame from the video as its cover. Tap the picture icon to choose your own.
            </Text>
          ) : null}
          <input
            ref={fileInput}
            type="file"
            hidden
            multiple={kind === 'post'}
            accept={kind === 'post' ? 'image/jpeg,image/png,image/webp,image/heic,video/mp4,video/quicktime' : 'image/jpeg,image/png,image/webp,image/heic'}
            onChange={e => {
              add(e.target.files);
              e.target.value = '';
            }}
          />
          <input
            ref={coverInput}
            type="file"
            hidden
            accept="image/jpeg,image/png,image/webp"
            onChange={e => {
              const f = e.target.files?.[0];
              if (f && coverFor != null) setItems(cur => cur.map((x, i) => (i === coverFor ? { ...x, cover: f } : x)));
              e.target.value = '';
              setCoverFor(null);
            }}
          />
        </section>
      ) : null}

      {kind === 'transformation' && !editing ? (
        <div className="grid grid-cols-2 gap-3">
          <DateField label="Before photo date" optional value={dates[0]} onChange={v => setDates(d => [v, d[1]])} max={new Date().toISOString().slice(0, 10)} />
          <DateField label="After photo date" optional value={dates[1]} onChange={v => setDates(d => [d[0], v])} max={new Date().toISOString().slice(0, 10)} />
          <TextField label="Weeks" optional inputMode="numeric" value={weeks} onChange={e => setWeeks(e.target.value.replace(/\D/g, '').slice(0, 3))} />
          <TextField label="Weight change kg" optional inputMode="decimal" value={kg} onChange={e => setKg(e.target.value.replace(/[^\d.-]/g, '').slice(0, 6))} />
        </div>
      ) : null}

      {workout ? (
        <div className="flex flex-col gap-1">
          <WorkoutCardView card={workout} compact />
          <Button label="Remove workout" size="sm" variant="ghost" onClick={() => setWorkout(null)} />
        </div>
      ) : null}

      <ListGroup>
        <ListItem
          icon={UserRound}
          title="Tag people"
          subtitle={tags.length ? tags.map(t => t.name ?? 'Someone').join(', ') : items.some(i => !isVideo(i)) ? 'Tap the person icon on a photo to place a tag' : 'Workout buddies, your trainer'}
          onClick={() => {
            const firstPhoto = items.findIndex(i => !isVideo(i));
            if (kind === 'post' && firstPhoto >= 0) setTagging(firstPhoto);
            else setSheet('people');
          }}
          chevron
        />
        <ListItem
          icon={MapPin}
          title={place ? place.name : 'Add gym or place'}
          subtitle={place ? (place.gym_id ? 'Gym on Gymmigo · tap to change' : 'Place · tap to change') : undefined}
          onClick={() => setSheet('place')}
          right={place ? <ClearButton onClick={() => setPlace(null)} label="Remove place" /> : undefined}
          chevron={!place}
        />
        <ListItem
          icon={Music2}
          title={music?.label ?? 'Add music'}
          subtitle={music ? 'Tap to change' : 'Workout tracks or a song link'}
          onClick={() => setSheet('music')}
          right={
            music ? (
              <ClearButton
                onClick={() => {
                  setMusic(null);
                  setMusicChanged(true);
                }}
                label="Remove music"
              />
            ) : undefined
          }
          chevron={!music}
        />
        <ListItem icon={Dumbbell} title={workout ? 'Change workout' : 'Attach workout'} subtitle="From your logs, runs or gym visits" onClick={() => setSheet('workout')} chevron />
        {!editing ? (
          <ListItem
            icon={UserPlus}
            title={collab ? `Co-author: ${collab.name}` : 'Invite training partner'}
            subtitle={collab ? 'They’ll be asked to accept' : 'Post together; it shows on both profiles'}
            onClick={() => setSheet('collab')}
            right={collab ? <ClearButton onClick={() => setCollab(null)} label="Remove co-author" /> : undefined}
            chevron={!collab}
          />
        ) : null}
      </ListGroup>

      <section className="flex flex-col gap-2">
        <Text variant="label" tone="subtle">
          Who can see it
        </Text>
        <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Who can see it">
          <Chip label="Everyone" selected={vis === 'public'} onClick={() => setVisibility('public')} />
          <Chip label="Followers" selected={vis === 'followers'} onClick={() => setVisibility('followers')} />
          <Chip label="Training circle" selected={vis === 'close_friends'} onClick={() => setVisibility('close_friends')} />
        </div>
        <Text variant="caption" tone="subtle">
          {vis === 'close_friends'
            ? 'Only people in your Training circle. Manage it in Community privacy.'
            : kind === 'transformation'
              ? 'Progress photos are followers-only unless you choose Everyone.'
              : vis === 'followers'
                ? 'Only your followers.'
                : 'Anyone on Gymmigo.'}
        </Text>
      </section>

      <section className="flex flex-col gap-2">
        <Text variant="label" tone="subtle">
          Comments
        </Text>
        <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Who can comment">
          <Chip label="Everyone" selected={commentPolicy === 'everyone'} onClick={() => setPolicy('everyone')} />
          <Chip label="Followers" selected={commentPolicy === 'followers'} onClick={() => setPolicy('followers')} />
          <Chip label="Off" selected={commentPolicy === 'off'} onClick={() => setPolicy('off')} />
        </div>
        <div className="flex items-center gap-3">
          <div className="min-w-0 flex-1">
            <p className="t-subtitle text-ink">Hide like count</p>
            <p className="t-caption text-ink-subtle">Only you see the number. Less comparing, more training.</p>
          </div>
          <Toggle checked={hideLikes} onChange={setHideLikes} label="Hide like count" />
        </div>
      </section>

      {error && (text || items.length) ? (
        <Text variant="footnote" tone="warning" role="alert">
          {error}
        </Text>
      ) : null}
      {!editing && draftHasContent(draft()) ? (
        <div className="flex items-center justify-between gap-3">
          <Text variant="caption" tone="subtle">
            Draft kept in this browser.
          </Text>
          <Button label="Discard" size="sm" variant="ghost" onClick={discard} />
        </div>
      ) : null}
      <div className="fixed inset-x-0 bottom-[calc(64px+env(safe-area-inset-bottom))] z-20 border-t border-border bg-background px-4 py-3 md:static md:border-0 md:bg-transparent md:p-0">
        <Button
          label={busy ? (locals.length ? `Uploading ${Math.round((progress ?? 0) * 100)}%` : editing ? 'Saving…' : 'Posting…') : editing ? 'Save changes' : 'Share'}
          loading={busy}
          disabled={busy || !!error}
          onClick={submit}
          fullWidth
        />
      </div>

      <PlaceSheet
        open={sheet === 'place'}
        onClose={() => setSheet(null)}
        onPick={p => {
          setPlace(p);
          setSheet(null);
        }}
      />
      <MusicSheet
        open={sheet === 'music'}
        onClose={() => setSheet(null)}
        onPick={m => {
          setMusic(m);
          setMusicChanged(true);
          setSheet(null);
        }}
      />
      <WorkoutSheet
        open={sheet === 'workout'}
        onClose={() => setSheet(null)}
        onPick={w => {
          setWorkout(w);
          setSheet(null);
        }}
      />
      <PeopleSheet
        open={sheet === 'collab'}
        title="Invite training partner"
        hint="They need a public account. When they accept, the post shows on both profiles."
        onClose={() => setSheet(null)}
        onPick={u => {
          setCollab({ user_id: u.user_id, name: u.name });
          setSheet(null);
        }}
      />
      <PeopleSheet
        open={sheet === 'people'}
        title="Tag people"
        selected={tags.map(t => t.user_id)}
        onClose={() => setSheet(null)}
        onPick={u => setTags(t => (t.some(x => x.user_id === u.user_id) ? t.filter(x => x.user_id !== u.user_id) : [...t, { user_id: u.user_id, media_index: 0, x: null, y: null, name: u.name }]))}
      />
      <TagEditor
        item={tagging != null ? items[tagging] : null}
        index={tagging ?? 0}
        tags={tags.filter(t => t.media_index === tagging)}
        onAdd={t => setTags(cur => [...cur.filter(x => x.user_id !== t.user_id), t])}
        onRemove={uid => setTags(cur => cur.filter(x => !(x.user_id === uid && x.media_index === tagging)))}
        onClose={() => setTagging(null)}
      />
      <AltSheet
        item={altFor != null ? items[altFor] : null}
        onSave={alt => {
          setItems(cur => cur.map((x, i) => (i === altFor ? { ...x, alt } : x)));
          setAltFor(null);
        }}
        onClose={() => setAltFor(null)}
      />
      <Sheet open={sheet === 'drafts'} onClose={() => setSheet(null)} title="Drafts">
        <div className="flex flex-col gap-2">
          <ListGroup>
            {drafts
              .filter(d => d.id !== draftId.current)
              .map(d => (
                <ListItem
                  key={d.id}
                  icon={FileText}
                  title={d.text.trim().slice(0, 60) || `${d.mediaCount} photo${d.mediaCount === 1 ? '' : 's'}`}
                  subtitle={`${d.kind} · saved ${new Date(d.savedAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}`}
                  onClick={() => {
                    restore(d);
                    setSheet(null);
                  }}
                  right={<ClearButton onClick={() => setDrafts(removeDraft(d.id))} label="Delete draft" />}
                />
              ))}
          </ListGroup>
          <Text variant="caption" tone="subtle">
            Drafts are kept in this browser only, without photos.
          </Text>
        </div>
      </Sheet>
    </div>
  );
}

function CoverPreview({ file }: { file: File }) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    // A blob URL is an outside resource: made here, revoked on cleanup (useMemo would leak it under StrictMode).
    const u = URL.createObjectURL(file);
    setUrl(u); // eslint-disable-line react-hooks/set-state-in-effect
    return () => URL.revokeObjectURL(u);
  }, [file]);
  return url ? <img src={url} alt="Video cover" className="h-full w-full object-cover" /> : null;
}

/** Tap a spot on the photo, then pick who it is. Tags show as name bubbles; tap one to remove it. */
function TagEditor({ item, index, tags, onAdd, onRemove, onClose }: { item: Item | null; index: number; tags: Tag[]; onAdd: (t: Tag) => void; onRemove: (userId: string) => void; onClose: () => void }) {
  const [point, setPoint] = useState<{ x: number; y: number } | null>(null);
  const people = tags.filter(t => t.x != null);
  if (!item) return null;
  return (
    <>
      <Sheet open={!point} onClose={onClose} title="Tag people" footer={<Button label="Done" onClick={onClose} fullWidth />}>
        <div className="flex flex-col items-center gap-2">
          <Text variant="footnote" tone="muted">
            Tap where they are in the photo.
          </Text>
          <div
            role="button"
            tabIndex={0}
            aria-label="Photo. Tap to tag someone here"
            onClick={e => {
              const r = e.currentTarget.getBoundingClientRect();
              setPoint(tagPoint(e.clientX - r.left, e.clientY - r.top, r.width, r.height));
            }}
            onKeyDown={e => e.key === 'Enter' && setPoint({ x: 0.5, y: 0.5 })}
            className="relative w-full max-w-[420px] cursor-crosshair overflow-hidden rounded-gm-md bg-surface-sunken">
            <img src={srcOf(item)} alt={item.alt || 'Photo'} className="block max-h-[60vh] w-full object-contain" draggable={false} />
            {people.map(t => (
              <button
                key={t.user_id}
                type="button"
                onClick={e => {
                  e.stopPropagation();
                  onRemove(t.user_id);
                }}
                aria-label={`Remove tag ${t.name ?? ''}`}
                className="t-caption absolute max-w-[130px] -translate-x-1/2 truncate rounded-lg bg-black/75 px-2 py-1 text-white"
                style={{ left: `${(t.x ?? 0.5) * 100}%`, top: `${Math.min(90, (t.y ?? 0.5) * 100)}%` }}>
                {t.name ?? 'Tagged'} ×
              </button>
            ))}
          </div>
          {people.length ? null : (
            <Text variant="caption" tone="subtle">
              No one tagged on this photo yet.
            </Text>
          )}
        </div>
      </Sheet>
      <PeopleSheet
        open={!!point}
        title="Who’s this?"
        hint="Tagged people get a notification. They can remove themselves any time."
        onClose={() => setPoint(null)}
        onPick={u => {
          if (point) onAdd({ user_id: u.user_id, media_index: index, x: point.x, y: point.y, name: u.name });
          setPoint(null);
        }}
      />
    </>
  );
}

/** Alt text: a short description for people who use a screen reader. */
function AltSheet({ item, onSave, onClose }: { item: Item | null; onSave: (alt: string) => void; onClose: () => void }) {
  const [value, setValue] = useState(item?.alt ?? '');
  const [forKey, setForKey] = useState(item?.key);
  if (item?.key !== forKey) {
    setForKey(item?.key);
    setValue(item?.alt ?? '');
  }
  if (!item) return null;
  return (
    <Sheet open onClose={onClose} title="Alt text" footer={<Button label="Save" onClick={() => onSave(value.trim())} fullWidth />}>
      <div className="flex flex-col gap-3">
        <img src={srcOf(item)} alt="" className="h-44 w-full rounded-gm-md bg-surface-sunken object-cover" />
        <TextArea
          label="Describe this photo"
          placeholder="e.g. Me at the squat rack, 100 kg on the bar"
          value={value}
          onChange={e => setValue(e.target.value)}
          maxLength={MAX_ALT}
          rows={3}
          helper="Read aloud to people who use a screen reader."
        />
      </div>
    </Sheet>
  );
}

function ClearButton({ onClick, label }: { onClick: () => void; label: string }) {
  return (
    <button
      type="button"
      onClick={e => {
        e.stopPropagation();
        onClick();
      }}
      aria-label={label}
      className="flex h-9 w-9 items-center justify-center rounded-full text-ink-subtle hover:bg-surface-sunken">
      <X size={18} />
    </button>
  );
}
