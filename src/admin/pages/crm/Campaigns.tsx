import { useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, Plus, Send, Smartphone } from 'lucide-react';
import { Badge, Button, Card, Checkbox, Meter, SegmentedControl, Sheet, Text, TextArea, TextField, confirmDialog, useToast, type Tone } from '../../../components/kit';
import { adminError } from '../../api';
import { when } from '../../format';
import { DataTable, PageTitle, Select, type Column } from '../../ui';
import { useAdmin } from '../../useAdmin';
import { crm, type Campaign, type Rules } from '../../crm/api';
import { CrmTabs, KpiCard, Panel, RuleBuilder } from '../../crm/parts';
import { EMPTY_RULES, usePreview, useSegmentFields } from '../../crm/hooks';
import { rulesProblem } from '../../crm/logic';
import { AudiencePreview } from './Segments';

const STATUS_TONE: Record<Campaign['status'], Tone> = { draft: 'neutral', sending: 'info', sent: 'success', failed: 'danger', cancelled: 'neutral' };

export default function Campaigns() {
  const { can } = useAdmin();
  const loc = useLocation();
  const presetSegment = (loc.state as { segment_id?: string } | null)?.segment_id;
  const q = useQuery({
    queryKey: ['admin', 'crm', 'campaigns'],
    queryFn: () => crm.campaigns(),
    refetchInterval: d => (d.state.data?.items.some(c => c.status === 'sending') ? 3000 : false),
  });
  const [compose, setCompose] = useState<Campaign | 'new' | null>(presetSegment && can('crm.message') ? 'new' : null);
  const [viewing, setViewing] = useState<string | null>(null);
  const items = q.data?.items ?? [];
  const sent = items.filter(c => c.status === 'sent');
  const totalSent = sent.reduce((a, c) => a + c.sent_count, 0);
  const totalRead = sent.reduce((a, c) => a + (c.read_count ?? 0), 0);

  const columns: Column<Campaign>[] = [
    {
      key: 'name',
      label: 'Campaign',
      render: c => (
        <div className="min-w-0 text-left">
          <div className="truncate font-semibold">{c.name}</div>
          <Text variant="caption" tone="subtle" className="truncate">“{c.title}”</Text>
        </div>
      ),
    },
    { key: 'status', label: 'Status', render: c => <Badge label={c.status} tone={STATUS_TONE[c.status]} /> },
    { key: 'aud', label: 'Audience', render: c => <span className="text-xs">{c.segment ?? (c.summary || 'Everyone')}</span> },
    { key: 'sent', label: 'Delivered', className: 'text-right', render: c => (c.status === 'draft' ? '—' : <span className="tabular-nums">{c.sent_count}/{c.audience_count}</span>) },
    { key: 'push', label: 'Push', className: 'text-right', render: c => (c.push ? <span className="tabular-nums">{c.status === 'draft' ? 'on' : c.pushed_count}</span> : 'off') },
    {
      key: 'read',
      label: 'Read',
      className: 'text-right',
      render: c => (c.sent_count ? <span className="tabular-nums">{Math.round(((c.read_count ?? 0) / c.sent_count) * 100)}%</span> : '—'),
    },
    { key: 'when', label: 'When', render: c => <span className="whitespace-nowrap">{when(c.finished_at ?? c.started_at ?? c.created_at)}</span> },
  ];

  return (
    <div>
      <PageTitle
        title="CRM"
        subtitle="In-app + push messages to a segment. Members can mute these under Reminders."
        actions={can('crm.message') ? <Button size="sm" icon={Plus} label="New campaign" onClick={() => setCompose('new')} /> : null}
      />
      <CrmTabs />
      <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-4">
        <KpiCard label="Campaigns sent" value={sent.length} />
        <KpiCard label="Messages delivered" value={totalSent.toLocaleString('en-IN')} />
        <KpiCard label="Read rate" value={totalSent ? `${Math.round((totalRead / totalSent) * 100)}%` : '—'} />
        <KpiCard label="Drafts" value={items.filter(c => c.status === 'draft').length} />
      </div>
      {q.isError ? <Text tone="danger">{adminError(q.error).message}</Text> : (
        <DataTable
          rows={items}
          columns={columns}
          rowKey={c => c.id}
          onRowClick={c => (c.status === 'draft' && can('crm.message') ? setCompose(c) : setViewing(c.id))}
          empty={q.isLoading ? 'Loading…' : 'No campaigns yet.'}
        />
      )}
      <ComposeSheet campaign={compose} presetSegment={presetSegment} screens={q.data?.screens ?? []} onClose={() => setCompose(null)} onSent={id => { setCompose(null); setViewing(id); }} />
      <CampaignSheet id={viewing} onClose={() => setViewing(null)} />
    </div>
  );
}

function ComposeSheet(props: {
  campaign: Campaign | 'new' | null; presetSegment?: string; screens: { key: string; label: string }[]; onClose: () => void; onSent: (id: string) => void;
}) {
  if (!props.campaign) return null;
  return <ComposeForm key={props.campaign === 'new' ? 'new' : props.campaign.id} {...props} campaign={props.campaign} />;
}

function ComposeForm({ campaign, presetSegment, screens, onClose, onSent }: {
  campaign: Campaign | 'new'; presetSegment?: string; screens: { key: string; label: string }[]; onClose: () => void; onSent: (id: string) => void;
}) {
  const qc = useQueryClient();
  const toast = useToast();
  const { data: meta } = useSegmentFields();
  const segments = useQuery({ queryKey: ['admin', 'crm', 'segments'], queryFn: () => crm.segments() });
  const draft = campaign === 'new' ? null : campaign;
  const [name, setName] = useState(draft?.name ?? '');
  const [mode, setMode] = useState<'segment' | 'rules'>(draft && !draft.segment_id ? 'rules' : 'segment');
  const [segmentId, setSegmentId] = useState(draft ? draft.segment_id ?? '' : presetSegment ?? '');
  const [rules, setRules] = useState<Rules>(draft?.rules ?? EMPTY_RULES);
  const [title, setTitle] = useState(draft?.title ?? '');
  const [body, setBody] = useState(draft?.body ?? '');
  const [screen, setScreen] = useState(draft?.screen ?? '');
  const [push, setPush] = useState(draft?.push ?? true);

  const segRules = segments.data?.items.find(s => s.id === segmentId)?.rules;
  const audience: Rules | null = mode === 'segment' ? segRules ?? null : rules;
  const problem = mode === 'rules' && meta ? rulesProblem(rules, meta.fields) : mode === 'segment' && !segmentId ? 'Pick a segment.' : null;
  const preview = usePreview(audience ?? EMPTY_RULES, !!audience && !problem);
  const valid = name.trim() && title.trim() && body.trim() && !problem;

  const payload = () => ({
    name: name.trim(),
    title: title.trim(),
    body: body.trim(),
    screen: screen || null,
    push,
    ...(mode === 'segment' ? { segment_id: segmentId } : { rules }),
  });
  const saveDraft = async (): Promise<Campaign> => (draft ? crm.patchCampaign(draft.id, payload()) : crm.createCampaign(payload()));
  const save = useMutation({
    mutationFn: saveDraft,
    onSuccess: () => {
      toast({ tone: 'success', title: 'Draft saved' });
      void qc.invalidateQueries({ queryKey: ['admin', 'crm', 'campaigns'] });
      onClose();
    },
  });
  const send = useMutation({
    mutationFn: async () => {
      const reachable = preview.data?.reachable ?? 0;
      const ok = await confirmDialog({
        title: `Send to ${reachable.toLocaleString('en-IN')} people?`,
        message: `“${title.trim()}” goes to their Gymmigo inbox${push ? ' and as a push notification' : ''}. This can't be undone.`,
        confirmLabel: 'Send now',
        tone: 'warning',
      });
      if (!ok) return null;
      const draft = await saveDraft();
      return crm.sendCampaign(draft.id, reachable);
    },
    onSuccess: c => {
      if (!c) return;
      toast({ tone: 'success', title: 'Campaign is sending' });
      void qc.invalidateQueries({ queryKey: ['admin', 'crm'] });
      onSent(c.id);
    },
  });
  const del = useMutation({
    mutationFn: () => crm.deleteCampaign((draft as Campaign).id),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['admin', 'crm', 'campaigns'] });
      onClose();
    },
  });

  return (
    <Sheet
      open
      onClose={onClose}
      size="lg"
      title={draft ? 'Edit draft' : 'New campaign'}
      footer={
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" label="Save draft" loading={save.isPending} disabled={!valid} onClick={() => save.mutate()} />
          <Button icon={Send} label="Send…" loading={send.isPending} disabled={!valid || !preview.data?.reachable || preview.isFetching} onClick={() => send.mutate()} className="flex-1" />
          {draft ? <Button variant="danger" label="Delete" loading={del.isPending} onClick={() => del.mutate()} /> : null}
        </div>
      }
    >
      <div className="flex flex-col gap-4">
        <TextField label="Campaign name (internal)" value={name} onChange={e => setName(e.target.value)} maxLength={80} placeholder="December renewals" />
        <div>
          <Text variant="label" tone="muted" className="mb-2">Audience</Text>
          <SegmentedControl size="sm" aria-label="Audience type" value={mode} onChange={setMode} options={[{ value: 'segment', label: 'Saved segment' }, { value: 'rules', label: 'Custom rules' }]} />
          <div className="mt-3">
            {mode === 'segment' ? (
              <Select
                label="Segment"
                value={segmentId}
                onChange={setSegmentId}
                options={[{ value: '', label: 'Pick a segment…' }, ...(segments.data?.items ?? []).map(s => ({ value: s.id, label: `${s.name}${s.count != null ? ` (${s.count})` : ''}` }))]}
              />
            ) : (
              <RuleBuilder rules={rules} onChange={setRules} meta={meta} />
            )}
          </div>
          {problem ? <Text variant="footnote" tone="warning" className="mt-2">{problem}</Text> : null}
        </div>
        {audience && !problem ? <AudiencePreview preview={preview} /> : null}
        <TextField label="Title" value={title} onChange={e => setTitle(e.target.value)} maxLength={120} placeholder="Your streak misses you 💪" />
        <TextArea label="Message" value={body} onChange={e => setBody(e.target.value)} rows={4} maxLength={500} helper={`${body.length}/500`} />
        <Select label="Opens" value={screen} onChange={setScreen} options={[{ value: '', label: 'Inbox only (no link)' }, ...screens.map(s => ({ value: s.key, label: `Opens: ${s.label}` }))]} />
        <Checkbox checked={push} onChange={setPush} label="Also send as a push notification" />
        <PhonePreview title={title} body={body} push={push} />
        {save.isError || send.isError || del.isError ? (
          <Text variant="footnote" tone="danger">{adminError(save.error ?? send.error ?? del.error).message}</Text>
        ) : null}
      </div>
    </Sheet>
  );
}

function PhonePreview({ title, body, push }: { title: string; body: string; push: boolean }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {push ? (
        <div className="rounded-gm-xl bg-ink/90 p-3 text-surface">
          <div className="flex items-center gap-2 text-[11px] opacity-70"><Smartphone size={12} /> GYMMIGO · now</div>
          <div className="mt-1 text-sm font-semibold">{title || 'Title'}</div>
          <div className="line-clamp-2 text-xs opacity-80">{body || 'Message'}</div>
        </div>
      ) : null}
      <Card variant="sunken" padding="sm">
        <div className="flex items-center gap-2 text-[11px] text-ink-subtle"><Bell size={12} /> Inbox</div>
        <div className="mt-1 text-sm font-semibold text-ink">{title || 'Title'}</div>
        <div className="text-xs text-ink-muted">{body || 'Message'}</div>
      </Card>
    </div>
  );
}

function CampaignSheet({ id, onClose }: { id: string | null; onClose: () => void }) {
  const q = useQuery({
    queryKey: ['admin', 'crm', 'campaign', id],
    queryFn: () => crm.campaign(id as string),
    enabled: !!id,
    refetchInterval: d => (d.state.data?.status === 'sending' ? 2000 : false),
  });
  const c = q.data;
  const s = c?.stats;
  return (
    <Sheet open={!!id} onClose={onClose} size="lg" title={c?.name ?? 'Campaign'} eyebrow={c ? `${c.status}${c.finished_at ? ` · ${when(c.finished_at)}` : ''}` : ''}>
      {q.isError ? <Text tone="danger">{adminError(q.error).message}</Text> : null}
      {c ? (
        <div className="flex flex-col gap-4">
          <Card variant="sunken" padding="sm">
            <Text variant="bodyStrong">{c.title}</Text>
            <Text variant="footnote" tone="muted">{c.body}</Text>
            <Text variant="caption" tone="subtle" className="mt-1">{c.segment ? `Segment: ${c.segment}` : c.summary || 'Everyone'}{c.screen ? ` · opens ${c.screen}` : ''}</Text>
          </Card>
          {s ? (
            <>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <KpiCard label="Audience" value={s.audience} />
                <KpiCard label="Delivered" value={s.delivered} hint={s.queued ? `${s.queued} queued` : s.failed ? `${s.failed} failed` : undefined} />
                <KpiCard label="Push sent" value={s.pushed} hint={`${s.push_rate}%`} />
                <KpiCard label="Read" value={s.read} hint={`${s.read_rate}%`} />
              </div>
              <Meter value={s.delivered} max={Math.max(1, s.audience)} label={`${s.delivered} of ${s.audience} delivered`} />
            </>
          ) : null}
          {c.error ? <Text variant="footnote" tone="danger">{c.error}</Text> : null}
          <Panel title={`Recipients${c.recipients ? ` · ${c.recipients.length}` : ''}`}>
            {(c.recipients ?? []).map(r => (
              <div key={r.user_id} className="flex items-center justify-between gap-2 border-b border-border py-1.5 text-sm last:border-0">
                <span className="min-w-0 truncate">{r.name ?? r.phone ?? 'Unnamed'}</span>
                <span className="flex shrink-0 items-center gap-1.5">
                  <Badge label={r.status} tone={r.status === 'sent' ? 'success' : r.status === 'failed' ? 'danger' : 'neutral'} />
                  {r.pushed ? <Badge label="push" tone="info" /> : null}
                  {r.read_at ? <Badge label="read" tone="success" /> : null}
                </span>
              </div>
            ))}
            {c.recipients && !c.recipients.length ? <Text variant="footnote" tone="subtle">No recipients.</Text> : null}
          </Panel>
        </div>
      ) : null}
    </Sheet>
  );
}
