import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, CheckCircle2, ExternalLink, MessageSquare, Pin, PinOff, RefreshCw, Send, Trash2 } from 'lucide-react';
import { Badge, Button, Card, Checkbox, Chip, DateField, Sheet, Text, TextArea, TextField, confirmDialog, useToast } from '../../../components/kit';
import { adminError } from '../../api';
import { inr, when } from '../../format';
import { Field, Select } from '../../ui';
import { useAdmin } from '../../useAdmin';
import { crm, type CrmEvent, type Customer360 as C360, type Task } from '../../crm/api';
import { ErrorLine, HealthBadge, KpiCard, Panel, StageBadge, TagPill } from '../../crm/parts';
import { useCrmAdmins, useCrmTags } from '../../crm/hooks';
import { CATEGORY_LABEL, CATEGORY_TONE, ROLE_LABEL, STAGE_LABEL, dayKey, propChips, relative } from '../../crm/logic';

export default function Customer360() {
  const { id = '' } = useParams();
  const { can } = useAdmin();
  const qc = useQueryClient();
  const toast = useToast();
  const key = ['admin', 'crm', 'contact', id];
  const q = useQuery({ queryKey: key, queryFn: () => crm.contact(id), enabled: !!id });
  const [messageOpen, setMessageOpen] = useState(false);
  const invalidate = () => qc.invalidateQueries({ queryKey: ['admin', 'crm'] });

  const refresh = useMutation({
    mutationFn: () => crm.refresh(id),
    onSuccess: () => {
      toast({ tone: 'success', title: 'Profile refreshed' });
      void invalidate();
    },
    onError: e => toast({ tone: 'danger', title: 'Could not refresh', message: adminError(e).message }),
  });

  if (q.isLoading) return <Text tone="subtle">Loading customer…</Text>;
  if (q.isError || !q.data) {
    return (
      <div>
        <BackLink />
        <Text tone="danger">{q.error ? adminError(q.error).message : 'Not found.'}</Text>
      </div>
    );
  }
  const d = q.data;
  const c = d.contact;
  const manage = can('crm.manage');

  return (
    <div>
      <BackLink />
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <Text variant="h1" as="h1" className="truncate">{c.name || c.username || 'Unnamed'}</Text>
            <StageBadge stage={c.lifecycle_stage} overridden={c.stage_overridden} />
            <HealthBadge score={c.health_score} />
            {c.is_banned ? <Badge label="Banned" tone="danger" /> : null}
          </div>
          <Text tone="muted" className="mt-1">
            {[c.username ? `@${c.username}` : null, c.roles.map(r => (r === 'user' ? 'Member' : ROLE_LABEL[r] ?? r)).join(', '), c.city, c.phone, c.email].filter(Boolean).join(' · ')}
          </Text>
          <Text variant="caption" tone="subtle" className="mt-1">
            Signed up {when(c.signup_at, false)} · last active {relative(c.last_active_at)} · profile computed {relative(c.refreshed_at)}
          </Text>
        </div>
        <div className="flex flex-wrap gap-2">
          {can('crm.message') && !c.is_banned ? <Button size="sm" icon={MessageSquare} label="Message" onClick={() => setMessageOpen(true)} /> : null}
          <Button size="sm" variant="outline" icon={RefreshCw} label="Refresh" loading={refresh.isPending} onClick={() => refresh.mutate()} />
          {can('data.explore') ? <Button size="sm" variant="outline" icon={ExternalLink} label="User 360" to={`/admin/users/${c.user_id}`} /> : null}
        </div>
      </div>

      <div className="mb-5 grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-6">
        <KpiCard label="Lifetime value" value={inr(c.ltv)} hint={`${c.payments_count} payments`} />
        <KpiCard label="Spend · 30d" value={inr(c.spend_30d)} hint={c.refunds_total ? `${inr(c.refunds_total)} refunded` : 'no refunds'} />
        <KpiCard label="Active days · 30d" value={c.active_days_30d} hint={`${c.events_30d} events`} />
        <KpiCard label="Training · 30d" value={c.training_30d} hint="workouts, check-ins, runs" />
        <KpiCard label="Community · 30d" value={c.social_30d} hint={`${c.followers} followers`} />
        <KpiCard label="Membership" value={c.active_memberships ? 'Active' : 'None'} hint={c.membership_ends_on ? `ends ${when(c.membership_ends_on, false)}` : c.home_gym ?? '—'} />
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,380px)]">
        <div className="flex min-w-0 flex-col gap-4">
          <Timeline id={id} counts={d.event_counts} />
          {d.money ? <MoneyPanel money={d.money} /> : null}
        </div>
        <div className="flex min-w-0 flex-col gap-4">
          <AccountPanel d={d} manage={manage} onChanged={() => void invalidate()} />
          <TagsPanel d={d} manage={manage} onChanged={() => void invalidate()} />
          <TasksPanel userId={id} tasks={d.tasks} manage={manage} onChanged={() => void invalidate()} />
          <NotesPanel d={d} manage={manage} onChanged={() => void invalidate()} />
        </div>
      </div>

      <MessageSheet open={messageOpen} onClose={() => setMessageOpen(false)} id={id} name={c.name ?? 'this person'} />
    </div>
  );
}

function BackLink() {
  return (
    <Link to="/admin/crm" className="mb-3 inline-flex items-center gap-1 text-sm text-ink-muted hover:text-ink">
      <ArrowLeft size={16} /> Customers
    </Link>
  );
}

function AccountPanel({ d, manage, onChanged }: { d: C360; manage: boolean; onChanged: () => void }) {
  const c = d.contact;
  const { data: admins } = useCrmAdmins();
  const m = useMutation({ mutationFn: (body: Record<string, unknown>) => crm.patchContact(c.user_id, body), onSuccess: onChanged });
  return (
    <Panel title="Account">
      <Field label="Owner">
        {manage ? (
          <Select
            label="Owner"
            value={c.owner_admin_id ?? ''}
            onChange={v => m.mutate(v ? { owner_admin_id: v } : { clear_owner: true })}
            options={[{ value: '', label: 'Unassigned' }, ...(admins?.items ?? []).map(a => ({ value: a.id, label: a.me ? `${a.name} (me)` : a.name }))]}
          />
        ) : c.owner ?? '—'}
      </Field>
      <Field label="Stage">
        {manage ? (
          <Select
            label="Stage"
            value={d.stage_info.override ?? ''}
            onChange={v => m.mutate(v ? { stage_override: v } : { clear_stage: true })}
            options={[{ value: '', label: `Automatic (${STAGE_LABEL[d.stage_info.computed]})` }, ...d.stage_info.stages.map(s => ({ value: s.key, label: s.label }))]}
          />
        ) : STAGE_LABEL[c.lifecycle_stage]}
      </Field>
      <Field label="Home gym">{c.home_gym_id && c.home_gym ? <Link className="text-accent-text hover:underline" to={`/admin/gyms/${c.home_gym_id}`}>{c.home_gym}</Link> : '—'}</Field>
      <Field label="First paid">{when(c.first_paid_at, false)}</Field>
      <Field label="Last paid">{when(c.last_paid_at, false)}</Field>
      <Field label="Campaigns received">{d.campaigns_received}</Field>
      <ErrorLine error={m.error ? new Error(adminError(m.error).message) : null} />
    </Panel>
  );
}

function TagsPanel({ d, manage, onChanged }: { d: C360; manage: boolean; onChanged: () => void }) {
  const [name, setName] = useState('');
  const { data: all } = useCrmTags();
  const add = useMutation({ mutationFn: (n: string) => crm.tagContact(d.contact.user_id, [n]), onSuccess: () => { setName(''); onChanged(); } });
  const remove = useMutation({ mutationFn: (tagId: string) => crm.untagContact(d.contact.user_id, tagId), onSuccess: onChanged });
  const suggestions = (all?.items ?? []).filter(t => !d.tags.some(x => x.id === t.id)).slice(0, 8);
  return (
    <Panel title="Tags">
      <div className="flex flex-wrap gap-1.5">
        {d.tags.map(t => <TagPill key={t.id} name={t.name} color={t.color} onRemove={manage ? () => remove.mutate(t.id) : undefined} />)}
        {!d.tags.length ? <Text variant="footnote" tone="subtle">No tags.</Text> : null}
      </div>
      {manage ? (
        <form
          className="mt-3 flex gap-2"
          onSubmit={e => {
            e.preventDefault();
            if (name.trim()) add.mutate(name.trim().toLowerCase());
          }}
        >
          <input
            aria-label="New tag"
            value={name}
            onChange={e => setName(e.target.value)}
            placeholder="Add a tag"
            maxLength={40}
            className="h-9 min-w-0 flex-1 rounded-gm-md border border-border bg-surface px-3 text-sm outline-none focus:border-accent"
          />
          <Button type="submit" size="sm" label="Add" loading={add.isPending} disabled={!name.trim()} />
        </form>
      ) : null}
      {manage && suggestions.length ? (
        <div className="mt-2 flex flex-wrap gap-1">
          {suggestions.map(t => (
            <button key={t.id} type="button" onClick={() => add.mutate(t.name)} className="rounded-full border border-dashed border-border px-2 py-0.5 text-xs text-ink-muted hover:border-accent">
              + {t.name}
            </button>
          ))}
        </div>
      ) : null}
      <ErrorLine error={add.error ? new Error(adminError(add.error).message) : null} />
    </Panel>
  );
}

export function TaskRow({ t, manage, onChanged, showPerson }: { t: Task; manage: boolean; onChanged: () => void; showPerson?: boolean }) {
  const m = useMutation({ mutationFn: (body: Record<string, unknown>) => crm.patchTask(t.id, body), onSuccess: onChanged });
  const done = t.status !== 'open';
  return (
    <div className="flex items-start gap-3 border-b border-border py-2 last:border-0" data-testid="task-row">
      {manage ? (
        <Checkbox checked={done} disabled={m.isPending} onChange={v => m.mutate({ status: v ? 'done' : 'open' })} label={<span className="sr-only">Done: {t.title}</span>} />
      ) : <CheckCircle2 size={18} className={done ? 'text-success' : 'text-ink-subtle'} />}
      <div className="min-w-0 flex-1">
        <Text variant="bodyStrong" className={done ? 'text-ink-subtle line-through' : ''}>{t.title}</Text>
        <Text variant="caption" tone={t.overdue ? 'danger' : 'subtle'}>
          {[
            showPerson && t.person ? t.person : null,
            t.due_at ? `due ${when(t.due_at)}` : 'no due date',
            t.priority !== 'normal' ? `${t.priority} priority` : null,
            t.assignee ? `→ ${t.assignee}` : 'unassigned',
            t.status === 'cancelled' ? 'cancelled' : null,
          ].filter(Boolean).join(' · ')}
        </Text>
        {t.notes ? <Text variant="footnote" tone="muted" className="mt-0.5 whitespace-pre-wrap">{t.notes}</Text> : null}
      </div>
    </div>
  );
}

function TasksPanel({ userId, tasks, manage, onChanged }: { userId: string; tasks: Task[]; manage: boolean; onChanged: () => void }) {
  const [open, setOpen] = useState(false);
  const openTasks = tasks.filter(t => t.status === 'open');
  const closed = tasks.filter(t => t.status !== 'open').slice(0, 5);
  return (
    <Panel title={`Tasks${openTasks.length ? ` · ${openTasks.length}` : ''}`} actions={manage ? <Button size="sm" variant="outline" label="New task" onClick={() => setOpen(true)} /> : null}>
      {openTasks.map(t => <TaskRow key={t.id} t={t} manage={manage} onChanged={onChanged} />)}
      {!openTasks.length ? <Text variant="footnote" tone="subtle">No open tasks.</Text> : null}
      {closed.length ? (
        <details className="mt-2">
          <summary className="cursor-pointer text-xs text-ink-subtle">Recently closed ({closed.length})</summary>
          {closed.map(t => <TaskRow key={t.id} t={t} manage={manage} onChanged={onChanged} />)}
        </details>
      ) : null}
      <TaskSheet open={open} onClose={() => setOpen(false)} userId={userId} onDone={() => { setOpen(false); onChanged(); }} />
    </Panel>
  );
}

export function TaskSheet({ open, onClose, userId, onDone }: { open: boolean; onClose: () => void; userId?: string; onDone: () => void }) {
  const { data: admins } = useCrmAdmins();
  const [title, setTitle] = useState('');
  const [notes, setNotes] = useState('');
  const [due, setDue] = useState('');
  const [priority, setPriority] = useState<'low' | 'normal' | 'high'>('normal');
  const [assignee, setAssignee] = useState('');
  const m = useMutation({
    mutationFn: () =>
      crm.createTask({
        title: title.trim(),
        notes: notes.trim() || undefined,
        user_id: userId,
        due_at: due ? new Date(`${due}T10:00:00+05:30`).toISOString() : undefined,
        priority,
        assignee_admin_id: assignee || undefined,
      }),
    onSuccess: () => {
      setTitle('');
      setNotes('');
      setDue('');
      onDone();
    },
  });
  return (
    <Sheet open={open} onClose={onClose} title="New task" footer={<Button fullWidth label="Create task" loading={m.isPending} disabled={!title.trim()} onClick={() => m.mutate()} />}>
      <div className="flex flex-col gap-4">
        <TextField label="What needs doing" value={title} onChange={e => setTitle(e.target.value)} maxLength={200} placeholder="Call about renewal" />
        <TextArea label="Notes" optional value={notes} onChange={e => setNotes(e.target.value)} rows={3} maxLength={5000} />
        <DateField label="Due" optional value={due} onChange={setDue} />
        <div className="flex flex-wrap gap-2">
          {(['low', 'normal', 'high'] as const).map(p => <Chip key={p} label={p} selected={priority === p} onClick={() => setPriority(p)} />)}
        </div>
        <Select label="Assignee" value={assignee} onChange={setAssignee} options={[{ value: '', label: 'Me' }, ...(admins?.items ?? []).filter(a => !a.me).map(a => ({ value: a.id, label: a.name }))]} />
        {m.isError ? <Text variant="footnote" tone="danger">{adminError(m.error).message}</Text> : null}
      </div>
    </Sheet>
  );
}

function NotesPanel({ d, manage, onChanged }: { d: C360; manage: boolean; onChanged: () => void }) {
  const { admin, can } = useAdmin();
  const [body, setBody] = useState('');
  const add = useMutation({ mutationFn: () => crm.addNote(d.contact.user_id, { body: body.trim() }), onSuccess: () => { setBody(''); onChanged(); } });
  const pin = useMutation({ mutationFn: (n: { id: string; pinned: boolean }) => crm.patchNote(n.id, { pinned: n.pinned }), onSuccess: onChanged });
  const del = useMutation({ mutationFn: (nid: string) => crm.deleteNote(nid), onSuccess: onChanged });
  return (
    <Panel title="Notes">
      {manage ? (
        <div className="mb-3">
          <TextArea label="Add a note" value={body} onChange={e => setBody(e.target.value)} rows={3} maxLength={5000} placeholder="Called — wants a PT trial next week" />
          <div className="mt-2 flex justify-end">
            <Button size="sm" label="Save note" loading={add.isPending} disabled={!body.trim()} onClick={() => add.mutate()} />
          </div>
        </div>
      ) : null}
      {d.notes.map(n => {
        const mine = n.admin_id === admin?.id || can('admins.manage');
        return (
          <div key={n.id} className="border-b border-border py-2 last:border-0" data-testid="note">
            <div className="flex items-start justify-between gap-2">
              <Text variant="caption" tone="subtle">
                {n.pinned ? '📌 ' : ''}{n.author ?? 'Admin'} · {when(n.created_at)}{n.updated_at !== n.created_at ? ' · edited' : ''}
              </Text>
              {manage && mine ? (
                <span className="flex shrink-0 gap-1">
                  <button type="button" aria-label={n.pinned ? 'Unpin note' : 'Pin note'} className="rounded p-1 text-ink-subtle hover:text-ink" onClick={() => pin.mutate({ id: n.id, pinned: !n.pinned })}>
                    {n.pinned ? <PinOff size={14} /> : <Pin size={14} />}
                  </button>
                  <button
                    type="button"
                    aria-label="Delete note"
                    className="rounded p-1 text-ink-subtle hover:text-danger"
                    onClick={async () => {
                      if (await confirmDialog({ title: 'Delete this note?', confirmLabel: 'Delete', tone: 'danger' })) del.mutate(n.id);
                    }}
                  >
                    <Trash2 size={14} />
                  </button>
                </span>
              ) : null}
            </div>
            <Text variant="body" className="mt-0.5 whitespace-pre-wrap break-words">{n.body}</Text>
          </div>
        );
      })}
      {!d.notes.length ? <Text variant="footnote" tone="subtle">No notes yet.</Text> : null}
    </Panel>
  );
}

function Timeline({ id, counts }: { id: string; counts: Record<string, number> }) {
  const [category, setCategory] = useState('');
  const q = useInfiniteQuery({
    queryKey: ['admin', 'crm', 'timeline', id, category],
    queryFn: ({ pageParam }) => crm.timeline(id, { category: category || undefined, before: pageParam ?? undefined, limit: 50 }),
    initialPageParam: null as number | null,
    getNextPageParam: last => last.next,
  });
  const items = useMemo(() => q.data?.pages.flatMap(p => p.items) ?? [], [q.data]);
  const groups = useMemo(() => {
    const out: { day: string; items: CrmEvent[] }[] = [];
    for (const e of items) {
      const day = dayKey(e.at);
      if (out[out.length - 1]?.day !== day) out.push({ day, items: [] });
      out[out.length - 1].items.push(e);
    }
    return out;
  }, [items]);
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  return (
    <Panel title="Activity timeline">
      <div className="-mx-1 mb-3 overflow-x-auto px-1">
        <div className="flex w-max gap-1.5">
          <Chip label={`All · ${total}`} selected={!category} onClick={() => setCategory('')} />
          {Object.entries(counts).sort((a, b) => b[1] - a[1]).map(([k, n]) => (
            <Chip key={k} label={`${CATEGORY_LABEL[k] ?? k} · ${n}`} selected={category === k} onClick={() => setCategory(k)} />
          ))}
        </div>
      </div>
      {q.isLoading ? <Text tone="subtle">Loading…</Text> : null}
      {q.isError ? <Text tone="danger">{adminError(q.error).message}</Text> : null}
      {!q.isLoading && !items.length ? <Text variant="footnote" tone="subtle">No activity recorded yet.</Text> : null}
      <ol className="flex flex-col gap-4">
        {groups.map(g => (
          <li key={g.day}>
            <Text variant="labelSm" tone="subtle" className="mb-1">{g.day}</Text>
            <ol className="border-l-2 border-border pl-4">
              {g.items.map(e => (
                <li key={e.id} className="relative py-1.5" data-testid="timeline-item">
                  <span className="absolute -left-[21px] top-3 h-2 w-2 rounded-full bg-border-strong" aria-hidden />
                  <div className="flex flex-wrap items-baseline gap-2">
                    <Text variant="caption" tone="subtle" className="tabular-nums">
                      {new Date(e.at).toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit' })}
                    </Text>
                    <Badge label={CATEGORY_LABEL[e.category] ?? e.category} tone={CATEGORY_TONE[e.category] ?? 'neutral'} />
                    <Text variant="body" className="min-w-0 break-words">{e.title}</Text>
                    {e.amount ? <Text variant="bodyStrong" className="tabular-nums">{inr(e.amount)}</Text> : null}
                    {e.status ? <Text variant="caption" tone="subtle">{e.status.replace(/_/g, ' ')}</Text> : null}
                  </div>
                  {propChips(e.props).length ? (
                    <div className="mt-0.5 flex flex-wrap gap-1">
                      {propChips(e.props).map(p => <span key={p} className="rounded bg-surface-sunken px-1.5 py-0.5 text-[11px] text-ink-muted">{p}</span>)}
                    </div>
                  ) : null}
                </li>
              ))}
            </ol>
          </li>
        ))}
      </ol>
      {q.hasNextPage ? (
        <div className="mt-3">
          <Button size="sm" variant="outline" label="Load older" loading={q.isFetchingNextPage} onClick={() => void q.fetchNextPage()} />
        </div>
      ) : null}
    </Panel>
  );
}

function MoneyPanel({ money }: { money: NonNullable<C360['money']> }) {
  return (
    <Panel
      title="Money"
      actions={<Link to="/admin/crm/transactions" className="text-sm text-accent-text hover:underline">All transactions</Link>}
    >
      <div className="mb-3 grid grid-cols-3 gap-2">
        <Card variant="sunken" padding="sm"><Text variant="caption" tone="subtle">Collected</Text><Text variant="bodyStrong">{inr(money.totals.collected)}</Text></Card>
        <Card variant="sunken" padding="sm"><Text variant="caption" tone="subtle">Paid out</Text><Text variant="bodyStrong">{inr(money.totals.paid_out)}</Text></Card>
        <Card variant="sunken" padding="sm"><Text variant="caption" tone="subtle">Net</Text><Text variant="bodyStrong">{inr(money.totals.net)}</Text></Card>
      </div>
      {money.items.map(t => (
        <div key={`${t.kind}:${t.id}`} className="flex items-start justify-between gap-3 border-b border-border py-2 last:border-0">
          <div className="min-w-0">
            <Text variant="bodyStrong">{t.kind_label}{t.gym ? ` · ${t.gym}` : ''}</Text>
            <Text variant="caption" tone="subtle">{[when(t.at), t.method, t.reference].filter(Boolean).join(' · ')}</Text>
            {t.flag_labels.length ? <div className="mt-1 flex flex-wrap gap-1">{t.flag_labels.map(f => <Badge key={f} label={f} tone="danger" />)}</div> : null}
          </div>
          <div className="shrink-0 text-right">
            <Text variant="bodyStrong" tone={t.direction === 'out' ? 'danger' : 'default'} className="tabular-nums">{t.direction === 'out' ? '−' : ''}{inr(t.amount)}</Text>
            <Text variant="caption" tone="subtle">{t.status?.replace(/_/g, ' ')}</Text>
          </div>
        </div>
      ))}
      {!money.items.length ? <Text variant="footnote" tone="subtle">No payments yet.</Text> : null}
      {money.total > money.items.length ? <Text variant="caption" tone="subtle" className="mt-2">Showing {money.items.length} of {money.total}.</Text> : null}
    </Panel>
  );
}

function MessageSheet({ open, onClose, id, name }: { open: boolean; onClose: () => void; id: string; name: string }) {
  const toast = useToast();
  const qc = useQueryClient();
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [push, setPush] = useState(true);
  const m = useMutation({
    mutationFn: () => crm.message(id, { title: title.trim(), body: body.trim(), push }),
    onSuccess: r => {
      toast({ tone: 'success', title: 'Message sent', message: r.pushed ? 'In-app + push' : 'In-app inbox' });
      setTitle('');
      setBody('');
      onClose();
      void qc.invalidateQueries({ queryKey: ['admin', 'crm', 'timeline', id] });
    },
  });
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={`Message ${name}`}
      eyebrow="Arrives in their Gymmigo inbox"
      footer={<Button fullWidth icon={Send} label="Send" loading={m.isPending} disabled={!title.trim() || !body.trim()} onClick={() => m.mutate()} />}
    >
      <div className="flex flex-col gap-4">
        <TextField label="Title" value={title} onChange={e => setTitle(e.target.value)} maxLength={120} placeholder="Your membership ends soon" />
        <TextArea label="Message" value={body} onChange={e => setBody(e.target.value)} rows={4} maxLength={500} />
        <Checkbox checked={push} onChange={setPush} label="Also send a push notification" />
        {m.isError ? <Text variant="footnote" tone="danger">{adminError(m.error).message}</Text> : null}
      </div>
    </Sheet>
  );
}
