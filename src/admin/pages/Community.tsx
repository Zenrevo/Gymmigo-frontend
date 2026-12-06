import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Badge, Button, Card, EmptyState, ErrorState, SegmentedControl, Skeleton, StatTile, Text, TextField } from '../../components/kit';
import { adminGet, adminPost } from '../api';
import { when } from '../format';
import { Field, PageTitle, PromptDialog, Select, Toolbar } from '../ui';
import { useAdminAction } from '../useAdminAction';

type Overview = { posts_24h: number; posters_7d: number; open_reports: number; hidden: number; upcoming_events: number; active_challenges: number };
type Report = {
  target_type: 'post' | 'comment' | 'story' | 'event' | 'challenge' | 'user';
  target_id: string;
  reports: number;
  last_at: string | null;
  reasons: string[];
  notes: string[];
  preview: { title: string; media?: { url: string; type: string }[]; kind?: string; author_id?: string; author_name?: string; hidden: boolean; hidden_reason?: string | null; deleted?: boolean; missing?: boolean };
};
type OfficialChallenge = { id: string; title: string; metric: string; unit: string; target: number; starts_on: string; ends_on: string; state: string; participants: number; completed: number; hidden: boolean };

const METRICS = [
  { value: 'steps', label: 'Steps' },
  { value: 'checkins', label: 'Gym check-ins' },
  { value: 'workouts', label: 'Workout days' },
  { value: 'active_minutes', label: 'Active minutes' },
  { value: 'distance_km', label: 'Distance (km)' },
  { value: 'logs', label: 'Logs' },
  { value: 'custom', label: 'Daily tick' },
] as const;
type MetricValue = (typeof METRICS)[number]['value'];
const day = (d: Date) => d.toISOString().slice(0, 10);

/** Community: reports queue (hide / restore / dismiss, audited) and official Gymmigo challenges. */
export default function Community() {
  const [status, setStatus] = useState<'open' | 'actioned' | 'dismissed'>('open');
  const [acting, setActing] = useState<{ r: Report; op: 'hide' | 'restore' | 'dismiss' } | null>(null);
  const { run, busy } = useAdminAction();
  const overview = useQuery({ queryKey: ['admin', 'community', 'overview'], queryFn: () => adminGet<Overview>('/community/overview') });
  const reports = useQuery({ queryKey: ['admin', 'community', 'reports', status], queryFn: () => adminGet<{ items: Report[] }>('/community/reports', { status }) });
  const challenges = useQuery({ queryKey: ['admin', 'community', 'challenges'], queryFn: () => adminGet<{ items: OfficialChallenge[] }>('/community/challenges') });
  const [title, setTitle] = useState('');
  const [metric, setMetric] = useState<MetricValue>('steps');
  const [target, setTarget] = useState('50000');
  const [ends, setEnds] = useState(() => day(new Date(Date.now() + 6 * 86400000)));
  const o = overview.data;

  return (
    <>
      <PageTitle
        title="Community"
        subtitle="Reports from members (posts, comments, stories, events, challenges, people), hidden content and official challenges. Three reports hide an item until you review it."
        actions={<Button label="Workout music" variant="secondary" size="sm" to="/admin/community/music" />}
      />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-6">
        <StatTile label="Posts (24 h)" value={o ? String(o.posts_24h) : '–'} />
        <StatTile label="Posters (7 d)" value={o ? String(o.posters_7d) : '–'} />
        <StatTile label="Open reports" value={o ? String(o.open_reports) : '–'} />
        <StatTile label="Hidden posts" value={o ? String(o.hidden) : '–'} />
        <StatTile label="Upcoming events" value={o ? String(o.upcoming_events) : '–'} />
        <StatTile label="Live challenges" value={o ? String(o.active_challenges) : '–'} />
      </div>

      <h2 className="t-title mt-8 text-ink">Reports</h2>
      <Toolbar>
        <SegmentedControl
          aria-label="Report status"
          size="sm"
          value={status}
          onChange={setStatus}
          options={[
            { value: 'open', label: 'Open' },
            { value: 'actioned', label: 'Hidden' },
            { value: 'dismissed', label: 'Dismissed' },
          ]}
        />
      </Toolbar>
      {reports.isLoading ? (
        <Skeleton className="h-48" rounded="xl" />
      ) : reports.isError || !reports.data ? (
        <ErrorState onRetry={() => reports.refetch()} />
      ) : !reports.data.items.length ? (
        <EmptyState title={status === 'open' ? 'Nothing to review' : 'Nothing here'} message={status === 'open' ? 'New reports show up here.' : undefined} />
      ) : (
        <div className="flex flex-col gap-3">
          {reports.data.items.map(r => (
            <Card key={`${r.target_type}-${r.target_id}`}>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <Text variant="label" tone="subtle">
                    {r.target_type === 'story' ? 'story (24 h)' : r.target_type}
                    {r.preview.kind ? ` · ${r.preview.kind}` : ''} · {r.preview.author_name ?? '—'}
                  </Text>
                  <Text variant="caption" tone="subtle">Last report {r.last_at ? when(r.last_at) : '—'}</Text>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <Badge label={`Reported ${r.reports}×`} tone="danger" />
                  {r.preview.hidden ? <Badge label={r.preview.hidden_reason === 'moderator' ? 'Hidden by team' : 'Auto-hidden'} tone="warning" /> : null}
                  {r.preview.deleted ? <Badge label="Deleted by author" /> : null}
                </div>
              </div>
              <Text className="mt-2 whitespace-pre-line">{r.preview.title || '(no text)'}</Text>
              {r.preview.media?.length ? (
                <div className="mt-2 flex gap-2 overflow-x-auto">
                  {r.preview.media.map(m =>
                    m.type === 'video' ? (
                      <video key={m.url} src={m.url} controls muted playsInline className="h-28 rounded-gm-md" />
                    ) : (
                      <img key={m.url} src={m.url} alt="" className="h-28 w-28 rounded-gm-md object-cover" />
                    ),
                  )}
                </div>
              ) : null}
              <Text variant="footnote" tone="muted" className="mt-2">
                Reasons: {r.reasons.join(', ').replace(/_/g, ' ')}
                {r.notes.length ? ` · “${r.notes.join('” “')}”` : ''}
              </Text>
              {status === 'open' && !r.preview.missing ? (
                <div className="mt-3 flex flex-wrap gap-2">
                  {r.target_type !== 'user' ? (
                    r.preview.hidden ? (
                      <>
                        <Button size="sm" variant="danger" label="Keep hidden" onClick={() => setActing({ r, op: 'hide' })} />
                        <Button size="sm" variant="secondary" label="Restore" onClick={() => setActing({ r, op: 'restore' })} />
                      </>
                    ) : (
                      <Button size="sm" variant="danger" label="Hide" onClick={() => setActing({ r, op: 'hide' })} />
                    )
                  ) : null}
                  <Button size="sm" variant="ghost" label="Dismiss" onClick={() => setActing({ r, op: 'dismiss' })} />
                  {r.preview.author_id ? <Button size="sm" variant="ghost" label="Open member" to={`/admin/users/${r.preview.author_id}`} /> : null}
                </div>
              ) : status === 'actioned' && r.target_type !== 'user' ? (
                <div className="mt-3">
                  <Button size="sm" variant="secondary" label="Restore" onClick={() => setActing({ r, op: 'restore' })} />
                </div>
              ) : null}
            </Card>
          ))}
        </div>
      )}

      <h2 className="t-title mt-8 text-ink">Official challenges</h2>
      <Card className="flex flex-col gap-3">
        <Text variant="footnote" tone="muted">
          Shown first to every member with the Official badge. Progress fills itself; finishers get 20 Migo Coins.
        </Text>
        <div className="grid gap-3 md:grid-cols-4">
          <TextField label="Title" value={title} onChange={e => setTitle(e.target.value)} placeholder="10k steps × 5 days" />
          <Select label="Counts" value={metric} onChange={setMetric} options={METRICS.map(m => ({ value: m.value, label: m.label }))} />
          <TextField label="Target" inputMode="decimal" value={target} onChange={e => setTarget(e.target.value.replace(/[^\d.]/g, ''))} />
          <Field label="Ends">
            <input type="date" value={ends} min={day(new Date())} onChange={e => setEnds(e.target.value)} className="t-body h-11 rounded-gm-md border border-border bg-surface px-3 text-ink" />
          </Field>
        </div>
        <div>
          <Button
            label="Create official challenge"
            loading={busy === 'create'}
            disabled={title.trim().length < 3 || !target}
            onClick={async () => {
              if (await run('create', () => adminPost('/community/challenges', { title: title.trim(), metric, target: Number(target), ends_on: ends }), 'Challenge created', ['community'])) setTitle('');
            }}
          />
        </div>
      </Card>
      <div className="mt-3 flex flex-col gap-2">
        {challenges.data?.items.map(c => (
          <Card key={c.id} padding="sm" className="flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0">
              <Text variant="subtitle">{c.title}</Text>
              <Text variant="caption" tone="subtle">
                {c.target} {c.unit} · {c.starts_on} → {c.ends_on}
              </Text>
            </div>
            <div className="flex gap-1.5">
              <Badge label={c.state} tone={c.state === 'live' ? 'success' : 'neutral'} />
              <Badge label={`${c.participants} in · ${c.completed} done`} />
            </div>
          </Card>
        ))}
      </div>

      <PromptDialog
        open={!!acting}
        tone={acting?.op === 'restore' || acting?.op === 'dismiss' ? 'default' : 'danger'}
        title={acting?.op === 'hide' ? 'Hide this for everyone?' : acting?.op === 'restore' ? 'Restore this?' : 'Dismiss these reports?'}
        message={acting?.op === 'hide' ? 'It stops showing anywhere in Community. The author is not told.' : acting?.op === 'restore' ? 'It shows again and the reports are closed.' : 'It stays as it is and the reports are closed.'}
        label="Note for the audit log"
        required={false}
        multiline={false}
        confirmLabel={acting?.op === 'hide' ? 'Hide' : acting?.op === 'restore' ? 'Restore' : 'Dismiss'}
        onCancel={() => setActing(null)}
        onConfirm={async reason => {
          if (!acting) return;
          const { r, op } = acting;
          if (await run(op, () => adminPost(`/community/reports/${r.target_type}/${r.target_id}/${op}`, { reason }), op === 'hide' ? 'Hidden' : op === 'restore' ? 'Restored' : 'Dismissed', ['community'])) setActing(null);
        }}
      />
    </>
  );
}
