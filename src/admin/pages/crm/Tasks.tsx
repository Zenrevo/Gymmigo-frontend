import { useState } from 'react';
import { Link } from 'react-router-dom';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import { Button, Card, Chip, Text } from '../../../components/kit';
import { adminError } from '../../api';
import { PageTitle, Pager, Select, Toolbar } from '../../ui';
import { useAdmin } from '../../useAdmin';
import { crm } from '../../crm/api';
import { CrmTabs, KpiCard } from '../../crm/parts';
import { useCrmAdmins } from '../../crm/hooks';
import { TaskRow, TaskSheet } from './Customer360';

const PAGE = 50;

export default function Tasks() {
  const { can } = useAdmin();
  const qc = useQueryClient();
  const { data: admins } = useCrmAdmins();
  const [status, setStatus] = useState('open');
  const [assignee, setAssignee] = useState('me');
  const [due, setDue] = useState('');
  const [page, setPage] = useState(1);
  const [creating, setCreating] = useState(false);
  const params = { status, assignee, due: due || undefined, page, page_size: PAGE };
  const q = useQuery({ queryKey: ['admin', 'crm', 'tasks', params], queryFn: () => crm.tasks(params), placeholderData: keepPreviousData });
  const changed = () => void qc.invalidateQueries({ queryKey: ['admin', 'crm'] });
  const manage = can('crm.manage');
  const counts = q.data?.counts ?? {};
  const set = (fn: () => void) => {
    fn();
    setPage(1);
  };

  return (
    <div>
      <PageTitle title="CRM" subtitle="Follow-ups for the team" actions={manage ? <Button size="sm" icon={Plus} label="New task" onClick={() => setCreating(true)} /> : null} />
      <CrmTabs />
      <div className="mb-4 grid grid-cols-3 gap-3">
        <KpiCard label="Open" value={counts.open ?? 0} />
        <KpiCard label="Overdue" value={counts.overdue ?? 0} />
        <KpiCard label="Mine" value={counts.mine ?? 0} />
      </div>
      <Toolbar>
        <Select label="Status" value={status} onChange={v => set(() => setStatus(v))} options={[{ value: 'open', label: 'Open' }, { value: 'done', label: 'Done' }, { value: 'cancelled', label: 'Cancelled' }, { value: 'all', label: 'All' }]} />
        <Select
          label="Assignee"
          value={assignee}
          onChange={v => set(() => setAssignee(v))}
          options={[{ value: 'me', label: 'Assigned to me' }, { value: 'all', label: 'Everyone' }, { value: 'none', label: 'Unassigned' }, ...(admins?.items ?? []).filter(a => !a.me).map(a => ({ value: a.id, label: a.name }))]}
        />
        <div className="flex flex-wrap gap-2">
          {[['', 'Any time'], ['overdue', 'Overdue'], ['today', 'Due today'], ['week', 'This week']].map(([v, l]) => (
            <Chip key={v} label={l} selected={due === v} onClick={() => set(() => setDue(v))} />
          ))}
        </div>
      </Toolbar>
      <Card padding="md">
        {q.isError ? <Text tone="danger">{adminError(q.error).message}</Text> : null}
        {q.isLoading ? <Text tone="subtle">Loading…</Text> : null}
        {(q.data?.items ?? []).map(t => (
          <div key={t.id} className="flex items-start gap-2">
            <div className="min-w-0 flex-1"><TaskRow t={t} manage={manage} onChanged={changed} showPerson /></div>
            {t.user_id ? <Link to={`/admin/crm/c/${t.user_id}`} className="shrink-0 py-2 text-sm text-accent-text hover:underline">Open</Link> : null}
          </div>
        ))}
        {q.data && !q.data.items.length ? <Text tone="subtle">No tasks here. 🎉</Text> : null}
      </Card>
      <Pager page={page} pageSize={PAGE} total={q.data?.total ?? 0} onPage={setPage} />
      <TaskSheet open={creating} onClose={() => setCreating(false)} onDone={() => { setCreating(false); changed(); }} />
    </div>
  );
}
