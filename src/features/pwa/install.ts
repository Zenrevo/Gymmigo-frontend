import { safeStorage } from '../today/store';

export const INSTALL_KEY = 'gymmigo_install_banner';

export type Platform = 'ios' | 'android' | 'other';

/** Which install prompt suits this browser. iPhones use the site as their app (no iOS app yet). */
export function detectPlatform(ua: string, maxTouchPoints = 0): Platform {
  if (/iPhone|iPad|iPod/i.test(ua)) return 'ios';
  if (/Macintosh/i.test(ua) && maxTouchPoints > 1) return 'ios'; // iPadOS reports as a Mac
  if (/Android/i.test(ua)) return 'android';
  return 'other';
}

export function isStandalone(win: { matchMedia?: (q: string) => { matches: boolean }; navigator?: unknown }): boolean {
  const nav = win.navigator as { standalone?: boolean } | undefined;
  return nav?.standalone === true || !!win.matchMedia?.('(display-mode: standalone)').matches;
}

/** Show at most once a fortnight after a dismiss, never once installed, never on desktop. */
export function shouldShowInstall(opts: { platform: Platform; standalone: boolean; dismissedAt: number | null; now?: number }): boolean {
  if (opts.standalone || opts.platform === 'other') return false;
  if (opts.dismissedAt && (opts.now ?? Date.now()) - opts.dismissedAt < 14 * 24 * 3600 * 1000) return false;
  return true;
}

export const readDismissed = (): number | null => {
  const v = Number(safeStorage.get(INSTALL_KEY));
  return Number.isFinite(v) && v > 0 ? v : null;
};
export const writeDismissed = () => safeStorage.set(INSTALL_KEY, String(Date.now()));
