import { loadFont as loadEpilogue } from '@remotion/google-fonts/Epilogue';
import { loadFont as loadInter } from '@remotion/google-fonts/Inter';
import { AbsoluteFill, Easing, Img, interpolate, Sequence, spring, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { BEATS, FPS, type Beat } from './script';

const display = loadEpilogue('normal', { weights: ['700', '800'] }).fontFamily;
const sans = loadInter('normal', { weights: ['400', '500', '600'] }).fontFamily;
const C = { bg: '#F1F1F3', ink: '#131315', muted: '#5B5B63', accent: '#FF5722', cta: '#CF3F0C', soft: '#FFE9E1', dark: '#131315' };

type Layout = 'wide' | 'tall';

export function Explainer({ layout, scale = 1 }: { layout: Layout; scale?: number }) {
  let from = 0;
  return (
    <AbsoluteFill style={{ background: C.bg, fontFamily: sans, color: C.ink }}>
      {BEATS.map(b => {
        const d = Math.round(b.secs * scale * FPS);
        const el = (
          <Sequence key={b.id} from={from} durationInFrames={d}>
            <BeatView beat={b} layout={layout} dur={d} />
          </Sequence>
        );
        from += d;
        return el;
      })}
      <ProgressBar />
    </AbsoluteFill>
  );
}

function ProgressBar() {
  const f = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  return <div style={{ position: 'absolute', left: 0, bottom: 0, height: 8, width: `${(f / durationInFrames) * 100}%`, background: C.accent }} />;
}

function useIn(delay = 0) {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  return spring({ frame: f - delay, fps, config: { damping: 200 } });
}

function Fade({ dur, children }: { dur: number; children: React.ReactNode }) {
  const f = useCurrentFrame();
  const o = interpolate(f, [0, 8, dur - 8, dur], [0, 1, 1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  return <AbsoluteFill style={{ opacity: o }}>{children}</AbsoluteFill>;
}

function BeatView({ beat, layout, dur }: { beat: Beat; layout: Layout; dur: number }) {
  return (
    <Fade dur={dur}>
      {beat.kind === 'title' && <TitleCard beat={beat} layout={layout} />}
      {beat.kind === 'screen' && <Screen beat={beat} layout={layout} dur={dur} />}
      {beat.kind === 'pricing' && <Pricing layout={layout} />}
      {beat.kind === 'cta' && <Cta layout={layout} />}
    </Fade>
  );
}

function Logo({ size = 56 }: { size?: number }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: size * 0.3 }}>
      <div style={{ width: size, height: size, borderRadius: size * 0.28, background: C.accent, display: 'grid', placeItems: 'center' }}>
        <svg width={size * 0.55} height={size * 0.55} viewBox="0 0 24 24" fill="white"><path d="M13 2 4 14h7l-1 8 9-12h-7l1-8z" /></svg>
      </div>
      <span style={{ fontFamily: display, fontWeight: 800, fontSize: size * 0.75, letterSpacing: '-0.03em' }}>Gymmigo</span>
    </div>
  );
}

function TitleCard({ beat, layout }: { beat: Extract<Beat, { kind: 'title' }>; layout: Layout }) {
  const a = useIn(0), b = useIn(10), c = useIn(22);
  const tall = layout === 'tall';
  return (
    <AbsoluteFill style={{ background: C.dark, color: 'white', justifyContent: 'center', padding: tall ? 90 : 160 }}>
      <div style={{ opacity: a, transform: `translateY(${(1 - a) * 30}px)` }}><Logo size={tall ? 80 : 72} /></div>
      <h1 style={{ fontFamily: display, fontWeight: 800, fontSize: tall ? 104 : 96, lineHeight: 1.02, letterSpacing: '-0.04em', margin: '48px 0 0', maxWidth: 1300, opacity: b, transform: `translateY(${(1 - b) * 40}px)` }}>{beat.title}</h1>
      {beat.sub && <p style={{ fontSize: tall ? 48 : 40, marginTop: 36, color: C.accent, fontWeight: 600, opacity: c }}>{beat.sub}</p>}
    </AbsoluteFill>
  );
}

function Phone({ shot, height }: { shot: string; height: number }) {
  const w = height * (390 / 844);
  const pad = height * 0.022;
  return (
    <div style={{ width: w + pad * 2, height: height + pad * 2, borderRadius: height * 0.075, background: '#0B0B0C', padding: pad, boxShadow: '0 40px 80px rgba(19,19,21,0.25)' }}>
      <Img src={staticFile(`raw/light-${shot}.png`)} style={{ width: w, height, borderRadius: height * 0.06, display: 'block' }} />
    </div>
  );
}

function Screen({ beat, layout, dur }: { beat: Extract<Beat, { kind: 'screen' }>; layout: Layout; dur: number }) {
  const f = useCurrentFrame();
  const phone = useIn(0);
  const t = useIn(6);
  const drift = interpolate(f, [0, dur], [0, -18], { easing: Easing.inOut(Easing.ease) });
  const tall = layout === 'tall';
  const caption = (
    <div style={{ maxWidth: tall ? 920 : 760 }}>
      <div style={{ display: 'inline-block', padding: '10px 22px', borderRadius: 999, background: C.soft, color: C.cta, fontWeight: 600, fontSize: tall ? 34 : 28, opacity: t }}>{beat.chapter}</div>
      <h2 style={{ fontFamily: display, fontWeight: 800, fontSize: tall ? 76 : 72, lineHeight: 1.05, letterSpacing: '-0.035em', margin: '28px 0 0', opacity: t, transform: `translateY(${(1 - t) * 30}px)` }}>{beat.title}</h2>
      <ul style={{ listStyle: 'none', padding: 0, margin: '36px 0 0' }}>
        {beat.points.map((p, i) => {
          const s = useIn(16 + i * 8); // eslint-disable-line react-hooks/rules-of-hooks
          return (
            <li key={p} style={{ display: 'flex', gap: 18, alignItems: 'flex-start', fontSize: tall ? 40 : 36, lineHeight: 1.3, color: C.muted, marginTop: 18, opacity: s, transform: `translateX(${(1 - s) * 24}px)` }}>
              <span style={{ marginTop: 10, width: 16, height: 16, borderRadius: 99, background: C.accent, flex: 'none' }} />
              {p}
            </li>
          );
        })}
      </ul>
    </div>
  );
  const ph = (
    <div style={{ transform: `translateY(${(1 - phone) * 80 + drift}px) rotate(${(1 - phone) * 3}deg)`, opacity: phone }}>
      <Phone shot={beat.shot} height={tall ? 1120 : 900} />
    </div>
  );
  return tall ? (
    <AbsoluteFill style={{ alignItems: 'center', padding: '90px 70px', gap: 40 }}>
      {ph}
      {caption}
    </AbsoluteFill>
  ) : (
    <AbsoluteFill style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: '0 170px' }}>
      {caption}
      {ph}
    </AbsoluteFill>
  );
}

const PRICE = [
  { k: 'Gyms', v: 'Free', d: 'No monthly or per-member fee' },
  { k: 'Setup deposit', v: '₹5,000–₹10,000', d: 'Refunded when your contract ends' },
  { k: 'Online payments', v: '3–4%', d: 'Per payment, gateway included' },
  { k: 'Desk payments', v: '0%', d: 'Cash or UPI at your desk' },
];

function Pricing({ layout }: { layout: Layout }) {
  const tall = layout === 'tall';
  const h = useIn(0);
  return (
    <AbsoluteFill style={{ background: C.dark, color: 'white', justifyContent: 'center', padding: tall ? 80 : 150 }}>
      <div style={{ opacity: h }}>
        <div style={{ color: C.accent, fontWeight: 600, fontSize: 32 }}>Pricing</div>
        <h2 style={{ fontFamily: display, fontWeight: 800, fontSize: tall ? 88 : 80, letterSpacing: '-0.04em', margin: '16px 0 0', lineHeight: 1.04 }}>Free for gyms. Fair on online payments.</h2>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: tall ? '1fr 1fr' : 'repeat(4, 1fr)', gap: 28, marginTop: 64 }}>
        {PRICE.map((p, i) => {
          const s = useIn(14 + i * 12); // eslint-disable-line react-hooks/rules-of-hooks
          return (
            <div key={p.k} style={{ borderRadius: 32, background: 'rgba(255,255,255,0.07)', padding: 36, opacity: s, transform: `translateY(${(1 - s) * 40}px)` }}>
              <div style={{ fontSize: 24, fontWeight: 600, opacity: 0.6, textTransform: 'uppercase', letterSpacing: '0.06em' }}>{p.k}</div>
              <div style={{ fontFamily: display, fontWeight: 800, fontSize: p.v.length > 6 ? 44 : 72, marginTop: 16, letterSpacing: '-0.03em', color: i === 0 ? C.accent : 'white' }}>{p.v}</div>
              <div style={{ fontSize: 26, marginTop: 14, opacity: 0.75, lineHeight: 1.3 }}>{p.d}</div>
            </div>
          );
        })}
      </div>
      <p style={{ fontSize: 30, marginTop: 48, opacity: useIn(70) * 0.8 }}>Members and trainers use Gymmigo free.</p>
    </AbsoluteFill>
  );
}

function Cta({ layout }: { layout: Layout }) {
  const a = useIn(0), b = useIn(12);
  const tall = layout === 'tall';
  return (
    <AbsoluteFill style={{ justifyContent: 'center', alignItems: 'center', textAlign: 'center', padding: 80 }}>
      <div style={{ opacity: a, transform: `scale(${0.9 + a * 0.1})` }}><Logo size={tall ? 110 : 96} /></div>
      <h2 style={{ fontFamily: display, fontWeight: 800, fontSize: tall ? 84 : 76, letterSpacing: '-0.04em', margin: '48px 0 0', opacity: b }}>List your gym free.</h2>
      <p style={{ fontSize: tall ? 44 : 38, color: C.muted, marginTop: 24, opacity: b }}>gymmigo.in · Android app · Web app</p>
    </AbsoluteFill>
  );
}
