import type { Booking, BookingDetail } from './types';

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
export const fmtDate = (s: string) => parseLocal(`${s}T00:00`).toLocaleDateString([], { year: 'numeric', month: 'long', day: 'numeric' });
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

// "#41–#52" for a consecutive run, otherwise every number.
export function numbers(ids: number[]) {
  const [first, last] = [ids[0], ids[ids.length - 1]];
  if (ids.length > 2 && last - first === ids.length - 1) return `#${first}–#${last}`;
  return ids.map((id) => `#${id}`).join(', ');
}

// What a set of tickets actually cost, from the prices saved at purchase.
export const paid = (tickets: Booking[]) => tickets.reduce((sum, t) => sum + t.price_paid, 0);
export const ticketPrices = (tickets: Booking[]) => [...new Set(tickets.map((t) => t.price_paid))].map(money).join(', ');

// Splits tickets into the orders they were bought in, oldest first (unrecorded ones lead).
export function purchases<T extends Booking>(tickets: T[]) {
  const orders = new Map<string, T[]>();
  for (const t of tickets) {
    const at = t.purchased_at ?? '';
    orders.set(at, [...(orders.get(at) ?? []), t]);
  }
  return [...orders].sort(([a], [b]) => a.localeCompare(b)).map(([at, items]) => ({ at, items }));
}

export const boughtLabel = (at: string) => (at ? `Bought ${fmtDay(at)}, ${fmtTime(at)}` : 'Purchase time not recorded');

// One group per showing (each booking row is one ticket), in the order the tickets arrive.
export function groupByShowing(bookings: BookingDetail[]): BookingDetail[][] {
  const groups = new Map<string, BookingDetail[]>();
  for (const b of bookings) {
    const key = groupKey([b]);
    groups.set(key, [...(groups.get(key) ?? []), b]);
  }
  return [...groups.values()];
}

export const groupKey = (group: BookingDetail[]) => `${group[0].showing_id}:${group[0].status}`;
