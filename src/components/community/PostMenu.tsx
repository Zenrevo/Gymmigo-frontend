import { useState } from 'react';
import { Bookmark, Check } from 'lucide-react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { communityApi, type Post } from '../../api/community';
import { communityKeys, useCommunityAction, usePostTools } from '../../features/community/hooks';
import { communitySheets } from '../../features/community/sheets';
import { getApiErrorMessage } from '../../utils/api';
import { Button, Sheet, Text, TextField, useToast } from '../kit';
import { SafetySheet } from './SafetySheet';

/** Pick a collection (or make one) to save a post into. */
function SaveSheet({ post, onClose }: { post: Post | null; onClose: () => void }) {
  const tools = usePostTools();
  const qc = useQueryClient();
  const toast = useToast();
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const cols = useQuery({ queryKey: communityKeys.collections, queryFn: communityApi.collections, enabled: !!post });
  const pick = async (collectionId: string | null, label?: string) => {
    if (!post) return;
    onClose();
    await tools.save(post, collectionId);
    toast({ tone: 'success', title: 'Saved', message: collectionId ? `In ${label ?? cols.data?.items.find(c => c.id === collectionId)?.name ?? 'your collection'}.` : 'In All saved.' });
  };
  const add = async () => {
    const n = name.trim();
    if (!n || !post) return;
    setBusy(true);
    try {
      const c = await communityApi.createCollection(n);
      setName('');
      qc.invalidateQueries({ queryKey: communityKeys.collections });
      await pick(c.id, c.name);
    } catch (e) {
      toast({ tone: 'error', title: 'Couldn’t create it', message: getApiErrorMessage(e) });
    } finally {
      setBusy(false);
    }
  };
  if (!post) return null;
  return (
    <Sheet open onClose={onClose} title="Save to">
      <div className="flex flex-col gap-1">
        <CollectionRow title="All saved" count={cols.data?.all.count} cover={cols.data?.all.cover_url} selected={!!post.saved_by_me && !post.collection_id} onClick={() => pick(null)} />
        {cols.data?.items.map(c => (
          <CollectionRow key={c.id} title={c.name} count={c.count} cover={c.cover_url} selected={post.collection_id === c.id} onClick={() => pick(c.id)} />
        ))}
        <div className="mt-3 flex items-end gap-2">
          <div className="flex-1">
            <TextField label="New collection" placeholder="e.g. Leg day ideas" value={name} onChange={e => setName(e.target.value)} maxLength={40} />
          </div>
          <Button label="Add" onClick={add} loading={busy} disabled={!name.trim()} />
        </div>
        <Text variant="caption" tone="subtle" className="mt-2">
          Collections are private. Only you can see them.
        </Text>
      </div>
    </Sheet>
  );
}

export function CollectionRow({ title, count, cover, selected, onClick }: { title: string; count?: number; cover?: string | null; selected?: boolean; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={!!selected} className="flex items-center gap-3 rounded-gm-md px-1 py-2 text-left hover:bg-surface-sunken">
      <span className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-gm-md bg-surface-sunken">
        {cover ? <img src={cover} alt="" className="h-full w-full object-cover" /> : <Bookmark size={18} className="text-ink-subtle" aria-hidden />}
      </span>
      <span className="min-w-0 flex-1">
        <span className="t-subtitle block truncate text-ink">{title}</span>
        {count != null ? <span className="t-caption block text-ink-subtle">{count} saved</span> : null}
      </span>
      {selected ? <Check size={18} className="text-accent" aria-label="Selected" /> : null}
    </button>
  );
}

/** Mute posts only, or posts and stories. */
function MuteSheet({ who, onClose }: { who: { userId: string; name: string } | null; onClose: () => void }) {
  const run = useCommunityAction();
  if (!who) return null;
  const mute = (stories: boolean) => {
    onClose();
    void run(() => communityApi.mute(who.userId, true, stories), { title: stories ? 'Muted' : 'Posts muted', message: 'Unmute any time from their profile.' });
  };
  return (
    <Sheet open onClose={onClose} title={`Mute ${who.name}?`}>
      <div className="flex flex-col gap-3">
        <Text tone="muted">You’ll still follow them, and they won’t know.</Text>
        <Button label="Mute posts" variant="secondary" fullWidth onClick={() => mute(false)} />
        <Button label="Mute posts and stories" fullWidth onClick={() => mute(true)} />
      </div>
    </Sheet>
  );
}

/** Mounted once (App) so any page can open these. */
export default function CommunitySheets() {
  const menu = communitySheets.use(s => s.menu);
  const save = communitySheets.use(s => s.save);
  const mute = communitySheets.use(s => s.mute);
  return (
    <>
      <SafetySheet target={menu} onClose={() => communitySheets.set({ menu: null })} />
      <SaveSheet post={save} onClose={() => communitySheets.set({ save: null })} />
      <MuteSheet who={mute} onClose={() => communitySheets.set({ mute: null })} />
    </>
  );
}
