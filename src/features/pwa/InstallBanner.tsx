import { useState } from 'react';
import { Share, SquarePlus, X } from 'lucide-react';
import { useLocation } from 'react-router-dom';
import { PLAY_STORE_URL } from '../share/storeLinks';
import { detectPlatform, isStandalone, readDismissed, shouldShowInstall, writeDismissed, type Platform } from './install';

/**
 * Phones only, on member Home. iPhone: how to add Gymmigo to the Home Screen (it then opens full-screen like an app).
 * Android: a link to the Play Store app. Hidden once installed or for two weeks after closing.
 */
export function InstallBanner() {
  const { pathname } = useLocation();
  const [platform, setPlatform] = useState<Platform | null>(() => {
    if (typeof window === 'undefined') return null; // prerender
    const p = detectPlatform(navigator.userAgent, navigator.maxTouchPoints);
    return shouldShowInstall({ platform: p, standalone: isStandalone(window), dismissedAt: readDismissed() }) ? p : null;
  });
  if (!platform || pathname !== '/app/dashboard') return null;
  const close = () => {
    writeDismissed();
    setPlatform(null);
  };
  return (
    <div role="region" aria-label="Install Gymmigo" className="mb-4 flex items-start gap-3 rounded-gm-xl border border-border bg-surface p-3 md:hidden">
      <img src="/apple-touch-icon.png" alt="" className="h-10 w-10 shrink-0 rounded-gm-md" />
      <div className="min-w-0 flex-1">
        <p className="t-subtitle text-ink">{platform === 'ios' ? 'Add Gymmigo to your Home Screen' : 'Get the Gymmigo app'}</p>
        {platform === 'ios' ? (
          <p className="t-caption mt-0.5 text-ink-muted">
            Tap <Share size={13} className="inline -translate-y-px" aria-label="Share" /> then <span className="whitespace-nowrap font-semibold">Add to Home Screen <SquarePlus size={13} className="inline -translate-y-px" aria-hidden /></span>. It opens full-screen, like an app.
          </p>
        ) : (
          <a href={PLAY_STORE_URL} target="_blank" rel="noreferrer" onClick={close} className="t-button-sm mt-2 inline-flex h-9 items-center rounded-gm-sm bg-accent px-3 text-white">
            Open Play Store
          </a>
        )}
      </div>
      <button type="button" onClick={close} aria-label="Close" className="-m-1 flex h-11 w-11 shrink-0 items-center justify-center text-ink-subtle">
        <X size={18} />
      </button>
    </div>
  );
}
