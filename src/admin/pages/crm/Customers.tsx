import { useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Download, Tags, UserPlus, Flag, ListTodo, X } from 'lucide-react';
import { Button, Checkbox, Chip, Sheet, Text, TextField, DateField, useToast } from '../../../components/kit';
import { adminError } from '../../api';
import { inr, when } from '../../format';
import { DataTable, PageTitle, Pager, SearchBox, Select, Toolbar, type Column } from '../../ui';
import { useAdmin } from '../../useAdmin';
import { crm, downloadCsv, type Contact, type Stage } from '../../crm/api';
import { CrmTabs, HealthBadge, KpiCard, StageBadge, TagPill } from '../../crm/parts';
import { useCrmAdmins, useCrmTags } from '../../crm/hooks';
import { EMPTY_FILTERS, ROLE_LABEL, STAGES, STAGE_LABEL, contactParams, csvName, relative, toggle, type ContactFilters } from '../../crm/logic';

const PAGE = 50;
type BulkAction = 'add_tag' | 'remove_tag' | 'set_owner' | 'clear_owner' | 'set_stage' | 'clear_stage' | 'create_task';

export default function Customers() {
  const { can } = useAdmin();
  const nav = useNavigate();
  const qc = useQueryClient();
  const toast = useToast();
  const loc = useLocation();
  const [f, setF] = useState<ContactFilters>(() => ({ ...EMPTY_FILTERS, segment_id: (loc.state as { segment_id?: string } | null)?.segment_id ?? '' }));
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<string[]>([]);
  const [bulk, setBulk] = useState<BulkAction | null>(null);
  const [exporting, setExporting] = useState(false);

  const params = useMemo(() => contactParams(f, page, PAGE), [f, page]);
  const q = useQuery({ queryKey: ['admin', 'crm', 'contacts', params], queryFn: () => crm.contacts(params), placeholderData: keepPreviousData });
  const { data: tags } = useCrmTags();
  const { data: admins } = useCrmAdmins();
  const { data: segments } = useQuery({ queryKey: ['admin', 'crm', 'segments'], queryFn: () => crm.segments() });

  const patch = (p: Partial<ContactFilters>) => {
    setF(prev => ({ ...prev, ...p }));
    setPage(1);
    setSelected([]);
  };
  const data = q.data;
  const rows = data?.items ?? [];
  const allOnPage = rows.length > 0 && rows.every(r => selected.includes(r.user_id));
  const manage = can('crm.manage');

  const doExport = async () => {
    setExporting(true);
    try {
      await downloadCsv('/contacts/export', contactParams(f), csvName('customers'));
    } catch (e) {
      toast({ tone: 'danger', title: 'Export failed', message: adminError(e).message });
    } finally {
      setExporting(false);
    }
  };

  const columns: Column<Contact>[] = [
    ...(manage
      ? [{
          key: 'sel',
          label: '',
          className: 'w-10',
          render: (r: Contact) => (
            <span onClick={e => e.stopPropagation()}>
              <Checkbox checked={selected.includes(r.user_id)} onChange={() => setSelected(s => toggle(s, r.user_id))} label={<span className="sr-only">Select {r.name}</span>} />
            </span>
          ),
        }]
      : []),
    {
      key: 'name',
      label: 'Customer',
      render: r => (
        <div className="min-w-0 text-left">
          <div className="flex items-center gap-2">
            <span className="truncate font-semibold">{r.name || r.username || 'Unnamed'}</span>
            {r.is_banned ? <span className="text-xs font-semibold text-danger">banned</span> : null}
          </div>
          <Text variant="caption" tone="subtle" className="truncate">
            {[ROLE_LABEL[r.primary_role], r.city, r.phone].filter(Boolean).join(' · ')}
          </Text>
          {r.tags.length ? <div className="mt-1 flex flex-wrap gap-1">{r.tags.slice(0, 3).map(t => <TagPill key={t} name={t} color={tags?.items.find(x => x.name === t)?.color} />)}</div> : null}
        </div>
      ),
    },
    { key: 'stage', label: 'Stage', render: r => <StageBadge stage={r.lifecycle_stage} overridden={r.stage_overridden} /> },
    { key: 'health', label: 'Health', render: r => <HealthBadge score={r.health_score} /> },
    { key: 'active', label: 'Last active', render: r => <span title={when(r.last_active_at)}>{relative(r.last_active_at)}<br /><Text as="span" variant="caption" tone="subtle">{r.active_days_30d}/30 days</Text></span> },
    { key: 'ltv', label: 'LTV', className: 'text-right', render: r => <span className="tabular-nums">{inr(r.ltv)}<br /><Text as="span" variant="caption" tone="subtle">{inr(r.spend_30d)} · 30d</Text></span> },
    { key: 'gym', label: 'Home gym', render: r => r.home_gym ?? '—' },
    { key: 'owner', label: 'Owner', render: r => r.owner ?? <Text as="span" variant="caption" tone="subtle">—</Text> },
    { key: 'tasks', label: 'Tasks', className: 'text-right', render: r => (r.open_tasks ? <span className="font-semibold text-warning">{r.open_tasks}</span> : '—') },
  ];

  const segmentName = segments?.items.find(s => s.id === f.segment_id)?.name;

  return (
    <div>
      <PageTitle
        title="CRM"
        subtitle={<>Every member, trainer and gym owner in one place · profiles refreshed {relative(data?.refreshed_at)}</>}
        actions={can('crm.export') ? <Button size="sm" variant="outline" icon={Download} label="Export CSV" loading={exporting} onClick={() => void doExport()} /> : null}
      />
      <CrmTabs />

      <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-4">
        <KpiCard label="Matching" value={(data?.total ?? 0).toLocaleString('en-IN')} hint={segmentName ? `Segment: ${segmentName}` : 'customers'} />
        <KpiCard label="Lifetime value" value={inr(data?.summary.ltv)} hint="of those matching" />
        <KpiCard label="Avg health" value={data?.summary.avg_health ?? 0} hint="0–100" />
        <KpiCard label="At risk + dormant" value={(data?.facets.stages ?? []).filter(s => s.stage === 'at_risk' || s.stage === 'dormant').reduce((a, s) => a + s.count, 0)} hint="worth a nudge" />
      </div>

      <div className="mb-3 -mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
        <div className="flex w-max gap-2">
          <Chip label="All stages" selected={!f.stage.length} onClick={() => patch({ stage: [] })} />
          {STAGES.map(s => {
            const n = data?.facets.stages.find(x => x.stage === s)?.count;
            return <Chip key={s} label={`${STAGE_LABEL[s]}${n !== undefined ? ` · ${n}` : ''}`} selected={f.stage.includes(s)} onClick={() => patch({ stage: toggle(f.stage, s as Stage) })} />;
          })}
        </div>
      </div>

      <Toolbar>
        <SearchBox value={f.q} onChange={v => patch({ q: v })} placeholder="Name, @username, phone, email or city" />
        <Select label="Role" value={f.role} onChange={v => patch({ role: v })} options={[{ value: '', label: 'Any role' }, ...Object.entries(ROLE_LABEL).map(([value, label]) => ({ value, label }))]} />
        <Select label="Tag" value={f.tag} onChange={v => patch({ tag: v })} options={[{ value: '', label: 'Any tag' }, ...(tags?.items ?? []).map(t => ({ value: t.name, label: `#${t.name}` }))]} />
        <Select
          label="Owner"
          value={f.owner}
          onChange={v => patch({ owner: v })}
          options={[{ value: '', label: 'Any owner' }, { value: 'me', label: 'Mine' }, { value: 'none', label: 'Unassigned' }, ...(admins?.items ?? []).filter(a => !a.me).map(a => ({ value: a.id, label: a.name }))]}
        />
        <Select label="Segment" value={f.segment_id} onChange={v => patch({ segment_id: v })} options={[{ value: '', label: 'No segment' }, ...(segments?.items ?? []).map(s => ({ value: s.id, label: s.name }))]} />
        <Select
          label="Sort"
          value={`${f.sort}:${f.dir}`}
          onChange={v => {
            const [sort, dir] = v.split(':');
            patch({ sort, dir: dir as 'asc' | 'desc' });
          }}
          options={[
            { value: 'last_active:desc', label: 'Recently active' },
            { value: 'last_active:asc', label: 'Longest quiet' },
            { value: 'health:desc', label: 'Healthiest' },
            { value: 'health:asc', label: 'Least healthy' },
            { value: 'ltv:desc', label: 'Highest LTV' },
            { value: 'spend_30d:desc', label: 'Top spend (30d)' },
            { value: 'active_days:desc', label: 'Most active days' },
            { value: 'signup:desc', label: 'Newest' },
            { value: 'name:asc', label: 'Name A–Z' },
          ]}
        />
        {JSON.stringify(f) !== JSON.stringify(EMPTY_FILTERS) ? <Button size="sm" variant="ghost" icon={X} label="Clear" onClick={() => patch(EMPTY_FILTERS)} /> : null}
      </Toolbar>

      {manage && (selected.length > 0 || rows.length > 0) ? (
        <div className="mb-3 flex flex-wrap items-center gap-2 rounded-gm-lg border border-border bg-surface px-3 py-2">
          <Checkbox
            checked={allOnPage}
            onChange={() => setSelected(allOnPage ? selected.filter(id => !rows.some(r => r.user_id === id)) : [...new Set([...selected, ...rows.map(r => r.user_id)])])}
            label={selected.length ? `${selected.length} selected` : 'Select page'}
          />
          {selected.length ? (
            <>
              <Button size="sm" variant="outline" icon={Tags} label="Tag" onClick={() => setBulk('add_tag')} />
              <Button size="sm" variant="outline" icon={UserPlus} label="Assign" onClick={() => setBulk('set_owner')} />
              <Button size="sm" variant="outline" icon={Flag} label="Stage" onClick={() => setBulk('set_stage')} />
              <Button size="sm" variant="outline" icon={ListTodo} label="Task" onClick={() => setBulk('create_task')} />
              <Button size="sm" variant="ghost" label="Clear selection" onClick={() => setSelected([])} />
            </>
          ) : null}
        </div>
      ) : null}

      {q.isError ? <Text tone="danger">{adminError(q.error).message}</Text> : (
        <DataTable
          rows={rows}
          columns={columns}
          rowKey={r => r.user_id}
          onRowClick={r => nav(`/admin/crm/c/${r.user_id}`)}
          empty={q.isLoading ? 'Loading customers…' : data?.refreshed_at ? 'Nobody matches these filters.' : 'No profiles yet — run the pipeline in Lakehouse, or wait for the hourly job.'}
        />
      )}
      <Pager page={page} pageSize={PAGE} total={data?.total ?? 0} onPage={p => { setPage(p); window.scrollTo({ top: 0 }); }} />

      <BulkSheet
        action={bulk}
        count={selected.length}
        onClose={() => setBulk(null)}
        onDone={n => {
          setBulk(null);
          setSelected([]);
          toast({ tone: 'success', title: `Updated ${n} ${n === 1 ? 'person' : 'people'}` });
          void qc.invalidateQueries({ queryKey: ['admin', 'crm'] });
        }}
        userIds={selected}
      />
    </div>
  );
}

function BulkSheet({ action, count, userIds, onClose, onDone }: { action: BulkAction | null; count: number; userIds: string[]; onClose: () => void; onDone: (n: number) => void }) {
  const { data: tags } = useCrmTags();
  const { data: admins } = useCrmAdmins();
  const [tag, setTag] = useState('');
  const [remove, setRemove] = useState(false);
  const [owner, setOwner] = useState('');
  const [stage, setStage] = useState<string>('engaged');
  const [title, setTitle] = useState('');
  const [due, setDue] = useState('');
  const m = useMutation({
    mutationFn: () => {
      const body: Record<string, unknown> = { user_ids: userIds };
      if (action === 'add_tag') Object.assign(body, { action: remove ? 'remove_tag' : 'add_tag', tag: tag.trim().toLowerCase() });
      else if (action === 'set_owner') Object.assign(body, owner ? { action: 'set_owner', owner_admin_id: owner } : { action: 'clear_owner' });
      else if (action === 'set_stage') Object.assign(body, stage === 'auto' ? { action: 'clear_stage' } : { action: 'set_stage', stage });
      else Object.assign(body, { action: 'create_task', task_title: title.trim(), task_due_at: due ? new Date(`${due}T10:00:00+05:30`).toISOString() : undefined });
      return crm.bulk(body);
    },
    onSuccess: r => onDone(r.count),
  });
  const valid = action === 'add_tag' ? tag.trim().length > 0 : action === 'create_task' ? title.trim().length > 0 : true;
  const titleText = { add_tag: 'Tag people', remove_tag: 'Tag people', set_owner: 'Assign an owner', clear_owner: 'Assign an owner', set_stage: 'Set lifecycle stage', clear_stage: 'Set lifecycle stage', create_task: 'Create a follow-up task each' };
  return (
    <Sheet
      open={!!action}
      onClose={onClose}
      title={action ? titleText[action] : ''}
      eyebrow={`${count} selected`}
      footer={<Button fullWidth label="Apply" loading={m.isPending} disabled={!valid} onClick={() => m.mutate()} />}
    >
      <div className="flex flex-col gap-4">
        {action === 'add_tag' ? (
          <>
            <TextField label="Tag" value={tag} onChange={e => setTag(e.target.value)} placeholder="vip, renewal-due…" list="crm-tag-list" maxLength={40} />
            <datalist id="crm-tag-list">{(tags?.items ?? []).map(t => <option key={t.id} value={t.name} />)}</datalist>
            <Checkbox checked={remove} onChange={setRemove} label="Remove this tag instead" />
          </>
        ) : null}
        {action === 'set_owner' ? (
          <Select label="Owner" value={owner} onChange={setOwner} options={[{ value: '', label: 'Nobody (unassign)' }, ...(admins?.items ?? []).map(a => ({ value: a.id, label: a.me ? `${a.name} (me)` : a.name }))]} />
        ) : null}
        {action === 'set_stage' ? (
          <>
            <Select label="Stage" value={stage} onChange={setStage} options={[{ value: 'auto', label: 'Automatic (computed)' }, ...STAGES.map(s => ({ value: s, label: STAGE_LABEL[s] }))]} />
            <Text variant="footnote" tone="subtle">A manual stage sticks until you set it back to automatic.</Text>
          </>
        ) : null}
        {action === 'create_task' ? (
          <>
            <TextField label="Task" value={title} onChange={e => setTitle(e.target.value)} placeholder="Call about renewal" maxLength={200} />
            <DateField label="Due" optional value={due} onChange={setDue} />
          </>
        ) : null}
        {m.isError ? <Text variant="footnote" tone="danger">{adminError(m.error).message}</Text> : null}
      </div>
    </Sheet>
  );
}

