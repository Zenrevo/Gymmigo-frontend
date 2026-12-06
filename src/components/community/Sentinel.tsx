import { useEffect, useRef } from 'react';
import { Spinner } from '../kit';

/** Loads the next page when it scrolls into view (endless feed). */
export function Sentinel({ onVisible, loading, done, doneLabel = 'You’re all caught up' }: { onVisible: () => void; loading?: boolean; done?: boolean; doneLabel?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const cb = useRef(onVisible);
  useEffect(() => {
    cb.current = onVisible;
  });
  useEffect(() => {
    const el = ref.current;
    if (!el || done || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(([e]) => e.isIntersecting && cb.current(), { rootMargin: '600px 0px' });
    io.observe(el);
    return () => io.disconnect();
  }, [done]);
  return (
    <div ref={ref} className="flex min-h-12 items-center justify-center py-4">
      {loading ? <Spinner /> : done ? <span className="t-caption text-ink-subtle">{doneLabel}</span> : null}
    </div>
  );
}
