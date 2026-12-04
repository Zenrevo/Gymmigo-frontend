import { useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Music2, Pause, Play, Upload } from 'lucide-react';
import { Badge, Button, Card, EmptyState, ErrorState, Skeleton, Text, TextField } from '../../components/kit';
import { adminGet, adminPatch, adminPost } from '../api';
import { PageTitle, Select, Toolbar } from '../ui';
import { useAdminAction } from '../useAdminAction';

type Track = {
  id: string;
  title: string;
  artist: string | null;
  category: string;
  bpm: number | null;
  duration_s: number;
  url: string;
  cover_url: string | null;
  active: boolean;
  use_count: number;
  license_note: string | null;
  created_at: string | null;
};
type Library = { items: Track[]; categories: string[] };
type Presign = { upload_url: string; url: string; content_type: string };

const LABEL: Record<string, string> = { warmup: 'Warm-up', hiit: 'HIIT', run: 'Run', lift: 'Lift', yoga: 'Yoga', cooldown: 'Cool-down', dance: 'Dance', cardio: 'Cardio' };
const AUDIO = 'audio/mpeg,audio/mp4,audio/aac,audio/x-m4a,.mp3,.m4a,.aac';
const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;

/** Browser-reported MIME for .m4a/.aac can be empty; fall back on the extension. */
function audioType(f: File): string {
  if (f.type) return f.type;
  const ext = f.name.split('.').pop()?.toLowerCase();
  return ext === 'mp3' ? 'audio/mpeg' : ext === 'aac' ? 'audio/aac' : 'audio/mp4';
}

function audioLength(f: File): Promise<number> {
  return new Promise(resolve => {
    const a = new Audio();
    const url = URL.createObjectURL(f);
    a.preload = 'metadata';
    a.onloadedmetadata = () => {
      URL.revokeObjectURL(url);
      resolve(Number.isFinite(a.duration) ? Math.round(a.duration) : 0);
    };
    a.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(0);
    };
    a.src = url;
  });
}

async function upload(f: File, type: string): Promise<string> {
  const p = await adminPost<Presign>('/community/tracks/presign', { content_type: type, size: f.size });
  const res = await fetch(p.upload_url, { method: 'PUT', headers: { 'Content-Type': p.content_type }, body: f });
  if (!res.ok) throw new Error('The upload didn’t finish. Try again.');
  return p.url;
}

/**
 * Community › Music: the royalty-free workout library members pick from on posts and stories. Upload only audio you have
 * the rights to (say where the licence comes from); switching a track off hides it from the picker but keeps it on posts.
 */
export default function Tracks() {
  const { run, busy } = useAdminAction();
  const q = useQuery({ queryKey: ['admin', 'community', 'tracks'], queryFn: () => adminGet<Library>('/community/tracks') });
  const cats = q.data?.categories ?? Object.keys(LABEL);
  const [file, setFile] = useState<File | null>(null);
  const [cover, setCover] = useState<File | null>(null);
  const [title, setTitle] = useState('');
  const [artist, setArtist] = useState('');
  const [category, setCategory] = useState('lift');
  const [bpm, setBpm] = useState('');
  const [license, setLicense] = useState('');
  const [filter, setFilter] = useState('all');
  const [playing, setPlaying] = useState<string | null>(null);
  const player = useRef<HTMLAudioElement | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  const play = (t: Track) => {
    player.current?.pause();
    if (playing === t.id) return setPlaying(null);
    const a = new Audio(t.url);
    a.onended = () => setPlaying(null);
    a.play().catch(() => setPlaying(null));
    player.current = a;
    setPlaying(t.id);
  };

  const add = async () => {
    if (!file) return;
    const ok = await run(
      'add',
      async () => {
        const duration_s = await audioLength(file);
        const url = await upload(file, audioType(file));
        const cover_url = cover ? await upload(cover, cover.type || 'image/jpeg') : undefined;
        return adminPost('/community/tracks', {
          title: title.trim(),
          artist: artist.trim() || undefined,
          category,
          bpm: bpm ? Number(bpm) : null,
          duration_s,
          url,
          cover_url,
          license_note: license.trim(),
        });
      },
      'Track added',
      ['community'],
    );
    if (ok) {
      setFile(null);
      setCover(null);
      setTitle('');
      setArtist('');
      setBpm('');
    }
  };

  const items = (q.data?.items ?? []).filter(t => filter === 'all' || t.category === filter);
  return (
    <>
      <PageTitle title="Workout music" subtitle="Royalty-free tracks members add to posts and stories. Only upload audio you have the rights to, and note where the licence comes from." />
      <Card className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <Button label={file ? 'Change audio' : 'Choose audio (MP3, M4A, AAC)'} icon={Upload} variant="secondary" onClick={() => fileInput.current?.click()} />
          {file ? <Text variant="footnote">{file.name} · {(file.size / 1048576).toFixed(1)} MB</Text> : null}
          <input
            ref={fileInput}
            type="file"
            accept={AUDIO}
            hidden
            onChange={e => {
              const f = e.target.files?.[0] ?? null;
              setFile(f);
              if (f && !title) setTitle(f.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').slice(0, 120));
              e.target.value = '';
            }}
          />
          <label className="t-footnote inline-flex cursor-pointer items-center gap-2 text-accent-text">
            {cover ? `Cover: ${cover.name}` : 'Add cover image (optional)'}
            <input type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={e => setCover(e.target.files?.[0] ?? null)} />
          </label>
        </div>
        <div className="grid gap-3 md:grid-cols-4">
          <TextField label="Title" value={title} onChange={e => setTitle(e.target.value)} maxLength={120} />
          <TextField label="Artist" optional value={artist} onChange={e => setArtist(e.target.value)} maxLength={120} />
          <Select label="Category" value={category} onChange={setCategory} options={cats.map(c => ({ value: c, label: LABEL[c] ?? c }))} />
          <TextField label="BPM" optional inputMode="numeric" value={bpm} onChange={e => setBpm(e.target.value.replace(/\D/g, '').slice(0, 3))} helper="40–220" />
        </div>
        <TextField label="Licence" value={license} onChange={e => setLicense(e.target.value)} maxLength={300} placeholder="e.g. Pixabay Content License, downloaded 4 Dec 2026" />
        <div>
          <Button label="Add track" loading={busy === 'add'} disabled={!file || !title.trim() || !license.trim() || (!!bpm && (Number(bpm) < 40 || Number(bpm) > 220))} onClick={add} />
        </div>
      </Card>

      <Toolbar>
        <Select label="Show" value={filter} onChange={setFilter} options={[{ value: 'all', label: 'All categories' }, ...cats.map(c => ({ value: c, label: LABEL[c] ?? c }))]} />
      </Toolbar>
      {q.isLoading ? (
        <Skeleton className="h-40" rounded="xl" />
      ) : q.isError ? (
        <ErrorState onRetry={() => q.refetch()} />
      ) : !items.length ? (
        <EmptyState icon={Music2} title="No tracks yet" message="Members see “Music library is empty” until you add tracks here." />
      ) : (
        <div className="flex flex-col gap-2">
          {items.map(t => (
            <Card key={t.id} padding="sm" className="flex flex-wrap items-center gap-3">
              <button type="button" onClick={() => play(t)} aria-label={playing === t.id ? `Pause ${t.title}` : `Play ${t.title}`} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-surface-sunken text-ink">
                {playing === t.id ? <Pause size={18} /> : <Play size={18} />}
              </button>
              <div className="min-w-0 flex-1">
                <Text variant="subtitle" className="truncate">
                  {t.title}
                  {t.artist ? <span className="text-ink-subtle"> · {t.artist}</span> : null}
                </Text>
                <Text variant="caption" tone="subtle" className="truncate">
                  {LABEL[t.category] ?? t.category} · {t.bpm ? `${t.bpm} BPM · ` : ''}
                  {clock(t.duration_s)} · used {t.use_count}× · {t.license_note}
                </Text>
              </div>
              <Badge label={t.active ? 'In picker' : 'Off'} tone={t.active ? 'success' : 'neutral'} />
              <Select
                label="Category"
                value={t.category}
                onChange={c => run(`cat-${t.id}`, () => adminPatch(`/community/tracks/${t.id}`, { category: c }), 'Category changed', ['community'])}
                options={cats.map(c => ({ value: c, label: LABEL[c] ?? c }))}
              />
              <Button
                size="sm"
                variant={t.active ? 'ghost' : 'secondary'}
                label={t.active ? 'Switch off' : 'Switch on'}
                loading={busy === `act-${t.id}`}
                onClick={() => run(`act-${t.id}`, () => adminPatch(`/community/tracks/${t.id}`, { active: !t.active }), t.active ? 'Hidden from the picker' : 'Back in the picker', ['community'])}
              />
            </Card>
          ))}
        </div>
      )}
    </>
  );
}
