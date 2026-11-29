import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Package as PackageIcon, Pencil, Plus, Trash2 } from 'lucide-react';
import { Badge, Button, Card, Chip, EmptyState, ErrorState, IconButton, PageHeader, Sheet, Skeleton, Text, TextArea, TextField, confirmDialog } from '../../components/kit';
import { inr, trainer, type Package } from './api';
import { trainerKey, useTrainerAction } from './hooks';

const TYPES = [
  { value: 'single', label: 'Single', sessions: 1, days: 7 },
  { value: 'weekly', label: 'Weekly', sessions: 3, days: 7 },
  { value: 'monthly', label: 'Monthly', sessions: 12, days: 30 },
  { value: 'quarterly', label: 'Quarterly', sessions: 36, days: 90 },
  { value: 'custom', label: 'Custom', sessions: 8, days: 30 },
];
const LENGTHS = [30, 45, 60, 90];

/** Packages members can buy: sessions, length of each session, validity and price (paid in cash for now). */
export default function TrainerPackages() {
  const q = useQuery({ queryKey: [...trainerKey, 'packages'], queryFn: trainer.packages });
  const act = useTrainerAction();
  const [edit, setEdit] = useState<Package | 'new' | null>(null);
  const list = (q.data ?? []).filter(p => p.is_active !== false);
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Packages" subtitle="What members can book. Session length here sets how long each booked session is."
        actions={<Button size="sm" icon={Plus} onClick={() => setEdit('new')}>New package</Button>} />
      {q.isLoading ? <Skeleton className="h-48" /> : q.isError ? <ErrorState onRetry={() => q.refetch()} /> : !list.length ? (
        <Card padding="none">
          <EmptyState icon={PackageIcon} title="No packages yet" message="Members book you through a package, for example 12 sessions of 60 minutes over a month."
            actionLabel="Create a package" onAction={() => setEdit('new')} />
        </Card>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {list.map(p => (
            <Card key={p.id} padding="md" className="flex flex-col gap-2">
              <div className="flex items-start gap-2">
                <div className="min-w-0 flex-1">
                  <Text variant="bodyStrong">{p.name}</Text>
                  <Text variant="caption" tone="subtle">
                    {p.total_sessions} × {p.session_duration_mins} min · valid {p.validity_days} days
                  </Text>
                </div>
                {p.is_popular ? <Badge label="Popular" tone="accent" /> : null}
                <IconButton icon={Pencil} label={`Edit ${p.name}`} size={36} onClick={() => setEdit(p)} />
                <IconButton icon={Trash2} label={`Remove ${p.name}`} size={36} onClick={async () => {
                  if (await confirmDialog({ title: `Remove “${p.name}”?`, message: 'Members who already bought it keep their sessions.', confirmLabel: 'Remove', tone: 'danger' })) {
                    await act(() => trainer.deletePackage(p.id), 'Package removed');
                  }
                }} />
              </div>
              <div className="flex items-baseline gap-2">
                <Text variant="title">{inr(p.discounted_price ?? p.price)}</Text>
                {p.discounted_price && p.discounted_price < p.price ? <Text variant="caption" tone="subtle" className="line-through">{inr(p.price)}</Text> : null}
              </div>
              {p.description ? <Text variant="footnote" tone="muted">{p.description}</Text> : null}
            </Card>
          ))}
        </div>
      )}
      {edit ? <PackageSheet pkg={edit === 'new' ? null : edit} onClose={() => setEdit(null)} onSaved={() => setEdit(null)} /> : null}
    </div>
  );
}

function PackageSheet({ pkg, onClose, onSaved }: { pkg: Package | null; onClose: () => void; onSaved: () => void }) {
  const act = useTrainerAction();
  const [f, setF] = useState({
    name: pkg?.name ?? '',
    package_type: pkg?.package_type ?? 'monthly',
    total_sessions: String(pkg?.total_sessions ?? 12),
    session_duration_mins: pkg?.session_duration_mins ?? 60,
    validity_days: String(pkg?.validity_days ?? 30),
    price: pkg ? String(pkg.price) : '',
    discounted_price: pkg?.discounted_price ? String(pkg.discounted_price) : '',
    description: pkg?.description ?? '',
  });
  const [busy, setBusy] = useState(false);
  const num = (v: string) => Number(v.replace(/\D/g, '')) || 0;
  const valid = f.name.trim().length >= 2 && num(f.total_sessions) > 0 && num(f.validity_days) > 0 && num(f.price) > 0
    && (!f.discounted_price || num(f.discounted_price) <= num(f.price));
  const save = async () => {
    setBusy(true);
    const body = {
      name: f.name.trim(), package_type: f.package_type, total_sessions: num(f.total_sessions), session_duration_mins: f.session_duration_mins,
      validity_days: num(f.validity_days), price: num(f.price), discounted_price: f.discounted_price ? num(f.discounted_price) : undefined,
      description: f.description.trim() || undefined,
    };
    const ok = await act(() => (pkg ? trainer.updatePackage(pkg.id, body) : trainer.createPackage(body)), pkg ? 'Package updated' : 'Package created');
    setBusy(false);
    if (ok) onSaved();
  };
  return (
    <Sheet open onClose={onClose} eyebrow={pkg ? 'Edit package' : 'New package'} title={f.name || 'Package'}
      footer={<Button fullWidth disabled={!valid} loading={busy} onClick={save}>{pkg ? 'Save package' : 'Create package'}</Button>}>
      <div className="flex flex-col gap-4">
        <TextField label="Name" placeholder="e.g. Strength · 12 sessions" value={f.name} onChange={e => setF({ ...f, name: e.target.value })} />
        <div>
          <Text variant="label" tone="subtle" className="mb-2">Type</Text>
          <div className="flex flex-wrap gap-2">
            {TYPES.map(t => (
              <Chip key={t.value} label={t.label} selected={f.package_type === t.value}
                onClick={() => setF({ ...f, package_type: t.value, ...(pkg ? {} : { total_sessions: String(t.sessions), validity_days: String(t.days) }) })} />
            ))}
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <TextField label="Sessions" inputMode="numeric" value={f.total_sessions} onChange={e => setF({ ...f, total_sessions: e.target.value })} />
          <TextField label="Valid for (days)" inputMode="numeric" value={f.validity_days} onChange={e => setF({ ...f, validity_days: e.target.value })} />
        </div>
        <div>
          <Text variant="label" tone="subtle" className="mb-2">Each session</Text>
          <div className="flex flex-wrap gap-2">{LENGTHS.map(m => <Chip key={m} label={`${m} min`} selected={f.session_duration_mins === m} onClick={() => setF({ ...f, session_duration_mins: m })} />)}</div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <TextField label="Price (₹)" inputMode="numeric" value={f.price} onChange={e => setF({ ...f, price: e.target.value })} />
          <TextField label="Offer price (₹)" optional inputMode="numeric" value={f.discounted_price} onChange={e => setF({ ...f, discounted_price: e.target.value })}
            error={f.discounted_price && num(f.discounted_price) > num(f.price) ? 'Must be below the price' : undefined} />
        </div>
        <TextArea label="What's included" optional rows={3} value={f.description} onChange={e => setF({ ...f, description: e.target.value })} />
      </div>
    </Sheet>
  );
}
