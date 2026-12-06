// Renders the explainer + vertical short into ../public/media, plus a poster and WebVTT captions.
// Needs the raw screenshots: from the site root, `node scripts/capture-marketing.mjs` (see that file).
import { bundle } from '@remotion/bundler';
import { renderMedia, renderStill, selectComposition } from '@remotion/renderer';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const OUT = path.resolve('../public/media');
mkdirSync(OUT, { recursive: true });
const browserExecutable = process.env.PW_CHROMIUM ?? '/opt/pw-browsers/chromium';
const serveUrl = await bundle({ entryPoint: path.resolve('src/index.ts') });

for (const [id, file] of [['GymmigoExplainer', 'gymmigo-explainer'], ['GymmigoShort', 'gymmigo-explainer-short']]) {
  const composition = await selectComposition({ serveUrl, id, browserExecutable });
  await renderMedia({ composition, serveUrl, codec: 'h264', crf: 26, outputLocation: `${OUT}/${file}.mp4`, browserExecutable, muted: true,
    onProgress: ({ progress }) => process.stdout.write(`\r${id} ${Math.round(progress * 100)}%`) });
  console.log();
}
const wide = await selectComposition({ serveUrl, id: 'GymmigoExplainer', browserExecutable });
await renderStill({ composition: wide, serveUrl, output: `${OUT}/gymmigo-explainer-poster.jpg`, frame: 75, imageFormat: 'jpeg', jpegQuality: 82, browserExecutable });

// Captions from the storyboard, so the on-screen text is also readable by screen readers and search.
const { BEATS } = await import('./src/script.ts');
const ts = s => { const ms = Math.round(s * 1000); const h = (n, w = 2) => String(n).padStart(w, '0');
  return `${h(Math.floor(ms / 3600000))}:${h(Math.floor(ms / 60000) % 60)}:${h(Math.floor(ms / 1000) % 60)}.${h(ms % 1000, 3)}`; };
const PRICING_TEXT = 'Free for gyms. Refundable setup deposit ₹5,000–₹10,000. 3–4% on online payments only, 0% at the desk. Free for members and trainers.';
let t = 0;
const cues = BEATS.map((b, i) => {
  const text = b.kind === 'screen' ? `${b.chapter}: ${b.title}. ${b.points.join('. ')}.`
    : b.kind === 'title' ? `${b.title} ${b.sub ?? ''}`.trim()
    : b.kind === 'pricing' ? PRICING_TEXT : 'List your gym free. gymmigo.in';
  const cue = `${i + 1}\n${ts(t)} --> ${ts(t + b.secs)}\n${text}\n`;
  t += b.secs;
  return cue;
});
writeFileSync(`${OUT}/gymmigo-explainer.vtt`, `WEBVTT\n\n${cues.join('\n')}`);
console.log('done', t, 's');
