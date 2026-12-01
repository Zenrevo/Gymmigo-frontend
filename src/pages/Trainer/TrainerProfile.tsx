import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Award, Building2, ExternalLink, Plus, Trash2 } from 'lucide-react';
import ImageUpload from '../../components/ImageUpload';
import { Avatar, Badge, Button, Card, Chip, EmptyState, ErrorState, IconButton, PageHeader, SectionHeader, Sheet, Skeleton, Text, TextArea, TextField, Toggle, confirmDialog } from '../../components/kit';
import { profileApi } from '../../api/profile';
import { PayoutCard } from '../../payments/PayoutCard';
import { inr, trainer, type Invitation } from './api';
import { VerificationBanner, VerifiedTag } from './shared';
import { trainerKey, useTrainerAction } from './hooks';

const LEVELS = [
  { value: 'beginner', label: 'New coach' },
  { value: 'intermediate', label: 'Intermediate' },
  { value: 'advanced', label: 'Advanced' },
  { value: 'expert', label: 'Expert' },
];
const num = (v: string) => (v.trim() === '' ? undefined : Number(v.replace(/\D/g, '')) || 0);

/** What members see on your public profile, how you train, certificates, photos and gym invitations. */
export default function TrainerProfile() {
  const full = useQuery({ queryKey: [...trainerKey, 'full'], queryFn: trainer.full });
  const dash = useQuery({ queryKey: [...trainerKey, 'dashboard'], queryFn: trainer.dashboard });
  const me = useQuery({ queryKey: ['profile', 'me'], queryFn: profileApi.me });
  const p = (full.data?.profile ?? {}) as Record<string, unknown>;
  const status = dash.data?.stats?.verification_status;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Trainer profile" subtitle="What members see before they book you."
        actions={typeof p.id === 'string' ? <Button size="sm" variant="secondary" icon={ExternalLink} to={`/app/trainers/${p.id}`}>View public profile</Button> : null} />
      <VerificationBanner stats={dash.data?.stats} />
      {full.isLoading || me.isLoading ? <Skeleton className="h-72" /> : full.isError ? <ErrorState onRetry={() => full.refetch()} /> : (
        <>
          <AboutCard p={p} bio={String((me.data as Record<string, unknown> | undefined)?.bio ?? '')} status={status} />
          <WaysCard p={p} />
          <PayoutCard />
          <Certifications />
          <Gallery />
          <Invitations />
        </>
      )}
    </div>
  );
}

function AboutCard({ p, bio: initialBio, status }: { p: Record<string, unknown>; bio: string; status?: string | null }) {
  const act = useTrainerAction();
  const [bio, setBio] = useState(initialBio);
  const [years, setYears] = useState(p.experience_years != null ? String(p.experience_years) : '');
  const [level, setLevel] = useState(String(p.experience_level ?? ''));
  const [single, setSingle] = useState(p.single_session_charges != null ? String(p.single_session_charges) : '');
  const [monthly, setMonthly] = useState(p.monthly_charges != null ? String(p.monthly_charges) : '');
  const [length, setLength] = useState(Number(p.session_duration_mins ?? 60));
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true);
    await act(async () => {
      await trainer.setBio(bio.trim());
      await trainer.setProfessional({ experience_years: num(years), experience_level: level || undefined });
      await trainer.setPricing({ single_session_charges: num(single), monthly_charges: num(monthly), session_duration_mins: length });
    }, 'Profile saved');
    setBusy(false);
  };
  return (
    <Card padding="lg" className="flex flex-col gap-4">
      <div className="flex items-center gap-2">
        <SectionHeader label="About you" />
        <VerifiedTag status={status} />
      </div>
      <TextArea label="Bio" rows={4} placeholder="How you coach, who you help, results you're proud of." value={bio} onChange={e => setBio(e.target.value)} />
      <div className="grid gap-3 sm:grid-cols-2">
        <TextField label="Years of experience" inputMode="numeric" value={years} onChange={e => setYears(e.target.value)} />
        <div>
          <Text variant="label" tone="subtle" className="mb-2">Level</Text>
          <div className="flex flex-wrap gap-2">{LEVELS.map(l => <Chip key={l.value} label={l.label} selected={level === l.value} onClick={() => setLevel(l.value)} />)}</div>
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <TextField label="Single session (₹)" inputMode="numeric" value={single} onChange={e => setSingle(e.target.value)} helper={single ? inr(Number(single)) : 'Price for one session without a package'} />
        <TextField label="Monthly (₹)" optional inputMode="numeric" value={monthly} onChange={e => setMonthly(e.target.value)} />
        <div>
          <Text variant="label" tone="subtle" className="mb-2">Single session length</Text>
          <div className="flex flex-wrap gap-2">{[30, 45, 60, 90].map(m => <Chip key={m} label={`${m} min`} selected={length === m} onClick={() => setLength(m)} />)}</div>
        </div>
      </div>
      <Button className="self-end" loading={busy} onClick={save}>Save</Button>
    </Card>
  );
}

function WaysCard({ p }: { p: Record<string, unknown> }) {
  const act = useTrainerAction();
  const flag = (key: 'is_available_online' | 'is_available_offline' | 'accepts_home_visits', label: string, help: string) => (
    <div className="flex items-center gap-3 py-2">
      <div className="min-w-0 flex-1">
        <Text variant="body">{label}</Text>
        <Text variant="caption" tone="subtle">{help}</Text>
      </div>
      <Toggle label={label} checked={!!p[key]} onChange={v => act(() => trainer.setFlags({ [key]: v }), 'Saved')} />
    </div>
  );
  return (
    <Card padding="lg">
      <SectionHeader label="How you train" />
      <div className="mt-2 divide-y divide-line">
        {flag('is_available_offline', 'At the gym', 'Sessions at your gym or a gym the client chooses')}
        {flag('is_available_online', 'Online', 'Video sessions')}
        {flag('accepts_home_visits', 'Home visits', 'You travel to the client')}
      </div>
    </Card>
  );
}

function Certifications() {
  const q = useQuery({ queryKey: [...trainerKey, 'certifications'], queryFn: trainer.certifications });
  const act = useTrainerAction();
  const [open, setOpen] = useState(false);
  return (
    <Card padding="lg">
      <div className="flex items-center gap-2">
        <SectionHeader label="Certificates" className="flex-1" />
        <Button size="sm" variant="secondary" icon={Plus} onClick={() => setOpen(true)}>Add</Button>
      </div>
      <Text variant="footnote" tone="muted">Gymmigo checks these before verifying you.</Text>
      {!(q.data ?? []).length ? (
        <EmptyState compact icon={Award} title="No certificates yet" message="Add your fitness certifications with a photo or PDF link." />
      ) : (
        <div className="mt-3 divide-y divide-line">
          {(q.data ?? []).map(c => (
            <div key={c.id} className="flex items-center gap-3 py-3">
              <Award size={18} className="shrink-0 text-accent-text" aria-hidden />
              <div className="min-w-0 flex-1">
                <Text variant="body">{c.name}</Text>
                <Text variant="caption" tone="subtle">{[c.issued_by, c.issue_year].filter(Boolean).join(' · ')}</Text>
              </div>
              {c.is_verified ? <Badge label="Checked" tone="success" /> : null}
              {c.certificate_url ? <Button size="sm" variant="ghost" href={c.certificate_url} target="_blank">View</Button> : null}
              <IconButton icon={Trash2} label={`Remove ${c.name}`} size={36} onClick={async () => {
                if (await confirmDialog({ title: `Remove ${c.name}?`, confirmLabel: 'Remove', tone: 'danger' })) await act(() => trainer.deleteCertification(c.id), 'Certificate removed');
              }} />
            </div>
          ))}
        </div>
      )}
      {open ? <CertificationSheet onClose={() => setOpen(false)} /> : null}
    </Card>
  );
}

function CertificationSheet({ onClose }: { onClose: () => void }) {
  const act = useTrainerAction();
  const [f, setF] = useState({ name: '', issued_by: '', issue_year: '', certificate_url: '' });
  const [busy, setBusy] = useState(false);
  const valid = f.name.trim().length >= 2 && f.issued_by.trim().length >= 2;
  return (
    <Sheet open onClose={onClose} eyebrow="Add certificate" title={f.name || 'Certificate'}
      footer={<Button fullWidth disabled={!valid} loading={busy} onClick={async () => {
        setBusy(true);
        const ok = await act(() => trainer.addCertification({ name: f.name.trim(), issued_by: f.issued_by.trim(), issue_year: num(f.issue_year), certificate_url: f.certificate_url || undefined }), 'Certificate added');
        setBusy(false);
        if (ok) onClose();
      }}>Add certificate</Button>}>
      <div className="flex flex-col gap-4">
        <TextField label="Certificate" placeholder="e.g. ACE Personal Trainer" value={f.name} onChange={e => setF({ ...f, name: e.target.value })} />
        <TextField label="Issued by" placeholder="e.g. American Council on Exercise" value={f.issued_by} onChange={e => setF({ ...f, issued_by: e.target.value })} />
        <TextField label="Year" optional inputMode="numeric" value={f.issue_year} onChange={e => setF({ ...f, issue_year: e.target.value })} />
        <ImageUpload label="Photo of the certificate" onUploadComplete={url => setF(x => ({ ...x, certificate_url: url }))} />
      </div>
    </Sheet>
  );
}

function Gallery() {
  const q = useQuery({ queryKey: [...trainerKey, 'gallery'], queryFn: trainer.gallery });
  const act = useTrainerAction();
  const [key, setKey] = useState(0);
  const imgs = q.data ?? [];
  return (
    <Card padding="lg">
      <SectionHeader label="Photos" />
      <Text variant="footnote" tone="muted">Training shots and client results (with their permission). Shown on your public profile.</Text>
      <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {imgs.map(i => (
          <div key={i.id} className="group relative overflow-hidden rounded-gm-md border border-border">
            <img src={i.image_url} alt={i.caption ?? 'Gallery photo'} className="aspect-square w-full object-cover" loading="lazy" />
            <IconButton icon={Trash2} label="Remove photo" size={32} className="absolute right-2 top-2"
              onClick={async () => { if (await confirmDialog({ title: 'Remove this photo?', confirmLabel: 'Remove', tone: 'danger' })) await act(() => trainer.deleteGallery(i.id), 'Photo removed'); }} />
          </div>
        ))}
        {imgs.length < 12 ? (
          <ImageUpload key={key} label="Add photo" aspectRatio="square"
            onUploadComplete={async url => { if (url && (await act(() => trainer.addGallery(url), 'Photo added'))) setKey(k => k + 1); }} />
        ) : null}
      </div>
    </Card>
  );
}

function Invitations() {
  const q = useQuery({ queryKey: [...trainerKey, 'invitations'], queryFn: trainer.invitations });
  const act = useTrainerAction();
  const list = q.data ?? [];
  if (!list.length) return null;
  const terms = (i: Invitation) => [i.commission_pct != null ? `${i.commission_pct}% commission` : null, i.monthly_fee ? `${inr(i.monthly_fee)}/month` : null].filter(Boolean).join(' · ');
  return (
    <Card padding="lg">
      <SectionHeader label="Gyms" />
      <div className="mt-2 divide-y divide-line">
        {list.map(i => (
          <div key={i.affiliation_id} className="flex flex-wrap items-center gap-3 py-3">
            {i.gym_logo ? <Avatar name={i.gym_name} src={i.gym_logo} size={40} /> : <Building2 size={24} className="text-ink-subtle" aria-hidden />}
            <div className="min-w-0 flex-1">
              <Text variant="bodyStrong">{i.gym_name}</Text>
              <Text variant="caption" tone="subtle">{terms(i) || 'Coach at this gym'}</Text>
              {i.message && i.status === 'pending' ? <Text variant="footnote" tone="muted">“{i.message}”</Text> : null}
            </div>
            {i.status === 'pending' ? (
              <div className="flex gap-2">
                <Button size="sm" onClick={() => act(() => trainer.respondInvitation(i.affiliation_id, true), `You joined ${i.gym_name}`)}>Accept</Button>
                <Button size="sm" variant="secondary" onClick={() => act(() => trainer.respondInvitation(i.affiliation_id, false), 'Invitation declined')}>Decline</Button>
              </div>
            ) : (
              <Badge label={i.status === 'active' ? 'Coaching here' : i.status} tone={i.status === 'active' ? 'success' : 'neutral'} />
            )}
          </div>
        ))}
      </div>
    </Card>
  );
}
