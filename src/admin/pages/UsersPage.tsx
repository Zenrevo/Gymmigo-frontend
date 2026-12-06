import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import { Badge, Button, Checkbox, ErrorState, Sheet, Skeleton, Text, TextField } from '../../components/kit';
import { adminGet, adminPatch, adminPost, adminPut, type Paged } from '../api';
import { useAdmin } from '../useAdmin';
import { inr, when } from '../format';
import { DataTable, Field, PageTitle, Pager, SearchBox, Select, StatusPill, Toolbar } from '../ui';
import { useAdminAction } from '../useAdminAction';
import { useDebounced } from '../useDebounced';
import { CreatePersonSheet } from '../CreatePeople';

type UserRow = {
  id: string; phone: string; email: string | null; full_name: string | null; roles: string[]; active_role: string;
  is_active: boolean; is_banned: boolean; ban_reason: string | null; created_at: string; last_login_at: string | null;
  last_seen_at?: string | null; last_seen_client?: string | null;
};
type UserDetail = UserRow & {
  active_sessions: number;
  trainer: { id: string; role_active?: boolean; verification_status: string; rejection_reason: string | null; experience_years: number | null; rating_avg: number | null } | null;
  gym_owner: { id: string; role_active?: boolean; business_name: string | null; verification_status: string; rejection_reason: string | null; gstin: string | null } | null;
  gyms: { id: string; name: string; city: string | null; is_verified: boolean; is_active: boolean }[];
  memberships: { id: string; gym: string; status: string; payment_status: string; amount: number; start_date: string; end_date: string }[];
  bookings: { id: string; status: string; payment_status: string; total_amount: number; sessions: string; start_date: string }[];
};

const ROLE_LABEL: Record<string, string> = { user: 'Member', trainer: 'Trainer', gym_owner: 'Gym owner', gym_manager: 'Gym manager' };
const status = (u: UserRow) => (u.is_banned ? 'banned' : !u.is_active ? 'deactivated' : 'active');

export default function UsersPage() {
  const [search, setSearch] = useState('');
  const q = useDebounced(search);
  const [role, setRole] = useState('');
  const [state, setState] = useState('');
  const [sort, setSort] = useState('joined');
  const { can } = useAdmin();
  const [page, setPage] = useState(1);
  const [params, setParams] = useSearchParams();
  // The open user lives in the URL (?open=<id>), so links, back/forward and refresh all work.
  const openId = params.get('open');
  const setOpenId = (id: string | null) =>
    setParams(prev => {
      const next = new URLSearchParams(prev);
      if (id) next.set('open', id);
      else next.delete('open');
      return next;
    });
  const [adding, setAdding] = useState(false);
  const list = useQuery({
    queryKey: ['admin', 'users', q, role, state, sort, page],
    queryFn: () => adminGet<Paged<UserRow>>('/users', { q, role, status: state, sort, page, page_size: 25 }),
  });

  return (
    <>
      <PageTitle title="Users" subtitle="Everyone with a Gymmigo account: members, trainers and gym staff."
        actions={can('members.edit') ? <Button size="sm" label="+ Add person" onClick={() => setAdding(true)} /> : undefined} />
      <Toolbar>
        <SearchBox value={search} onChange={v => (setSearch(v), setPage(1))} placeholder="Name, phone or email" />
        <Select label="Role" value={role} onChange={v => (setRole(v), setPage(1))} options={[{ value: '', label: 'All roles' }, ...Object.entries(ROLE_LABEL).map(([value, label]) => ({ value, label }))]} />
        <Select label="Status" value={state} onChange={v => (setState(v), setPage(1))} options={[{ value: '', label: 'Any status' }, { value: 'active', label: 'Active' }, { value: 'banned', label: 'Banned' }, { value: 'deactivated', label: 'Deactivated' }]} />
        <Select label="Sort" value={sort} onChange={v => (setSort(v), setPage(1))} options={[{ value: 'joined', label: 'Newest first' }, { value: 'last_seen', label: 'Recently active' }]} />
      </Toolbar>
      {list.isLoading ? <Skeleton className="h-64" rounded="xl" /> : list.isError || !list.data ? <ErrorState onRetry={() => list.refetch()} /> : (
        <>
          <DataTable
            rows={list.data.items}
            rowKey={u => u.id}
            onRowClick={u => setOpenId(u.id)}
            empty="No users match."
            columns={[
              { key: 'name', label: 'User', render: u => <><div className="font-semibold">{u.full_name || '—'}</div><div className="text-xs text-ink-subtle">{u.phone}</div></> },
              { key: 'roles', label: 'Roles', render: u => <div className="flex flex-wrap justify-end gap-1 md:justify-start">{u.roles.map(r => <Badge key={r} label={ROLE_LABEL[r] ?? r} />)}</div> },
              { key: 'status', label: 'Status', render: u => <StatusPill status={status(u)} /> },
              { key: 'joined', label: 'Joined', render: u => when(u.created_at, false) },
              { key: 'seen', label: 'Last access', render: u => <>{when(u.last_seen_at ?? u.last_login_at)}{u.last_seen_client ? <div className="text-xs text-ink-subtle">{u.last_seen_client}</div> : null}</> },
            ]}
          />
          <Pager page={page} pageSize={25} total={list.data.total} onPage={setPage} />
        </>
      )}
      <UserSheet id={openId} onClose={() => setOpenId(null)} />
      {adding ? <CreatePersonSheet onClose={() => setAdding(false)} /> : null}
    </>
  );
}

function UserSheet({ id, onClose }: { id: string | null; onClose: () => void }) {
  const { can } = useAdmin();
  const { busy, run } = useAdminAction();
  const [editRoles, setEditRoles] = useState<string[] | null>(null);
  const [roleWarnings, setRoleWarnings] = useState<string[]>([]);
  const q = useQuery({ queryKey: ['admin', 'user', id], queryFn: () => adminGet<UserDetail>(`/users/${id}`), enabled: !!id });
  const u = q.data;
  const refresh = ['users', 'user', 'overview'];

  return (
    <Sheet open={!!id} onClose={() => (setEditRoles(null), onClose())} eyebrow="User" title={u?.full_name || u?.phone || 'User'} size="lg">
      {!u ? <Skeleton className="h-60" rounded="xl" /> : (
        <div className="flex flex-col gap-5">
          <div>
            <Field label="Phone">{u.phone}</Field>
            <Field label="Email">{u.email}</Field>
            <Field label="Status"><StatusPill status={status(u)} /></Field>
            {u.ban_reason ? <Field label="Ban reason">{u.ban_reason}</Field> : null}
            <Field label="Active role">{ROLE_LABEL[u.active_role] ?? u.active_role}</Field>
            <Field label="Joined">{when(u.created_at)}</Field>
            <Field label="Last sign-in">{when(u.last_login_at)}</Field>
            <Field label="Signed-in devices">{u.active_sessions}</Field>
          </div>

          {can('users.manage') ? <StatusControl key={u.id} u={u} /> : null}
          <div className="flex flex-wrap gap-2">
            {can('users.manage') ? (
              <Button size="sm" variant="outline" label="Sign out everywhere" loading={busy === 'revoke'} onClick={() => run('revoke', () => adminPost(`/users/${u.id}/revoke-sessions`), 'Signed out of every device', refresh)} />
            ) : null}
            {can('data.explore') ? <Link to={`/admin/users/${u.id}`} className="inline-flex h-9 items-center rounded-full border border-border px-4 text-sm font-semibold hover:bg-surface-sunken">Open User 360</Link> : null}
          </div>

          <section>
            <div className="mb-2 flex items-center justify-between">
              <Text variant="label" tone="subtle">App roles</Text>
              {can('users.roles') && !editRoles ? <Button size="sm" variant="ghost" label="Edit" onClick={() => setEditRoles(u.roles)} /> : null}
            </div>
            {editRoles ? (
              <div className="flex flex-col gap-2">
                {Object.entries(ROLE_LABEL).map(([r, label]) => (
                  <Checkbox key={r} label={label} checked={editRoles.includes(r)} disabled={r === 'user'} onChange={on => setEditRoles(on ? [...editRoles, r] : editRoles.filter(x => x !== r))} />
                ))}
                <div className="flex gap-2">
                  <Button size="sm" label="Save roles" loading={busy === 'roles'} onClick={async () => {
                    let warnings: string[] = [];
                    const okRun = await run('roles', async () => { warnings = (await adminPut<{ warnings?: string[] }>(`/users/${u.id}/roles`, { roles: editRoles })).warnings ?? []; }, 'Roles updated', refresh);
                    if (okRun) {
                      setEditRoles(null);
                      setRoleWarnings(warnings);
                    }
                  }} />
                  <Button size="sm" variant="ghost" label="Cancel" onClick={() => setEditRoles(null)} />
                </div>
              </div>
            ) : (
              <div className="flex flex-wrap gap-1">{u.roles.map(r => <Badge key={r} label={ROLE_LABEL[r] ?? r} />)}</div>
            )}
            {roleWarnings.map(w => <p key={w} className="t-footnote mt-2 rounded-gm-md bg-warning-soft px-3 py-2 text-warning">{w}</p>)}
          </section>

          {u.trainer ? (
            <section>
              <Text variant="label" tone="subtle" className="mb-1">Trainer profile{u.trainer.role_active === false ? ' · role removed (kept for history, hidden from search)' : ''}</Text>
              <VerificationControl key={`t-${u.trainer.id}`} kind="trainer" profileId={u.trainer.id} status={u.trainer.verification_status} reason={u.trainer.rejection_reason} />
              <Field label="Experience">{u.trainer.experience_years != null ? `${u.trainer.experience_years} yrs` : null}</Field>
              <Field label="Rating">{u.trainer.rating_avg != null ? `${u.trainer.rating_avg.toFixed(1)} ★` : null}</Field>
            </section>
          ) : null}
          {u.gym_owner ? (
            <section>
              <Text variant="label" tone="subtle" className="mb-1">Gym owner{u.gym_owner.role_active === false ? ' · role removed (profile and gyms kept)' : ''}</Text>
              <Field label="Business">{u.gym_owner.business_name}</Field>
              <Field label="GSTIN">{u.gym_owner.gstin}</Field>
              <VerificationControl key={`o-${u.gym_owner.id}`} kind="gym_owner" profileId={u.gym_owner.id} status={u.gym_owner.verification_status} reason={u.gym_owner.rejection_reason} />
              {u.gyms.map(g => <GymRow key={g.id} g={g} />)}
            </section>
          ) : null}
          {u.memberships.length ? (
            <section>
              <Text variant="label" tone="subtle" className="mb-1">Memberships</Text>
              {u.memberships.map(m => <Field key={m.id} label={m.gym}><StatusPill status={m.status} /> <StatusPill status={m.payment_status} /> {inr(m.amount)}</Field>)}
            </section>
          ) : null}
          {u.bookings.length ? (
            <section>
              <Text variant="label" tone="subtle" className="mb-1">Trainer plans</Text>
              {u.bookings.map(b => <Field key={b.id} label={`From ${when(b.start_date, false)}`}><StatusPill status={b.status} /> <StatusPill status={b.payment_status} /> {inr(b.total_amount)} · {b.sessions}</Field>)}
            </section>
          ) : null}
        </div>
      )}
    </Sheet>
  );
}

const REFRESH = ['users', 'user', 'overview', 'verifications', 'gyms'];
type AccountState = 'active' | 'deactivated' | 'banned';

/** Account status as one dropdown. Banning needs a reason (kept in the audit log). */
function StatusControl({ u }: { u: UserDetail }) {
  const { busy, run } = useAdminAction();
  const current = status(u) as AccountState;
  // Draft choice survives background refetches; cleared after Apply or Cancel.
  const [draft, setDraft] = useState<AccountState | null>(null);
  const next = draft ?? current;
  const setNext = (v: AccountState) => setDraft(v === current ? null : v);
  const [reason, setReason] = useState('');
  const changed = next !== current;
  const reasonOk = next !== 'banned' || reason.trim().length >= 3;

  const apply = async () => {
    const ok = await run('status', async () => {
      if (next === 'banned') {
        await adminPost(`/users/${u.id}/ban`, { reason: reason.trim() });
        return;
      }
      if (u.is_banned) await adminPost(`/users/${u.id}/unban`);
      if (next === 'active' && !u.is_active) await adminPost(`/users/${u.id}/activate`);
      if (next === 'deactivated' && u.is_active) await adminPost(`/users/${u.id}/deactivate`);
    }, next === 'banned' ? 'User banned' : next === 'active' ? 'Account active' : 'Account deactivated', REFRESH);
    if (ok) setReason('');
  };

  return (
    <section className="rounded-gm-lg border border-border p-4">
      <Text variant="label" tone="subtle">Account status</Text>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <Select<AccountState> label="Account status" value={next} onChange={setNext}
          options={[{ value: 'active', label: 'Active' }, { value: 'deactivated', label: 'Deactivated' }, { value: 'banned', label: 'Banned' }]} />
        {changed ? <Button size="sm" label="Apply" loading={busy === 'status'} disabled={!reasonOk} onClick={apply} /> : null}
        {changed ? <Button size="sm" variant="ghost" label="Cancel" onClick={() => (setDraft(null), setReason(''))} /> : null}
      </div>
      {changed && next === 'banned' ? (
        <div className="mt-3">
          <TextField label="Reason (saved in the audit log)" value={reason} onChange={e => setReason(e.target.value)} helper="At least 3 characters. They are signed out everywhere." />
        </div>
      ) : null}
      {u.ban_reason && current === 'banned' ? <p className="t-footnote mt-2 text-ink-subtle">Banned: {u.ban_reason}</p> : null}
    </section>
  );
}

const VERIFICATION = [
  { value: 'pending', label: 'Pending' },
  { value: 'under_review', label: 'Under review' },
  { value: 'verified', label: 'Verified' },
  { value: 'rejected', label: 'Rejected' },
] as const;
type Verification = (typeof VERIFICATION)[number]['value'];

/** Trainer / gym owner verification as a dropdown; rejecting needs a reason the user sees. */
function VerificationControl({ kind, profileId, status: current, reason: currentReason }: { kind: 'trainer' | 'gym_owner'; profileId: string; status: string; reason: string | null }) {
  const { can } = useAdmin();
  const { busy, run } = useAdminAction();
  const known = VERIFICATION.some(v => v.value === current) ? (current as Verification) : 'pending';
  const [draft, setDraft] = useState<Verification | null>(null);
  const next = draft ?? known;
  const setNext = (v: Verification) => setDraft(v === known ? null : v);
  const [reasonDraft, setReason] = useState<string | null>(null);
  const reason = reasonDraft ?? currentReason ?? '';
  if (!can('verification.manage')) {
    return <Field label="Verification"><StatusPill status={current} /></Field>;
  }
  const changed = next !== known || (next === 'rejected' && reason.trim() !== (currentReason ?? ''));
  const reasonOk = next !== 'rejected' || reason.trim().length > 0;
  return (
    <div className="border-b border-border py-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Text tone="muted">Verification</Text>
        <div className="flex flex-wrap items-center gap-2">
          <Select<Verification> label={`${kind === 'trainer' ? 'Trainer' : 'Gym owner'} verification`} value={next} onChange={setNext} options={[...VERIFICATION]} />
          {changed ? (
            <Button size="sm" label="Save" loading={busy === 'verify'} disabled={!reasonOk}
              onClick={() => run('verify', () => adminPost(`/verifications/${kind}/${profileId}`, { decision: next, reason: next === 'rejected' ? reason.trim() : undefined }), 'Verification saved', REFRESH)} />
          ) : null}
        </div>
      </div>
      {next === 'rejected' ? (
        <div className="mt-3">
          <TextField label="Reason (shown to them)" value={reason} onChange={e => setReason(e.target.value)} />
        </div>
      ) : null}
    </div>
  );
}

function GymRow({ g }: { g: UserDetail['gyms'][number] }) {
  const { can } = useAdmin();
  const { busy, run } = useAdminAction();
  const label = `${g.name}${g.city ? `, ${g.city}` : ''}`;
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border py-3">
      <div>
        <Text tone="muted">Gym</Text>
        <div className="font-semibold">{label}</div>
        <div className="mt-1 flex gap-1"><StatusPill status={g.is_verified ? 'verified' : 'unverified'} /><StatusPill status={g.is_active ? 'active' : 'inactive'} /></div>
      </div>
      {can('gyms.manage') ? (
        <div className="flex gap-2">
          <Button size="sm" variant="outline" label={g.is_verified ? 'Unverify gym' : 'Verify gym'} loading={busy === 'gv'}
            onClick={() => run('gv', () => adminPatch(`/gyms/${g.id}`, { is_verified: !g.is_verified }), g.is_verified ? 'Gym unverified' : 'Gym verified', REFRESH)} />
          <Button size="sm" variant="outline" label={g.is_active ? 'Deactivate gym' : 'Activate gym'} loading={busy === 'ga'}
            onClick={() => run('ga', () => adminPatch(`/gyms/${g.id}`, { is_active: !g.is_active }), g.is_active ? 'Gym deactivated' : 'Gym active', REFRESH)} />
        </div>
      ) : null}
    </div>
  );
}
