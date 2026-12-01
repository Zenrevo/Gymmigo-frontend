import api from './api';

let sent = 0;

/** Sends a crash report to the backend (admins see them in the console). Never throws; at most 10 per page load. */
export function reportError(error: unknown, extra: { fatal?: boolean; stack?: string } = {}) {
  if (sent >= 10 || import.meta.env.MODE === 'test') return;
  sent += 1;
  const e = error instanceof Error ? error : new Error(String(error));
  api.post('/app/client-errors', {
    platform: 'web',
    message: `${e.name}: ${e.message}`.slice(0, 2000),
    stack: (extra.stack || e.stack || '').slice(0, 8000) || undefined,
    route: window.location.pathname,
    app_version: import.meta.env.VITE_APP_VERSION || undefined,
    fatal: !!extra.fatal,
  }).catch(() => undefined);
}
