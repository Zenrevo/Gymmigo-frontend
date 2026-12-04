import { useState, type ReactNode } from 'react';
import { AtSign, Bell, EyeOff, Inbox, Lock, MessageSquare, Pencil, Plus, Shield, UserRound, Users, UserX, VolumeX, X, type LucideIcon } from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { communityApi, type AudienceRule, type CommentPolicy, type CommunitySettings, type PersonRow } from '../../api/community';
import { PeopleSheet } from '../../components/community/Pickers';
import { AppBar, Avatar, Button, Chip, EmptyState, ListGroup, ListItem, Skeleton, Text, TextArea, TextField, Toggle, useToast } from '../../components/kit';
import { communityKeys, useCommunitySettings } from '../../features/community/hooks';
import { categoryLabel, STAT_LABEL } from '../../features/community/logic';
import { getApiErrorMessage } from '../../utils/api';
import { SocialHandlesEditor } from '../../components/fitcard/SocialHandlesEditor';

const AUDIENCE: { value: AudienceRule; label: string }[] = [
  { value: 'everyone', label: 'Everyone' },
  { value: 'following', label: 'People you follow' },
  { value: 'no_one', label: 'No one' },
];
const POLICIES: { value: CommentPolicy; label: string }[] = [
  { value: 'everyone', label: 'Everyone' },
  { value: 'followers', label: 'Followers' },
  { value: 'off', label: 'Off' },
];

/** Save one or more settings; the cache updates from the server's answer (rolled back on failure). */
function useSaveSettings() {
  const qc = useQueryClient();
  const toast = useToast();
  return async (patch: Partial<CommunitySettings>, ok?: string) => {
    const prev = qc.getQueryData<CommunitySettings>(communityKeys.settings);
    // Handles are sent as changes only, so wait for the server's merged list instead of guessing it.
    if (prev && !patch.social_handles) qc.setQueryData(communityKeys.settings, { ...prev, ...patch });
    try {
      const data = await communityApi.updateSettings(patch);
      qc.setQueryData(communityKeys.settings, data);
      qc.invalidateQueries({ queryKey: ['community', 'profile'] });
      if (patch.social_handles) qc.invalidateQueries({ queryKey: ['fitcard'] }).then(() => qc.invalidateQueries({ queryKey: ['profile', 'me'] }));
      if (ok) toast({ tone: 'success', title: ok });
      return true;
    } catch (e) {
      if (prev) qc.setQueryData(communityKeys.settings, prev);
      toast({ tone: 'error', title: 'Couldn’t save', message: getApiErrorMessage(e) });
      return false;
    }
  };
}

function Page({ caption, back, children }: { caption: string; back: string; children: ReactNode }) {
  return (
    <div className="mx-auto flex w-full max-w-[640px] flex-col gap-5 pb-8">
      <AppBar caption={caption} backTo={back} />
      {children}
    </div>
  );
}

function SwitchRow({ icon, title, subtitle, value, onChange }: { icon: LucideIcon; title: string; subtitle?: string; value: boolean; onChange: (v: boolean) => void }) {
  return <ListItem icon={icon} title={title} subtitle={subtitle} right={<Toggle checked={value} onChange={onChange} label={title} />} />;
}

function ChoiceRow<T extends string>({ icon: Icon, title, value, options, onChange }: { icon: LucideIcon; title: string; value: T; options: { value: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <div className="flex flex-col gap-2 px-4 py-3">
      <span className="t-subtitle flex items-center gap-3 text-ink">
        <Icon size={20} className="text-ink-muted" aria-hidden />
        {title}
      </span>
      <div className="flex flex-wrap gap-2 pl-8" role="radiogroup" aria-label={title}>
        {options.map(o => (
          <Chip key={o.value} label={o.label} selected={value === o.value} onClick={() => onChange(o.value)} />
        ))}
      </div>
    </div>
  );
}

/** Community › Privacy: private account, requests, lists, Hidden Words, tags, mentions, comments, likes. */
export function CommunityPrivacyPage() {
  const q = useCommunitySettings();
  const save = useSaveSettings();
  const s = q.data;
  return (
    <Page caption="Community privacy" back="/app/community/u/me">
      {!s ? (
        <>
          <Skeleton className="h-16" rounded="xl" />
          <Skeleton className="h-16" rounded="xl" />
        </>
      ) : (
        <>
          <ListGroup label="Profile">
            <ListItem icon={Pencil} title="Edit Community profile" subtitle="Bio, links, category, training stats" to="/app/community/edit-profile" chevron />
            <ListItem icon={Inbox} title="Tags and co-author invites" subtitle="Approve tags, answer training-partner invites" to="/app/community/tags" chevron />
          </ListGroup>
          <ListGroup label="Account">
            <SwitchRow
              icon={Lock}
              title="Private account"
              subtitle={s.is_private ? 'Only followers you approve see your posts, stories and lists.' : 'Anyone on Gymmigo can see your posts and follow you.'}
              value={s.is_private}
              onChange={v => save({ is_private: v }, v ? 'Your account is private' : 'Your account is public. Pending requests were approved.')}
            />
            <ListItem icon={Bell} title="Follow requests" value={s.pending_requests ? String(s.pending_requests) : undefined} to="/app/community/requests" chevron />
          </ListGroup>
          <ListGroup label="People">
            <ListItem icon={Users} title="Training circle" subtitle="Close friends for posts and stories" to="/app/community/people/circle" chevron />
            <ListItem icon={VolumeX} title="Muted accounts" to="/app/community/people/mutes" chevron />
            <ListItem icon={Shield} title="Restricted accounts" subtitle="Their comments are seen only by them" to="/app/community/people/restricts" chevron />
            <ListItem icon={UserX} title="Blocked accounts" to="/app/community/blocked" chevron />
          </ListGroup>
          <ListGroup label="Interactions">
            <ListItem icon={EyeOff} title="Hidden Words" subtitle={s.filter_body_shaming ? 'Body-shaming filter on' : 'Body-shaming filter off'} to="/app/community/hidden-words" chevron />
            <ChoiceRow icon={UserRound} title="Who can tag you" value={s.tags_from} options={AUDIENCE} onChange={v => save({ tags_from: v })} />
            <SwitchRow icon={UserRound} title="Approve tags first" subtitle="Tagged posts show on your profile only after you approve" value={s.approve_tags} onChange={v => save({ approve_tags: v })} />
            <ChoiceRow icon={AtSign} title="Who can @mention you" value={s.mentions_from} options={AUDIENCE} onChange={v => save({ mentions_from: v })} />
            <ChoiceRow icon={MessageSquare} title="Who can comment on new posts" value={s.default_comment_policy} options={POLICIES} onChange={v => save({ default_comment_policy: v })} />
            <SwitchRow
              icon={EyeOff}
              title="Hide like counts"
              subtitle="Don’t show how many likes other people’s posts get. Focus on your own training."
              value={s.hide_like_counts}
              onChange={v => save({ hide_like_counts: v })}
            />
          </ListGroup>
        </>
      )}
    </Page>
  );
}

/** Bio, links (up to 5), fitness category, pronouns, and up to 4 training stats to show. */
export function CommunityEditProfilePage() {
  const navigate = useNavigate();
  const q = useCommunitySettings();
  const save = useSaveSettings();
  const [form, setForm] = useState<{ bio: string; links: { title: string; url: string }[]; category: string | null; pronouns: string; stats: string[] } | null>(null);
  const [busy, setBusy] = useState(false);
  // Start from the saved settings once they arrive.
  if (q.data && !form) {
    setForm({ bio: q.data.bio ?? '', links: q.data.links, category: q.data.category, pronouns: q.data.pronouns ?? '', stats: q.data.stats_showcase });
  }
  const opts = q.data?.options;
  const set = (patch: Partial<NonNullable<typeof form>>) => setForm(f => (f ? { ...f, ...patch } : f));
  const submit = async () => {
    if (!form) return;
    setBusy(true);
    const ok = await save(
      {
        bio: form.bio.trim(),
        links: form.links.filter(l => l.url.trim()).map(l => ({ title: l.title.trim(), url: l.url.trim() })),
        category: form.category,
        pronouns: form.pronouns.trim() || null,
        stats_showcase: form.stats,
      },
      'Profile updated',
    );
    setBusy(false);
    if (ok) navigate('/app/community/u/me');
  };
  if (!form) {
    return (
      <Page caption="Edit profile" back="/app/community/u/me">
        <Skeleton className="h-28" rounded="xl" />
      </Page>
    );
  }
  return (
    <Page caption="Edit profile" back="/app/community/u/me">
      <TextArea label="Bio" placeholder="Training for my first marathon. Deadlift 140 kg." value={form.bio} onChange={e => set({ bio: e.target.value })} maxLength={150} rows={3} helper={`${form.bio.length}/150`} />
      <section className="flex flex-col gap-2">
        <Text variant="label" tone="subtle">
          Category
        </Text>
        <div className="flex flex-wrap gap-2">
          {(opts?.categories ?? []).map(c => (
            <Chip key={c} label={categoryLabel(c) ?? c} selected={form.category === c} onClick={() => set({ category: form.category === c ? null : c })} />
          ))}
        </div>
      </section>
      <TextField label="Pronouns" optional placeholder="she/her, he/him, they/them" value={form.pronouns} onChange={e => set({ pronouns: e.target.value })} maxLength={24} autoCapitalize="none" />
      <section className="flex flex-col gap-2">
        <Text variant="label" tone="subtle">
          Links ({form.links.length}/5)
        </Text>
        {form.links.map((l, i) => (
          <div key={i} className="flex items-end gap-2">
            <div className="w-2/5 min-w-0">
              <TextField label="Title" placeholder="e.g. Strava" value={l.title} onChange={e => set({ links: form.links.map((x, j) => (j === i ? { ...x, title: e.target.value } : x)) })} maxLength={40} />
            </div>
            <div className="min-w-0 flex-1">
              <TextField label="Link" placeholder="https://" inputMode="url" autoCapitalize="none" value={l.url} onChange={e => set({ links: form.links.map((x, j) => (j === i ? { ...x, url: e.target.value } : x)) })} />
            </div>
            <button type="button" onClick={() => set({ links: form.links.filter((_, j) => j !== i) })} aria-label="Remove link" className="mb-2 flex h-9 w-9 items-center justify-center rounded-full text-ink-subtle hover:bg-surface-sunken">
              <X size={18} />
            </button>
          </div>
        ))}
        {form.links.length < 5 ? <Button label="Add link" icon={Plus} size="sm" variant="secondary" onClick={() => set({ links: [...form.links, { title: '', url: '' }] })} /> : null}
      </section>
      <section className="flex flex-col gap-2">
        <Text variant="label" tone="subtle">
          Training stats on your profile ({form.stats.length}/4)
        </Text>
        <Text variant="caption" tone="subtle">
          Worked out from your real check-ins, logs and runs.
        </Text>
        <div className="flex flex-wrap gap-2">
          {(opts?.stats ?? Object.keys(STAT_LABEL)).map(k => {
            const on = form.stats.includes(k);
            return <Chip key={k} label={STAT_LABEL[k] ?? k} selected={on} onClick={() => set({ stats: on ? form.stats.filter(x => x !== k) : form.stats.length < 4 ? [...form.stats, k] : form.stats })} />;
          })}
        </div>
      </section>
      <Button label="Save" onClick={submit} loading={busy} fullWidth />
      <section className="flex flex-col gap-2 border-t border-border pt-5">
        <Text variant="label" tone="subtle">
          Accounts on other apps
        </Text>
        <Text variant="caption" tone="subtle">
          Shown on your profile and your Universal Fitness Card.
        </Text>
        <SocialHandlesEditor saved={q.data?.social_handles ?? EMPTY_HANDLES} busy={busy} onSave={patch => save({ social_handles: patch }, 'Accounts saved')} />
      </section>
    </Page>
  );
}

const EMPTY_HANDLES = {};

function PersonLine({ u, right }: { u: PersonRow; right: ReactNode }) {
  return (
    <div className="flex items-center gap-3 px-4 py-3">
      <Link to={`/app/community/u/${u.user_id}`} className="flex min-w-0 flex-1 items-center gap-3">
        <Avatar name={u.name} src={u.avatar_url} size={44} />
        <span className="min-w-0">
          <span className="t-subtitle block truncate text-ink">{u.name}</span>
          <span className="t-caption block truncate text-ink-subtle">{[u.username ? `@${u.username}` : null, u.city].filter(Boolean).join(' · ') || ' '}</span>
        </span>
      </Link>
      {right}
    </div>
  );
}

/** Private account: people asking to follow, with Confirm / Delete. */
export function FollowRequestsPage() {
  const qc = useQueryClient();
  const toast = useToast();
  const q = useQuery({ queryKey: communityKeys.requests, queryFn: async () => (await communityApi.followRequests()).items });
  const answer = async (u: PersonRow, approve: boolean) => {
    qc.setQueryData<PersonRow[]>(communityKeys.requests, cur => cur?.filter(x => x.user_id !== u.user_id));
    try {
      await communityApi.answerRequest(u.user_id, approve);
      qc.invalidateQueries({ queryKey: communityKeys.all });
      qc.invalidateQueries({ queryKey: ['social'] });
    } catch (e) {
      q.refetch();
      toast({ tone: 'error', title: 'Couldn’t update', message: getApiErrorMessage(e) });
    }
  };
  return (
    <Page caption="Follow requests" back="/app/community/privacy">
      {q.isLoading ? <Skeleton className="h-16" rounded="xl" /> : null}
      {q.data?.length ? (
        <ListGroup>
          {q.data.map(u => (
            <PersonLine
              key={u.user_id}
              u={u}
              right={
                <div className="flex gap-1.5">
                  <Button label="Confirm" size="sm" onClick={() => answer(u, true)} />
                  <Button label="Delete" size="sm" variant="secondary" onClick={() => answer(u, false)} />
                </div>
              }
            />
          ))}
        </ListGroup>
      ) : q.data ? (
        <EmptyState icon={Bell} title="No requests" message="When your account is private, people asking to follow you show here." />
      ) : null}
    </Page>
  );
}

const LISTS = {
  circle: {
    caption: 'Training circle',
    empty: 'Add your gym buddies and coach. Share posts and stories with just them.',
    fetch: () => communityApi.circle(),
    remove: (id: string) => communityApi.setCircle(id, false),
    removeLabel: 'Remove',
    icon: Users,
  },
  mutes: {
    caption: 'Muted',
    empty: 'People you mute stay followed, but their posts or stories don’t show in your feed.',
    fetch: () => communityApi.mutes(),
    remove: (id: string) => communityApi.unmute(id),
    removeLabel: 'Unmute',
    icon: VolumeX,
  },
  restricts: {
    caption: 'Restricted',
    empty: 'When you restrict someone, their new comments on your posts are seen only by them.',
    fetch: () => communityApi.restricts(),
    remove: (id: string) => communityApi.setRestrict(id, false),
    removeLabel: 'Unrestrict',
    icon: Shield,
  },
} as const;

/** Training circle, muted or restricted accounts (/app/community/people/:list); the circle can add people here. */
export function PeopleListPage() {
  const { list: raw = 'circle' } = useParams();
  const list = (raw in LISTS ? raw : 'circle') as keyof typeof LISTS;
  const cfg = LISTS[list];
  const qc = useQueryClient();
  const toast = useToast();
  const [adding, setAdding] = useState(false);
  const q = useQuery({ queryKey: communityKeys.people(list), queryFn: async () => (await cfg.fetch()).items });
  const remove = async (u: PersonRow) => {
    qc.setQueryData<PersonRow[]>(communityKeys.people(list), cur => cur?.filter(x => x.user_id !== u.user_id));
    try {
      await cfg.remove(u.user_id);
      qc.invalidateQueries({ queryKey: communityKeys.all });
    } catch (e) {
      q.refetch();
      toast({ tone: 'error', title: 'Couldn’t update', message: getApiErrorMessage(e) });
    }
  };
  const add = async (userId: string) => {
    try {
      await communityApi.setCircle(userId, true);
      q.refetch();
      qc.invalidateQueries({ queryKey: communityKeys.tray });
    } catch (e) {
      toast({ tone: 'error', title: 'Couldn’t add', message: getApiErrorMessage(e) });
    }
  };
  const ids = (q.data ?? []).map(u => u.user_id);
  return (
    <Page caption={cfg.caption} back="/app/community/privacy">
      {list === 'circle' ? <Button label="Add people" icon={Plus} variant="secondary" onClick={() => setAdding(true)} /> : null}
      {list === 'circle' && q.data?.length ? (
        <Text variant="caption" tone="subtle">
          {q.data.length} {q.data.length === 1 ? 'person' : 'people'}. They aren’t told when you add or remove them.
        </Text>
      ) : null}
      {q.isLoading ? <Skeleton className="h-16" rounded="xl" /> : null}
      {q.data?.length ? (
        <ListGroup>
          {q.data.map(u => (
            <PersonLine key={u.user_id} u={u} right={<Button label={cfg.removeLabel} size="sm" variant="secondary" onClick={() => remove(u)} />} />
          ))}
        </ListGroup>
      ) : q.data ? (
        <EmptyState icon={cfg.icon} title="No one here" message={cfg.empty} />
      ) : null}
      <PeopleSheet open={adding} title="Add to Training circle" selected={ids} onClose={() => setAdding(false)} onPick={u => (ids.includes(u.user_id) ? undefined : add(u.user_id))} />
    </Page>
  );
}

/** Hidden Words: the default body-shaming filter plus your own words. Matching comments are hidden from everyone but their writer. */
export function HiddenWordsPage() {
  const q = useCommunitySettings();
  const save = useSaveSettings();
  const [word, setWord] = useState('');
  const s = q.data;
  const words = s?.hidden_words ?? [];
  const add = () => {
    const w = word.trim().toLowerCase();
    setWord('');
    if (!w || words.includes(w)) return;
    save({ hidden_words: [...words, w] });
  };
  return (
    <Page caption="Hidden Words" back="/app/community/privacy">
      <ListGroup>
        <SwitchRow
          icon={Shield}
          title="Hide body-shaming comments"
          subtitle="Comments that shame bodies or weight are hidden from everyone except the person who wrote them. Fitness talk like “fat loss” stays."
          value={!!s?.filter_body_shaming}
          onChange={v => save({ filter_body_shaming: v })}
        />
      </ListGroup>
      <section className="flex flex-col gap-2">
        <form
          className="flex items-end gap-2"
          onSubmit={e => {
            e.preventDefault();
            add();
          }}>
          <div className="min-w-0 flex-1">
            <TextField label="Your words and phrases" placeholder="Add a word or phrase" value={word} onChange={e => setWord(e.target.value)} maxLength={40} autoCapitalize="none" />
          </div>
          <Button label="Add" type="submit" disabled={!word.trim()} />
        </form>
        <div className="flex flex-wrap gap-2">
          {words.map(w => (
            <Chip key={w} label={`${w}  ×`} onClick={() => save({ hidden_words: words.filter(x => x !== w) })} />
          ))}
        </div>
        {!words.length ? (
          <Text variant="caption" tone="subtle">
            Nothing added. Comments with these words are hidden; you can still read them under “View hidden comments”.
          </Text>
        ) : null}
      </section>
    </Page>
  );
}
