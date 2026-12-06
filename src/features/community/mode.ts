import { safeStorage } from '../today/store';

/** Fitness (the normal site) or Community (its own navigation under /app/community). Remembered per browser. */
export type AppMode = 'fitness' | 'community';
const KEY = 'gymmigo_app_mode';

export const isCommunityPath = (path: string) => path === '/app/community' || path.startsWith('/app/community/');
export const hasCommunity = (role: string | null | undefined) => role === 'user' || role === 'trainer';
export const lastMode = (): AppMode => (safeStorage.get(KEY) === 'community' ? 'community' : 'fitness');
export const rememberMode = (m: AppMode) => safeStorage.set(KEY, m);
