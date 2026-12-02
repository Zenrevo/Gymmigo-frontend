import { communityApi } from '../../api/community';
import type { Pick } from './logic';

/** A chosen file plus what the rules need (size, pixels, video length). */
export type LocalMedia = Pick & { file: File; preview: string };

const videoInfo = (url: string) =>
  new Promise<{ width: number; height: number; durationMs: number }>(resolve => {
    const v = document.createElement('video');
    v.preload = 'metadata';
    v.muted = true;
    v.onloadedmetadata = () => resolve({ width: v.videoWidth, height: v.videoHeight, durationMs: Math.round((v.duration || 0) * 1000) });
    v.onerror = () => resolve({ width: 0, height: 0, durationMs: 0 });
    v.src = url;
  });

const imageInfo = (url: string) =>
  new Promise<{ width: number; height: number }>(resolve => {
    const i = new Image();
    i.onload = () => resolve({ width: i.naturalWidth, height: i.naturalHeight });
    i.onerror = () => resolve({ width: 0, height: 0 });
    i.src = url;
  });

export async function describe(file: File): Promise<LocalMedia> {
  const preview = URL.createObjectURL(file);
  const mime = file.type === 'image/jpg' ? 'image/jpeg' : file.type || 'application/octet-stream';
  const base = { file, preview, uri: preview, mime, size: file.size };
  if (mime.startsWith('video/')) return { ...base, ...(await videoInfo(preview)) };
  return { ...base, ...(await imageInfo(preview)) };
}

/** First frame of a video as a JPEG (the cover in the feed). Null when the browser can't draw it. */
export async function videoCover(preview: string): Promise<Blob | null> {
  try {
    const v = document.createElement('video');
    v.muted = true;
    v.playsInline = true;
    v.src = preview;
    await new Promise<void>((res, rej) => {
      v.onloadeddata = () => res();
      v.onerror = () => rej(new Error('video'));
    });
    v.currentTime = Math.min(0.5, (v.duration || 1) / 2);
    await new Promise<void>(res => (v.onseeked = () => res()));
    const scale = Math.min(1, 1080 / Math.max(v.videoWidth, v.videoHeight));
    const c = document.createElement('canvas');
    c.width = Math.round(v.videoWidth * scale);
    c.height = Math.round(v.videoHeight * scale);
    c.getContext('2d')?.drawImage(v, 0, 0, c.width, c.height);
    return await new Promise(res => c.toBlob(b => res(b), 'image/jpeg', 0.82));
  } catch {
    return null;
  }
}

/** PUT to storage with progress (0..1). */
function put(url: string, body: Blob, type: string, onProgress?: (s: number) => void) {
  return new Promise<void>((resolve, reject) => {
    const x = new XMLHttpRequest();
    x.open('PUT', url);
    x.setRequestHeader('Content-Type', type);
    x.upload.onprogress = e => e.lengthComputable && onProgress?.(e.loaded / e.total);
    x.onload = () => (x.status >= 200 && x.status < 300 ? resolve() : reject(new Error(`Upload failed (${x.status}). Please try again.`)));
    x.onerror = () => reject(new Error('Upload failed. Check your connection.'));
    x.send(body);
  });
}

export async function uploadBlob(blob: Blob, type: string, onProgress?: (s: number) => void): Promise<string> {
  const ps = await communityApi.presign(type, blob.size);
  await put(ps.upload_url, blob, ps.content_type, onProgress);
  return ps.url;
}

/** Uploads every file one by one; returns their URLs (and a cover for a video). */
export async function uploadAll(items: LocalMedia[], onProgress?: (s: number) => void): Promise<{ urls: string[]; thumb?: string }> {
  const urls: string[] = [];
  for (let i = 0; i < items.length; i++) {
    urls.push(await uploadBlob(items[i].file, items[i].mime, s => onProgress?.((i + s) / items.length)));
  }
  let thumb: string | undefined;
  const video = items.find(m => m.mime.startsWith('video/'));
  if (video) {
    const cover = await videoCover(video.preview);
    if (cover) thumb = await uploadBlob(cover, 'image/jpeg').catch(() => undefined);
  }
  return { urls, thumb };
}
