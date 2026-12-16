// Showing times are local 'YYYY-MM-DDTHH:MM' strings; parse them as local time
// (new Date('YYYY-MM-DD') would be read as UTC).
export function parseLocal(s: string): Date {
  const [d, t = '00:00'] = s.split('T');
  const [y, m, day] = d.split('-').map(Number);
  const [h, min] = t.split(':').map(Number);
  return new Date(y, m - 1, day, h, min);
}

export const fmtTime = (s: string) => parseLocal(s).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
export const fmtDay = (s: string) => parseLocal(s).toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' });
export const money = (n: number) => `$${n.toFixed(2)}`;
export const runtime = (min: number) => `${Math.floor(min / 60)}h ${min % 60}m`;
export const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;
export const isPast = (s: string) => parseLocal(s) <= new Date();

export function dayLabel(date: string): string {
  const today = new Date();
  const d = parseLocal(`${date}T00:00`);
  const diff = Math.round((d.getTime() - new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime()) / 86400000);
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Tomorrow';
  return d.toLocaleDateString([], { weekday: 'short' });
}
