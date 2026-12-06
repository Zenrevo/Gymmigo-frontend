import { useState } from 'react';
import { Button, TextField } from '../kit';
import { handlesPatch, PROVIDERS, SOCIAL_STYLE, type SocialProvider } from '../../features/fitcard/universalCard';
import { SocialMark } from './UniversalCard';

const LABEL: Record<SocialProvider, string> = {
  instagram: 'Instagram',
  strava: 'Strava',
  youtube: 'YouTube',
  x: 'X',
  threads: 'Threads',
  facebook: 'Facebook',
  linkedin: 'LinkedIn',
};

type Handles = Partial<Record<SocialProvider, string>>;

/**
 * Accounts on other apps. One list for the whole identity: the same handles show on the Fitness Profile, the Community
 * profile and the Universal Fitness Card. Paste a username or a profile link; the server keeps only the username.
 */
export function SocialHandlesEditor({ saved, onSave, busy }: { saved: Handles; onSave: (patch: Handles) => Promise<boolean>; busy?: boolean }) {
  const [draft, setDraft] = useState<Handles>(saved);
  const [base, setBase] = useState<Handles>(saved);
  // A fresh copy from the server (after a save elsewhere) replaces the draft.
  if (saved !== base) {
    setBase(saved);
    setDraft(saved);
  }
  const patch = handlesPatch(saved, draft);
  const dirty = Object.keys(patch).length > 0;
  return (
    <div className="flex flex-col gap-3" data-testid="social-editor">
      {PROVIDERS.map(p => (
        <TextField
          key={p}
          label={
            <span className="inline-flex items-center gap-2">
              <SocialMark provider={p} size={18} /> {LABEL[p]}
            </span>
          }
          aria-label={LABEL[p]}
          placeholder={SOCIAL_STYLE[p].placeholder}
          value={draft[p] ?? ''}
          onChange={e => setDraft(d => ({ ...d, [p]: e.target.value }))}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          maxLength={120}
        />
      ))}
      <Button label="Save accounts" onClick={() => onSave(patch)} loading={busy} disabled={!dirty} fullWidth />
    </div>
  );
}
