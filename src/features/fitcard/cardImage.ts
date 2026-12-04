/** Draws the Universal Fitness Card as a 1080×1920 PNG for Instagram Stories / WhatsApp Status, and shares or saves it. */
import { wrapText, type ImageModel } from './universalCard';

const W = 1080;
const H = 1920;
const FONT = '"Inter", "Helvetica Neue", Arial, sans-serif';

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise(resolve => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

const initials = (name: string) =>
  name.trim().split(/\s+/).slice(0, 2).map(w => w[0]?.toUpperCase() ?? '').join('') || 'G';

/** Paints the card. The QR comes from an on-page <QRCodeCanvas>; the avatar is skipped if it can't be read (CORS). */
export async function drawCardImage(m: ImageModel, opts: { qr: HTMLCanvasElement | null; avatarUrl?: string | null }): Promise<HTMLCanvasElement> {
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas is not available');
  if (document.fonts?.ready) await document.fonts.ready.catch(() => undefined);

  // Background
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, m.theme.from);
  bg.addColorStop(0.55, m.theme.via);
  bg.addColorStop(1, m.theme.to);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  const glow = ctx.createRadialGradient(W * 0.85, H * 0.08, 10, W * 0.85, H * 0.08, 700);
  glow.addColorStop(0, 'rgba(255,255,255,0.22)');
  glow.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  const X = 90;
  const inner = W - X * 2;
  ctx.textBaseline = 'alphabetic';

  // Header
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.font = `800 40px ${FONT}`;
  ctx.fillText('GYMMIGO', X, 170);
  ctx.fillStyle = m.theme.accent;
  ctx.font = `700 26px ${FONT}`;
  ctx.textAlign = 'right';
  ctx.fillText('UNIVERSAL FITNESS CARD', W - X, 168);
  ctx.textAlign = 'left';

  // Avatar
  let y = 260;
  const size = 220;
  ctx.save();
  ctx.beginPath();
  ctx.arc(X + size / 2, y + size / 2, size / 2, 0, Math.PI * 2);
  ctx.closePath();
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.fill();
  ctx.clip();
  const avatar = opts.avatarUrl ? await loadImage(opts.avatarUrl) : null;
  let painted = false;
  if (avatar) {
    try {
      const s = Math.min(avatar.width, avatar.height);
      ctx.drawImage(avatar, (avatar.width - s) / 2, (avatar.height - s) / 2, s, s, X, y, size, size);
      ctx.getImageData(X + 1, y + size / 2, 1, 1); // throws if the image tainted the canvas
      painted = true;
    } catch {
      painted = false;
    }
  }
  if (!painted) {
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.fillRect(X, y, size, size);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `800 88px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(initials(m.name), X + size / 2, y + size / 2 + 32);
    ctx.textAlign = 'left';
  }
  ctx.restore();
  ctx.strokeStyle = m.theme.accent;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(X + size / 2, y + size / 2, size / 2 + 6, 0, Math.PI * 2);
  ctx.stroke();

  // Name, handle, role
  y += size + 110;
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `800 84px ${FONT}`;
  const nameLines = wrapText(m.name, inner, s => ctx.measureText(s).width, 2);
  for (const line of nameLines) {
    ctx.fillText(line, X, y);
    y += 92;
  }
  ctx.font = `600 40px ${FONT}`;
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  const sub = [m.handle, m.roleLine].filter(Boolean).join('  ·  ');
  ctx.fillText(wrapText(sub, inner, s => ctx.measureText(s).width, 1)[0] ?? '', X, y);
  y += 56;
  if (m.place) {
    ctx.fillStyle = m.theme.accent;
    ctx.font = `600 34px ${FONT}`;
    ctx.fillText(wrapText(m.place, inner, s => ctx.measureText(s).width, 1)[0] ?? '', X, y);
    y += 40;
  }

  // Stats (2×2 tiles)
  if (m.stats.length) {
    y += 40;
    const gap = 24;
    const tw = (inner - gap) / 2;
    const th = 170;
    m.stats.forEach((st, i) => {
      const tx = X + (i % 2) * (tw + gap);
      const ty = y + Math.floor(i / 2) * (th + gap);
      roundRect(ctx, tx, ty, tw, th, 32);
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.font = `800 60px ${FONT}`;
      ctx.fillText(wrapText(st.value, tw - 60, s => ctx.measureText(s).width, 1)[0] ?? '', tx + 30, ty + 82);
      ctx.fillStyle = 'rgba(255,255,255,0.72)';
      ctx.font = `600 28px ${FONT}`;
      ctx.fillText(wrapText(st.label.toUpperCase(), tw - 60, s => ctx.measureText(s).width, 1)[0] ?? '', tx + 30, ty + 130);
    });
    y += Math.ceil(m.stats.length / 2) * (th + gap);
  }

  // Badges (pills, wrapping)
  if (m.badges.length) {
    y += 30;
    ctx.font = `700 30px ${FONT}`;
    let bx = X;
    for (const b of m.badges) {
      const bw = ctx.measureText(b).width + 56;
      if (bx + bw > W - X) {
        bx = X;
        y += 76;
      }
      roundRect(ctx, bx, y, bw, 60, 30);
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.fillText(b, bx + 28, y + 41);
      bx += bw + 16;
    }
    y += 76;
  }

  // Social + community
  ctx.font = `600 32px ${FONT}`;
  ctx.fillStyle = 'rgba(255,255,255,0.86)';
  for (const s of m.socials) {
    y += 48;
    ctx.fillText(wrapText(s, inner, t => ctx.measureText(t).width, 1)[0] ?? '', X, y);
  }
  if (m.community) {
    y += 48;
    ctx.fillStyle = m.theme.accent;
    ctx.fillText(m.community, X, y);
  }

  // QR panel at the bottom
  const panelH = 300;
  const py = H - panelH - 110;
  roundRect(ctx, X, py, inner, panelH, 40);
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.fill();
  const qs = 220;
  roundRect(ctx, X + 40, py + 40, qs, qs, 24);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  if (opts.qr) ctx.drawImage(opts.qr, X + 54, py + 54, qs - 28, qs - 28);
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.font = `700 26px ${FONT}`;
  ctx.fillText('FITNESS ID', X + 300, py + 100);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `800 72px ${FONT}`;
  ctx.fillText(m.code, X + 300, py + 178);
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.font = `600 28px ${FONT}`;
  ctx.fillText('Scan to see my card', X + 300, py + 232);

  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  ctx.font = `600 30px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText(m.footer, W / 2, H - 56);
  ctx.textAlign = 'left';
  return canvas;
}

export const canvasToBlob = (canvas: HTMLCanvasElement) =>
  new Promise<Blob>((resolve, reject) => canvas.toBlob(b => (b ? resolve(b) : reject(new Error('Could not make the image'))), 'image/png'));

/** Opens the share sheet with the image (iPhone/Android → Instagram, WhatsApp…), else downloads it. */
export async function shareOrSaveImage(blob: Blob, fileName: string, text: string): Promise<'shared' | 'saved' | 'cancelled'> {
  const file = new File([blob], fileName, { type: 'image/png' });
  const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
  if (nav.share && nav.canShare?.({ files: [file] })) {
    try {
      await nav.share({ files: [file], text });
      return 'shared';
    } catch (e) {
      if ((e as Error)?.name === 'AbortError') return 'cancelled';
    }
  }
  saveImage(blob, fileName);
  return 'saved';
}

export function saveImage(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
