/** 3640 → "3.6k", 128000 → "128k", 2500000 → "2.5M"; small numbers as they are. */
export function compactValue(v: number): string {
  const a = Math.abs(v);
  const trim = (n: number) => (n >= 100 ? String(Math.round(n)) : n.toFixed(1).replace(/\.0$/, ''));
  if (a >= 1_000_000) return `${trim(v / 1_000_000)}M`;
  if (a >= 1_000) return `${trim(v / 1_000)}k`;
  return String(Math.round(v * 10) / 10);
}
