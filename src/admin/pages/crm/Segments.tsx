import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Megaphone, Plus, Trash2, Users } from 'lucide-react';
import { Button, Card, Sheet, Text, TextField, confirmDialog, useToast } from '../../../components/kit';
import { adminError } from '../../api';
import { inr } from '../../format';
import { useAdmin } from '../../useAdmin';
import { PageTitle } from '../../ui';
import { crm, type Rules, type Segment } from '../../crm/api';
import { CrmTabs, HealthBadge, Panel, RuleBuilder, StageBadge } from '../../crm/parts';
import { EMPTY_RULES, usePreview, useSegmentFields } from '../../crm/hooks';
import { relative, rulesProblem } from '../../crm/logic';

export default function Segments() {
  const { can } = useAdmin();
  const nav = useNavigate();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['admin', 'crm', 'segments'], queryFn: () => crm.segments() });
  const [editing, setEditing] = useState<Segment | 'new' | null>(null);
  const del = useMutation({ mutationFn: (id: string) => crm.deleteSegment(id), onSuccess: () => void qc.invalidateQueries({ queryKey: ['admin', 'crm'] }) });
  const manage = can('crm.manage');

  return (
    <div>
      <PageTitle title="CRM" subtitle="Saved audiences — use them to filter customers, bulk-update or send campaigns" actions={manage ? <Button size="sm" icon={Plus} label="New segment" onClick={() => setEditing('new')} /> : null} />
      <CrmTabs />
      {q.isError ? <Text tone="danger">{adminError(q.error).message}</Text> : null}
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {(q.data?.items ?? []).map(s => (
          <Card key={s.id} padding="md" className="flex min-w-0 flex-col gap-2" data-testid="segment-card">
            <div className="flex items-start justify-between gap-2">
              <Text variant="title" className="min-w-0 truncate">{s.name}</Text>
              <span className="shrink-0 font-display text-xl font-extrabold tabular-nums">{s.count ?? '—'}</span>
            </div>
            {s.description ? <Text variant="footnote" tone="muted">{s.description}</Text> : null}
            <Text variant="caption" tone="subtle" className="line-clamp-3">{s.summary || 'Everyone'}</Text>
            <Text variant="caption" tone="subtle">counted {relative(s.counted_at)}</Text>
            <div className="mt-auto flex flex-wrap gap-2 pt-2">
              <Button size="sm" variant="outline" icon={Users} label="View people" onClick={() => nav('/admin/crm', { state: { segment_id: s.id } })} />
              {can('crm.message') ? <Button size="sm" variant="outline" icon={Megaphone} label="Campaign" onClick={() => nav('/admin/crm/campaigns', { state: { segment_id: s.id } })} /> : null}
              {manage ? <Button size="sm" variant="ghost" label="Edit" onClick={() => setEditing(s)} /> : null}
              {manage ? (
                <button
                  type="button"
                  aria-label={`Delete ${s.name}`}
                  className="ml-auto rounded p-2 text-ink-subtle hover:text-danger"
                  onClick={async () => {
                    if (await confirmDialog({ title: `Delete “${s.name}”?`, message: 'Campaigns already sent keep their audience.', confirmLabel: 'Delete', tone: 'danger' })) del.mutate(s.id);
                  }}
                >
                  <Trash2 size={16} />
                </button>
              ) : null}
            </div>
          </Card>
        ))}
      </div>
      {q.data && !q.data.items.length ? (
        <Card padding="lg" className="text-center">
          <Text variant="title">No segments yet</Text>
          <Text tone="muted" className="mt-1">Try “At-risk members with a membership ending in 14 days” or “Paid in the last 30 days, no workout in 7”.</Text>
        </Card>
      ) : null}
      <SegmentSheet segment={editing} onClose={() => setEditing(null)} />
    </div>
  );
}

function SegmentSheet({ segment, onClose }: { segment: Segment | 'new' | null; onClose: () => void }) {
  if (!segment) return null;
  return <SegmentForm key={segment === 'new' ? 'new' : segment.id} segment={segment} onClose={onClose} />;
}

function SegmentForm({ segment, onClose }: { segment: Segment | 'new'; onClose: () => void }) {
  const qc = useQueryClient();
  const toast = useToast();
  const { data: meta } = useSegmentFields();
  const existing = segment === 'new' ? null : segment;
  const [name, setName] = useState(existing?.name ?? '');
  const [description, setDescription] = useState(existing?.description ?? '');
  const [rules, setRules] = useState<Rules>(existing?.rules ?? EMPTY_RULES);
  const problem = meta ? rulesProblem(rules, meta.fields) : null;
  const preview = usePreview(rules, !problem);
  const save = useMutation({
    mutationFn: () =>
      existing
        ? crm.patchSegment(existing.id, { name: name.trim(), description: description.trim(), rules })
        : crm.createSegment({ name: name.trim(), description: description.trim() || undefined, rules }),
    onSuccess: () => {
      toast({ tone: 'success', title: 'Segment saved' });
      void qc.invalidateQueries({ queryKey: ['admin', 'crm'] });
      onClose();
    },
  });
  return (
    <Sheet
      open
      onClose={onClose}
      size="lg"
      title={existing ? 'Edit segment' : 'New segment'}
      footer={<Button fullWidth label="Save segment" loading={save.isPending} disabled={!name.trim() || !!problem} onClick={() => save.mutate()} />}
    >
      <div className="flex flex-col gap-4">
        <TextField label="Name" value={name} onChange={e => setName(e.target.value)} maxLength={80} placeholder="Renewals due in 14 days" />
        <TextField label="Description" optional value={description} onChange={e => setDescription(e.target.value)} maxLength={300} />
        <RuleBuilder rules={rules} onChange={setRules} meta={meta} />
        {problem ? <Text variant="footnote" tone="warning">{problem}</Text> : null}
        <AudiencePreview preview={preview} />
        {save.isError ? <Text variant="footnote" tone="danger">{adminError(save.error).message}</Text> : null}
      </div>
    </Sheet>
  );
}

export function AudiencePreview({ preview }: { preview: ReturnType<typeof usePreview> }) {
  if (preview.isError) return <Text variant="footnote" tone="danger">{adminError(preview.error).message}</Text>;
  const p = preview.data;
  return (
    <Panel title={<span data-testid="preview-count">{preview.isFetching && !p ? 'Counting…' : `${(p?.count ?? 0).toLocaleString('en-IN')} people`}</span>} className="bg-surface-sunken">
      {p ? (
        <>
          <Text variant="caption" tone="subtle">{p.reachable.toLocaleString('en-IN')} reachable (not banned) · {p.summary || 'everyone'}</Text>
          <div className="mt-2 flex flex-col">
            {p.sample.map(c => (
              <div key={c.user_id} className="flex items-center justify-between gap-2 border-b border-border py-1.5 last:border-0">
                <span className="min-w-0 truncate text-sm">{c.name || c.username || 'Unnamed'}</span>
                <span className="flex shrink-0 items-center gap-1.5">
                  <StageBadge stage={c.lifecycle_stage} />
                  <HealthBadge score={c.health_score} />
                  <Text as="span" variant="caption" tone="subtle" className="w-16 text-right tabular-nums">{inr(c.ltv)}</Text>
                </span>
              </div>
            ))}
          </div>
        </>
      ) : null}
    </Panel>
  );
}
