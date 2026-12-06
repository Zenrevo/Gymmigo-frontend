import { useRef } from 'react';
import { cn } from '../kit/cn';

const EXPLAINER_CHAPTERS = [
  { t: 0, label: 'Intro' },
  { t: 8, label: 'Members' },
  { t: 38, label: 'Gym owners' },
  { t: 64, label: 'Trainers' },
  { t: 76, label: 'Pricing' },
];

/** The product explainer, rendered from real screens (see video/). Loads nothing until played. */
export function ExplainerVideo({ className }: { className?: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  const seek = (t: number) => {
    const v = ref.current;
    if (!v) return;
    v.currentTime = t;
    void v.play().catch(() => {});
  };
  return (
    <div className={className}>
      <div className="overflow-hidden rounded-3xl border border-border bg-[#131315] shadow-xl">
        <video
          ref={ref}
          className="aspect-video w-full"
          controls
          playsInline
          preload="none"
          poster="/media/gymmigo-explainer-poster.jpg"
          aria-label="Gymmigo product explainer video"
        >
          <source src="/media/gymmigo-explainer.mp4" type="video/mp4" />
          <track kind="captions" src="/media/gymmigo-explainer.vtt" srcLang="en" label="English" default />
        </video>
      </div>
      <nav aria-label="Video chapters" className="mt-4 flex flex-wrap gap-2">
        {EXPLAINER_CHAPTERS.map(c => (
          <button
            key={c.label}
            type="button"
            onClick={() => seek(c.t)}
            className={cn('rounded-full border border-border px-4 py-2 text-[14px] font-semibold text-ink-muted transition-colors hover:border-ink hover:text-ink')}
          >
            {c.label} <span className="ml-1 font-normal tabular-nums text-ink-subtle">{Math.floor(c.t / 60)}:{String(c.t % 60).padStart(2, '0')}</span>
          </button>
        ))}
      </nav>
    </div>
  );
}
