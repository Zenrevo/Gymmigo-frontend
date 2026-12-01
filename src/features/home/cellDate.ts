export type Cell = { date?: string; count?: number; intensity?: number };

export function cellDate(cells: Cell[], i: number, today = new Date()): string {
  const own = cells[i]?.date;
  if (own) return own.slice(0, 10);
  const d = new Date(today);
  d.setDate(d.getDate() - (cells.length - 1 - i));
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
