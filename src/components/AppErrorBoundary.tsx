import { Component, type ErrorInfo, type ReactNode } from 'react';
import { ErrorState } from './kit';
import { reportError } from '../utils/reportError';

type Props = { children: ReactNode; resetKey?: string; fullScreen?: boolean };
type State = { error: Error | null };

const RELOAD_FLAG = 'gm_chunk_reload';

/** A new deploy replaced the code-split files this tab still points at. */
function isChunkError(e: Error) {
  return /Loading chunk|dynamically imported module|Importing a module script failed|ChunkLoadError/i.test(`${e.name} ${e.message}`);
}

/**
 * Catches render errors so one broken page doesn't blank the whole app. After a deploy, a stale tab that
 * fails to load a page's code reloads once to pick up the new files. `resetKey` (the URL path) clears the
 * error when the user navigates elsewhere.
 */
export default class AppErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    if (isChunkError(error)) {
      let reloaded = false;
      try { reloaded = sessionStorage.getItem(RELOAD_FLAG) === '1'; sessionStorage.setItem(RELOAD_FLAG, '1'); } catch { /* storage blocked */ }
      if (!reloaded) window.location.reload();
      return;
    }
    console.error('Page crashed', error, info.componentStack);
    reportError(error, { fatal: true, stack: `${error.stack ?? ''}\n${info.componentStack ?? ''}` });
  }

  componentDidUpdate(prev: Props) {
    if (this.state.error && prev.resetKey !== this.props.resetKey) this.setState({ error: null });
  }

  render() {
    if (!this.state.error) return this.props.children;
    const chunk = isChunkError(this.state.error);
    return (
      <div className={this.props.fullScreen ? 'flex min-h-screen items-center justify-center bg-surface px-4' : 'px-4'}>
        <ErrorState
          title={chunk ? 'Gymmigo was updated' : 'This page hit a problem'}
          message={chunk ? 'Reload to get the latest version.' : 'Try again. If it keeps happening, reload the page.'}
          onRetry={() => (chunk ? window.location.reload() : this.setState({ error: null }))}
        />
      </div>
    );
  }
}
