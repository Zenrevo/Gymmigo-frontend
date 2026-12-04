import type { Post } from '../../api/community';
import type { SafetyTarget } from '../../components/community/SafetySheet';
import { createStore } from './store';

/** The Community "…" menu, the save-to-collection sheet and the mute choice, opened from any page and shown once (CommunitySheets). */
export const communitySheets = createStore<{ menu: SafetyTarget | null; save: Post | null; mute: { userId: string; name: string } | null }>({
  menu: null,
  save: null,
  mute: null,
});
