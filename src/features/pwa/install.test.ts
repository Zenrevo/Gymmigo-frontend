import { describe, expect, it } from 'vitest';
import { detectPlatform, isStandalone, shouldShowInstall } from './install';

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
const IPAD = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15';
const ANDROID = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Mobile Safari/537.36';

describe('install banner', () => {
  it('tells iPhone, iPad, Android and desktop apart', () => {
    expect(detectPlatform(IPHONE)).toBe('ios');
    expect(detectPlatform(IPAD, 5)).toBe('ios');
    expect(detectPlatform(IPAD, 0)).toBe('other');
    expect(detectPlatform(ANDROID)).toBe('android');
  });
  it('knows when it already runs from the Home Screen', () => {
    expect(isStandalone({ navigator: { standalone: true } })).toBe(true);
    expect(isStandalone({ navigator: {}, matchMedia: () => ({ matches: true }) })).toBe(true);
    expect(isStandalone({ navigator: {}, matchMedia: () => ({ matches: false }) })).toBe(false);
  });
  it('shows on phones only, never once installed, and waits two weeks after a close', () => {
    const now = Date.now();
    expect(shouldShowInstall({ platform: 'ios', standalone: false, dismissedAt: null })).toBe(true);
    expect(shouldShowInstall({ platform: 'ios', standalone: true, dismissedAt: null })).toBe(false);
    expect(shouldShowInstall({ platform: 'other', standalone: false, dismissedAt: null })).toBe(false);
    expect(shouldShowInstall({ platform: 'android', standalone: false, dismissedAt: now - 86400e3, now })).toBe(false);
    expect(shouldShowInstall({ platform: 'android', standalone: false, dismissedAt: now - 15 * 86400e3, now })).toBe(true);
  });
});
