import { useEffect, useState } from 'react';
import { CalendarDays, CalendarPlus, Check, Footprints, MapPin, MoreHorizontal, Pencil, Plus, Share2, Target, Users, XCircle } from 'lucide-react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useInfiniteQuery, useQuery, useQueryClient } from '@tanstack/react-query';
import { communityApi, type Challenge, type ChallengesTab, type CommunityEvent, type EventKind, type EventsTab, type NewEvent } from '../../api/community';
import { AuthorLine, ChallengeCard, EventCard, OfficialMark } from '../../components/community/Cards';
import { SafetySheet, type SafetyTarget } from '../../components/community/SafetySheet';
import { Sentinel } from '../../components/community/Sentinel';
import { AppBar, Avatar, Badge, Button, Card, Chip, confirmDialog, DateField, EmptyState, ErrorState, SectionHeader, SegmentedControl, Skeleton, Text, TextArea, TextField, TimeField, Toggle, useToast } from '../../components/kit';
import { useGeoLocation } from '../../context/LocationContext';
import { communityKeys, patchRef } from '../../features/community/hooks';
import { EVENT_KIND_LABEL, eventWhen, rsvpAction } from '../../features/community/logic';
import { uploadBlob } from '../../features/community/upload';
import { hm, icsFor, toIso, ymd } from '../../features/community/calendar';
import { getApiErrorMessage } from '../../utils/api';

type Section = 'events' | 'challenges';
const EVENT_TABS: { value: EventsTab; label: string }[] = [
  { value: 'upcoming', label: 'Upcoming' },
  { value: 'nearby', label: 'Nearby' },
  { value: 'going', label: 'Going' },
  { value: 'hosting', label: 'Hosting' },
  { value: 'past', label: 'Past' },
];
const CHALLENGE_TABS: { value: ChallengesTab; label: string }[] = [
  { value: 'active', label: 'Active' },
  { value: 'joined', label: 'Joined' },
  { value: 'official', label: 'Official' },
  { value: 'mine', label: 'Created by me' },
];

/** Community › Events (and Challenges at /app/community/challenges). */
export function EventsPage({ section = 'events' }: { section?: Section }) {
  const navigate = useNavigate();
  const [eventTab, setEventTab] = useState<EventsTab>('upcoming');
  const [challengeTab, setChallengeTab] = useState<ChallengesTab>('active');
  const { selectedLocation } = useGeoLocation();
  const near = selectedLocation?.latitude != null && selectedLocation?.longitude != null ? { lat: selectedLocation.latitude, lng: selectedLocation.longitude } : null;
  const events = useInfiniteQuery({
    queryKey: [...communityKeys.events(eventTab), near?.lat ?? null, near?.lng ?? null],
    queryFn: ({ pageParam }) => communityApi.events(eventTab, pageParam, eventTab === 'nearby' ? near : null),
    initialPageParam: 1,
    getNextPageParam: last => (last.has_more ? last.page + 1 : undefined),
    enabled: section === 'events',
  });
  const challenges = useInfiniteQuery({
    queryKey: communityKeys.challenges(challengeTab),
    queryFn: ({ pageParam }) => communityApi.challenges(challengeTab, pageParam),
    initialPageParam: 1,
    getNextPageParam: last => (last.has_more ? last.page + 1 : undefined),
    enabled: section === 'challenges',
  });
  const q = section === 'events' ? events : challenges;
  const items: (CommunityEvent | Challenge)[] = section === 'events' ? events.data?.pages.flatMap(p => p.items) ?? [] : challenges.data?.pages.flatMap(p => p.items) ?? [];
  const switchTo = (s: Section) => {
    navigate(s === 'events' ? '/app/community/events' : '/app/community/challenges', { replace: true });
  };

  return (
    <div className="mx-auto flex w-full max-w-[720px] flex-col gap-4">
      <div className="flex items-center justify-between gap-3">
        <h1 className="t-h1 text-ink">{section === 'events' ? 'Events' : 'Challenges'}</h1>
        <Button
          label={section === 'events' ? 'Host' : 'Start one'}
          icon={Plus}
          size="sm"
          to={section === 'events' ? '/app/community/events/new' : '/app/community/challenges/new'}
        />
      </div>
      <SegmentedControl<Section>
        aria-label="Events or challenges"
        value={section}
        onChange={switchTo}
        options={[
          { value: 'events', label: 'Events & runs' },
          { value: 'challenges', label: 'Challenges' },
        ]}
      />
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none]">
        {section === 'events'
          ? EVENT_TABS.map(t => <Chip key={t.value} label={t.label} selected={eventTab === t.value} onClick={() => setEventTab(t.value)} />)
          : CHALLENGE_TABS.map(t => <Chip key={t.value} label={t.label} selected={challengeTab === t.value} onClick={() => setChallengeTab(t.value)} />)}
      </div>
      {q.isLoading ? (
        <div className="grid gap-3 sm:grid-cols-2">
          <Skeleton className="h-44" rounded="xl" />
          <Skeleton className="h-44" rounded="xl" />
        </div>
      ) : q.isError ? (
        <ErrorState onRetry={() => q.refetch()} />
      ) : !items.length ? (
        section === 'events' ? (
          <EmptyState
            icon={CalendarDays}
            title={eventTab === 'nearby' && !near ? 'Set your location' : 'No events here yet'}
            message={eventTab === 'nearby' && !near ? 'Pick your area from the top bar to see events near you.' : 'Host a group run or meetup and invite your crew.'}
            actionLabel="Host an event"
            actionTo="/app/community/events/new"
          />
        ) : (
          <EmptyState icon={Target} title="No challenges here yet" message="Start one: steps, check-ins, km or a daily habit. Progress fills itself." actionLabel="Start a challenge" actionTo="/app/community/challenges/new" />
        )
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {items.map(i => (i.type === 'event' ? <EventCard key={i.id} event={i} /> : <ChallengeCard key={i.id} challenge={i} />))}
        </div>
      )}
      {items.length ? <Sentinel onVisible={() => q.hasNextPage && !q.isFetchingNextPage && q.fetchNextPage()} loading={q.isFetchingNextPage} done={!q.hasNextPage} doneLabel="That’s all for now" /> : null}
    </div>
  );
}

/** One event: details, who's going, Join / Leave; hosts edit, cancel, check in and start the group run. */
export function EventPage() {
  const { eventId = '' } = useParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [menu, setMenu] = useState<SafetyTarget | null>(null);
  const ev = useQuery({ queryKey: communityKeys.event(eventId), queryFn: () => communityApi.event(eventId) });
  const people = useQuery({ queryKey: communityKeys.attendees(eventId), queryFn: () => communityApi.attendees(eventId), enabled: !!ev.data });
  const e = ev.data;
  const url = `${window.location.origin}/app/community/e/${eventId}`;

  const run = async (fn: () => Promise<CommunityEvent>, ok?: string) => {
    setBusy(true);
    try {
      const next = await fn();
      qc.setQueryData(communityKeys.event(eventId), next);
      patchRef(qc, next);
      qc.invalidateQueries({ queryKey: communityKeys.attendees(eventId) });
      qc.invalidateQueries({ queryKey: ['community', 'events'] });
      if (ok) toast({ tone: 'success', title: ok });
    } catch (err) {
      toast({ tone: 'error', title: 'Couldn’t update', message: getApiErrorMessage(err) });
    } finally {
      setBusy(false);
    }
  };
  const startRun = async () => {
    setBusy(true);
    try {
      const r = await communityApi.startRun(eventId);
      qc.setQueryData(communityKeys.event(eventId), r.event);
      navigate(`/app/run-room/${r.room_id}`);
    } catch (err) {
      toast({ tone: 'error', title: 'Couldn’t start the run', message: getApiErrorMessage(err) });
    } finally {
      setBusy(false);
    }
  };
  const share = async () => {
    if (!e) return;
    if (navigator.share) await navigator.share({ title: e.title, text: `${e.title} · ${eventWhen(e.starts_at)}`, url }).catch(() => undefined);
    else {
      await navigator.clipboard?.writeText(url);
      toast({ tone: 'success', title: 'Link copied' });
    }
  };
  const addToCalendar = () => {
    if (!e) return;
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([icsFor(e, url)], { type: 'text/calendar' }));
    a.download = `${e.title.replace(/[^\w]+/g, '-').slice(0, 40) || 'event'}.ics`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };

  if (ev.isError) {
    return (
      <div className="mx-auto max-w-[640px]">
        <AppBar caption="Event" backTo="/app/community/events" />
        <ErrorState title="This event isn’t available" message="It may have been removed." onRetry={() => ev.refetch()} />
      </div>
    );
  }
  if (!e) {
    return (
      <div className="mx-auto flex max-w-[640px] flex-col gap-4">
        <AppBar caption="Event" backTo="/app/community/events" />
        <Skeleton className="h-48" rounded="xl" />
      </div>
    );
  }
  const act = rsvpAction(e);
  const going = (people.data?.items ?? []).filter(p => p.status !== 'waitlist');
  const waiting = (people.data?.items ?? []).filter(p => p.status === 'waitlist');
  const mapUrl = e.lat != null && e.lng != null ? `https://www.google.com/maps/search/?api=1&query=${e.lat},${e.lng}` : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([e.venue_name, e.city].filter(Boolean).join(', '))}`;
  const open = e.state !== 'cancelled' && e.state !== 'done';

  return (
    <div className="mx-auto flex w-full max-w-[640px] flex-col gap-5 pb-28 md:pb-6">
      <AppBar
        caption="Event"
        onBack={() => navigate(-1)}
        right={
          <div className="flex gap-1">
            <button type="button" onClick={share} aria-label="Share event" className="flex h-10 w-10 items-center justify-center rounded-full hover:bg-surface-sunken">
              <Share2 size={18} />
            </button>
            {!e.is_host ? (
              <button type="button" aria-label="More" onClick={() => setMenu({ type: 'event', id: e.id, userId: e.host?.user_id, userName: e.host?.name })} className="flex h-10 w-10 items-center justify-center rounded-full hover:bg-surface-sunken">
                <MoreHorizontal size={18} />
              </button>
            ) : null}
          </div>
        }
      />
      {e.cover_url ? <img src={e.cover_url} alt="" className="aspect-video w-full rounded-gm-xl object-cover" /> : null}
      <div className="flex flex-col gap-1">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="t-label text-accent-text">{EVENT_KIND_LABEL[e.kind]}</span>
          {e.official ? <OfficialMark /> : null}
          {e.state === 'live' ? <Badge label="Happening now" tone="success" dot /> : null}
          {e.state === 'cancelled' ? <Badge label="Cancelled" tone="danger" /> : null}
          {e.state === 'done' ? <Badge label="Ended" /> : null}
          {e.my_status === 'waitlist' ? <Badge label="Waitlist" tone="warning" /> : null}
        </div>
        <h1 className="t-display break-words text-ink">{e.title}</h1>
      </div>
      <Card className="flex flex-col gap-3">
        <Row icon={CalendarDays} title={eventWhen(e.starts_at)} sub={e.ends_at ? `Until ${new Date(e.ends_at).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}` : undefined}>
          <button type="button" onClick={addToCalendar} className="t-button-sm inline-flex h-9 items-center gap-1 rounded-gm-sm px-2 text-accent-text hover:bg-surface-sunken">
            <CalendarPlus size={16} aria-hidden /> Add
          </button>
        </Row>
        {e.venue_name || e.city ? (
          <a href={mapUrl} target="_blank" rel="noreferrer">
            <Row icon={MapPin} title={e.venue_name || e.city || ''} sub={[e.venue_name ? e.city : null, 'Open in maps'].filter(Boolean).join(' · ')} />
          </a>
        ) : null}
        <Row icon={Users} title={`${e.going_count} going${e.capacity ? ` of ${e.capacity}` : ''}`} sub={e.waitlist_count ? `${e.waitlist_count} on the waitlist` : e.capacity ? `${e.spots_left} spots left` : 'No limit'} />
      </Card>
      {e.host ? (
        <section>
          <SectionHeader label="Host" />
          <AuthorLine author={e.host} sub={e.host.city ?? undefined} />
        </section>
      ) : null}
      {e.description ? (
        <section>
          <SectionHeader label="About" />
          <Text className="whitespace-pre-line">{e.description}</Text>
        </section>
      ) : null}
      <section className="flex flex-col gap-1">
        <SectionHeader label={`Going (${going.length})`} meta={e.is_host && open ? 'Tap to check in' : undefined} />
        {going.map(p => (
          <button
            key={p.user_id}
            type="button"
            disabled={!e.is_host || p.is_me}
            onClick={() => communityApi.checkIn(e.id, p.user_id).then(() => people.refetch()).catch(err => toast({ tone: 'error', title: getApiErrorMessage(err) }))}
            className="flex min-h-11 items-center gap-3 rounded-gm-md px-1 text-left enabled:hover:bg-surface-sunken">
            <Avatar name={p.name} src={p.avatar_url} size={36} />
            <span className="t-callout min-w-0 flex-1 truncate text-ink">
              {p.name}
              {p.is_me ? ' (you)' : ''}
            </span>
            {p.status === 'checked_in' ? <Badge label="Checked in" tone="success" /> : e.is_host && !p.is_me ? <Check size={18} className="text-ink-subtle" /> : null}
          </button>
        ))}
        {waiting.length ? <Text variant="footnote" tone="muted">Waitlist: {waiting.map(w => w.name).join(', ')}</Text> : null}
      </section>

      {open ? (
        <div className="fixed inset-x-0 bottom-[calc(64px+env(safe-area-inset-bottom))] z-20 flex gap-2 border-t border-border bg-background px-4 py-3 md:static md:border-0 md:bg-transparent md:p-0">
          {e.is_host ? (
            <>
              {e.kind === 'group_run' ? (
                e.run_room_id ? (
                  <Button label="Open live run" icon={Footprints} to={`/app/run-room/${e.run_room_id}`} className="flex-1" />
                ) : (
                  <Button label={e.can_start_run ? 'Start group run' : 'Start opens 2 h before'} icon={Footprints} loading={busy} disabled={!e.can_start_run} onClick={startRun} className="flex-1" />
                )
              ) : null}
              <Button label="Edit" icon={Pencil} variant="secondary" to={`/app/community/e/${e.id}/edit`} className={e.kind === 'group_run' ? '' : 'flex-1'} />
              <Button
                label="Cancel"
                icon={XCircle}
                variant="danger"
                onClick={async () => {
                  if (await confirmDialog({ title: 'Cancel this event?', message: 'Everyone going and on the waitlist gets a notification.', confirmLabel: 'Cancel event', tone: 'danger' }))
                    run(() => communityApi.cancelEvent(eventId), 'Event cancelled');
                }}
              />
            </>
          ) : (
            <Button
              label={act.label}
              variant={act.tone}
              loading={busy}
              disabled={!act.action}
              fullWidth
              onClick={() => run(() => (act.action === 'rsvp' ? communityApi.rsvp(eventId) : communityApi.leaveEvent(eventId)), act.action === 'rsvp' ? 'You’re in! We’ll remind you an hour before.' : 'RSVP cancelled')}
            />
          )}
        </div>
      ) : null}
      <SafetySheet target={menu} onClose={() => setMenu(null)} />
    </div>
  );
}

function Row({ icon: Icon, title, sub, children }: { icon: typeof MapPin; title: string; sub?: string; children?: React.ReactNode }) {
  return (
    <div className="flex items-center gap-3">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-gm-md bg-accent-soft text-accent-text">
        <Icon size={18} aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <span className="t-subtitle block text-ink">{title}</span>
        {sub ? <span className="t-footnote block text-ink-muted">{sub}</span> : null}
      </span>
      {children}
    </div>
  );
}

const KINDS: EventKind[] = ['group_run', 'meetup', 'class', 'race', 'other'];

/** Host an event or group run, or edit one (`/app/community/e/:eventId/edit`). */
export function EventFormPage() {
  const { eventId } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const toast = useToast();
  const { selectedLocation: loc } = useGeoLocation();
  const tomorrow = new Date(Date.now() + 86400000);
  const [kind, setKind] = useState<EventKind>((params.get('kind') as EventKind) || 'group_run');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [date, setDate] = useState(ymd(tomorrow));
  const [start, setStart] = useState('06:30');
  const [end, setEnd] = useState('');
  const [venue, setVenue] = useState('');
  const [city, setCity] = useState(loc?.city ?? '');
  const [capacity, setCapacity] = useState('');
  const [cover, setCover] = useState<string | null>(null);
  const [coverBusy, setCoverBusy] = useState(false);
  const [useArea, setUseArea] = useState(loc?.latitude != null);
  const [busy, setBusy] = useState(false);
  const existing = useQuery({ queryKey: communityKeys.event(eventId ?? ''), queryFn: () => communityApi.event(eventId!), enabled: !!eventId });
  useEffect(() => {
    const e = existing.data;
    if (!e) return;
    const s = new Date(e.starts_at);
    setKind(e.kind);
    setTitle(e.title);
    setDescription(e.description);
    setDate(ymd(s));
    setStart(hm(s));
    setEnd(e.ends_at ? hm(new Date(e.ends_at)) : '');
    setVenue(e.venue_name ?? '');
    setCity(e.city ?? '');
    setCapacity(e.capacity ? String(e.capacity) : '');
    setCover(e.cover_url);
    setUseArea(e.lat != null);
  }, [existing.data]);

  const pickCover = async (f: File | undefined) => {
    if (!f) return;
    setCoverBusy(true);
    try {
      setCover(await uploadBlob(f, f.type));
    } catch (err) {
      toast({ tone: 'error', title: 'Upload failed', message: err instanceof Error ? err.message : getApiErrorMessage(err) });
    } finally {
      setCoverBusy(false);
    }
  };

  const submit = async () => {
    if (title.trim().length < 3) return toast({ tone: 'warning', title: 'Give it a title' });
    const starts_at = toIso(date, start);
    if (new Date(starts_at).getTime() < Date.now() - 5 * 60000) return toast({ tone: 'warning', title: 'Pick a time in the future' });
    const ends_at = end ? toIso(date, end) : null;
    if (ends_at && ends_at <= starts_at) return toast({ tone: 'warning', title: 'The end must be after the start' });
    const body: NewEvent = {
      kind, title: title.trim(), description: description.trim(), starts_at, ends_at, venue_name: venue.trim() || undefined,
      city: city.trim() || undefined, capacity: capacity ? Number(capacity) : null, cover_url: cover,
      lat: useArea ? loc?.latitude ?? null : null, lng: useArea ? loc?.longitude ?? null : null,
    };
    setBusy(true);
    try {
      const saved = eventId ? await communityApi.updateEvent(eventId, body) : await communityApi.createEvent(body);
      qc.invalidateQueries({ queryKey: communityKeys.all });
      toast({ tone: 'success', title: eventId ? 'Event updated' : 'Event posted', message: eventId ? 'Everyone going was told about time or place changes.' : 'It’s in the feed. Share it with your crew.' });
      navigate(`/app/community/e/${saved.id}`, { replace: true });
    } catch (err) {
      toast({ tone: 'error', title: 'Couldn’t save', message: getApiErrorMessage(err) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto flex w-full max-w-[640px] flex-col gap-4 pb-24 md:pb-0">
      <AppBar caption={eventId ? 'Edit event' : kind === 'group_run' ? 'New group run' : 'New event'} onBack={() => navigate(-1)} />
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none]">
        {KINDS.map(k => (
          <Chip key={k} label={EVENT_KIND_LABEL[k]} selected={k === kind} onClick={() => setKind(k)} />
        ))}
      </div>
      <TextField label="Title" placeholder={kind === 'group_run' ? 'Sunday 5k at Marine Drive' : 'Yoga in the park'} value={title} onChange={e => setTitle(e.target.value)} maxLength={120} />
      <TextArea label="Details" optional placeholder="Pace, what to bring, where to meet…" value={description} onChange={e => setDescription(e.target.value)} rows={3} maxLength={2000} />
      <DateField label="Date" value={date} onChange={setDate} min={ymd(new Date())} />
      <div className="grid grid-cols-2 gap-3">
        <TimeField label="Starts" value={start} onChange={setStart} />
        <TimeField label="Ends" optional value={end} onChange={setEnd} />
      </div>
      <TextField label="Meeting point" optional placeholder="Gate 2, Marine Drive" value={venue} onChange={e => setVenue(e.target.value)} maxLength={160} />
      <TextField label="City" optional value={city} onChange={e => setCity(e.target.value)} maxLength={80} />
      {loc?.latitude != null ? (
        <div className="flex items-center gap-3">
          <MapPin size={18} className="text-accent" aria-hidden />
          <span className="min-w-0 flex-1">
            <span className="t-subtitle block text-ink">Show on Nearby</span>
            <span className="t-footnote block truncate text-ink-muted">Uses your area: {loc.address_line1 || loc.city || 'current location'}</span>
          </span>
          <Toggle checked={useArea} onChange={setUseArea} label="Show on Nearby" />
        </div>
      ) : null}
      <TextField label="Spots" optional placeholder="No limit" inputMode="numeric" value={capacity} onChange={e => setCapacity(e.target.value.replace(/\D/g, '').slice(0, 4))} helper="When it fills up, new people join a waitlist and move up automatically." />
      <div className="flex flex-col gap-2">
        <Text variant="label" tone="subtle">
          Cover photo (optional)
        </Text>
        {cover ? (
          <div className="relative">
            <img src={cover} alt="Cover" className="aspect-video w-full rounded-gm-lg object-cover" />
            <Button label="Remove" size="sm" variant="secondary" className="absolute right-2 top-2" onClick={() => setCover(null)} />
          </div>
        ) : (
          <label className="t-callout flex h-24 cursor-pointer items-center justify-center gap-2 rounded-gm-lg border-[1.5px] border-dashed border-border text-ink-muted hover:border-accent-border">
            {coverBusy ? 'Uploading…' : 'Choose a photo'}
            <input type="file" hidden accept="image/jpeg,image/png,image/webp" onChange={e => pickCover(e.target.files?.[0])} />
          </label>
        )}
      </div>
      <div className="fixed inset-x-0 bottom-[calc(64px+env(safe-area-inset-bottom))] z-20 border-t border-border bg-background px-4 py-3 md:static md:border-0 md:bg-transparent md:p-0">
        <Button label={eventId ? 'Save changes' : 'Post event'} loading={busy} onClick={submit} fullWidth />
      </div>
      <Link to="/app/community/events" className="sr-only">
        Back to events
      </Link>
    </div>
  );
}
