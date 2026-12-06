import type { CommunityEvent } from '../../api/community';

const pad = (n: number) => String(n).padStart(2, '0');
export const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const hm = (d: Date) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
export const toIso = (date: string, time: string) => {
  const [y, m, d] = date.split('-').map(Number);
  const [hh, mm] = time.split(':').map(Number);
  return new Date(y, m - 1, d, hh, mm).toISOString();
};

/** .ics for "Add to calendar" (works on iPhone: opens Calendar). */
export function icsFor(e: Pick<CommunityEvent, 'id' | 'title' | 'starts_at' | 'ends_at' | 'venue_name' | 'city' | 'description'>, url: string) {
  const f = (iso: string) => new Date(iso).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const end = e.ends_at ?? new Date(new Date(e.starts_at).getTime() + 3600_000).toISOString();
  const esc = (s: string) => s.replace(/[\\;,]/g, m => `\\${m}`).replace(/\n/g, '\\n');
  return [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Gymmigo//Community//EN', 'BEGIN:VEVENT', `UID:${e.id}@gymmigo.in`, `DTSTAMP:${f(new Date().toISOString())}`,
    `DTSTART:${f(e.starts_at)}`, `DTEND:${f(end)}`, `SUMMARY:${esc(e.title)}`, `LOCATION:${esc([e.venue_name, e.city].filter(Boolean).join(', '))}`,
    `DESCRIPTION:${esc(`${e.description ? `${e.description}\n\n` : ''}${url}`)}`, 'END:VEVENT', 'END:VCALENDAR',
  ].join('\r\n');
}

