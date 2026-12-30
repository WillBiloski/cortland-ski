import { resortClock } from '@/lib/resort-time';

/** Minutes after midnight. A close past midnight is more than 1440. */
export interface Span { open: number; close: number }
export interface DayHours {
  /** As in 2026-12-30. */
  date: string;
  /** Empty means closed. Null means the site's wording wasn't understood. */
  spans: Span[] | null;
}

export type OpenState =
  | { kind: 'open'; until: number }
  /** Opens later today. */
  | { kind: 'later'; at: number }
  /** Done or closed for today. `next` is missing when it doesn't open again in the week shown. */
  | { kind: 'closed'; next?: { date: string; at: number } }
  | { kind: 'season' }
  | { kind: 'na' };

const DAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
const dayIndex = (s: string) => DAYS.indexOf(s.trim().slice(0, 3).toLowerCase());
const weekday = (date: string) => new Date(`${date}T12:00:00Z`).getUTCDay();
export const addDays = (date: string, n: number) => new Date(Date.parse(`${date}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);

/** "8:30a", "9p" or "12p". */
function minutes(text: string): number | null {
  const m = /^(\d{1,2})(?::(\d{2}))?\s*([ap])m?$/i.exec(text.trim());
  if (!m) return null;
  return (Number(m[1]) % 12 + (m[3]!.toLowerCase() === 'p' ? 12 : 0)) * 60 + Number(m[2] ?? 0);
}

/** "11a-9p", or several with commas between, or "Closed". */
function spansOf(text: string): Span[] | null {
  if (/^closed\b/i.test(text)) return [];
  const spans = text.split(/,|&/).map((part): Span | null => {
    const [a, b, more] = part.split(/[-–—]/).map(minutes);
    if (a == null || b == null || more !== undefined) return null;
    return { open: a, close: b <= a ? b + 1440 : b };
  });
  return spans.includes(null) ? null : spans as Span[];
}

/** The dates in "Wed 12/30 through Tue 1/5". The site leaves out the year, so it's the nearest one to `today`. */
export function datesShown(through: string, today: string): string[] {
  const [a, b] = [...through.matchAll(/(\d{1,2})\/(\d{1,2})/g)].map(m => `${m[1]!.padStart(2, '0')}-${m[2]!.padStart(2, '0')}`);
  if (!a || !b) return [];
  const year = Number(today.slice(0, 4));
  const gap = (date: string) => Math.abs(Date.parse(date) - Date.parse(today));
  const first = [year - 1, year, year + 1].map(y => `${y}-${a}`).reduce((x, y) => (gap(y) < gap(x) ? y : x));
  const out = [first];
  while (out[out.length - 1]!.slice(5) !== b && out.length < 14) out.push(addDays(out[out.length - 1]!, 1));
  return out[out.length - 1]!.slice(5) === b ? out : [];
}

/** Turns "Wed–Thu: 11a-9p" and so on into hours for each date shown. */
export function week(hours: readonly string[], dates: readonly string[]): DayHours[] {
  const byDay = new Map<number, Span[] | null>();
  for (const line of hours) {
    const m = /^([A-Za-z,–—&\s-]+):\s*(.+)$/.exec(line);
    const spans = spansOf(m ? m[2]! : line);
    if (!m || /^(daily|every ?day)$/i.test(m[1]!.trim())) {
      if (m || spans) for (let d = 0; d < 7; d++) byDay.set(d, spans);
      continue;
    }
    for (const part of m[1]!.split(/,|&/)) {
      const [from, to = from] = part.split(/[-–—]/).map(dayIndex);
      if (from === undefined || from < 0 || to! < 0) continue;
      for (let d = from; ; d = (d + 1) % 7) {
        byDay.set(d, spans);
        if (d === to) break;
      }
    }
  }
  return dates.map(date => ({ date, spans: byDay.get(weekday(date)) ?? null }));
}

export function openState(hours: readonly string[], days: readonly DayHours[], now: number): OpenState {
  if (hours.some(h => /closed for the season/i.test(h))) return { kind: 'season' };
  const { date, minutes: t } = resortClock(now);
  const late = days.find(d => d.date === addDays(date, -1))?.spans?.find(s => t < s.close - 1440);
  if (late) return { kind: 'open', until: late.close - 1440 };
  const today = days.find(d => d.date === date);
  if (!today?.spans) return { kind: 'na' };
  const on = today.spans.find(s => t >= s.open && t < s.close);
  if (on) return { kind: 'open', until: on.close };
  const later = today.spans.filter(s => s.open > t).sort((a, b) => a.open - b.open)[0];
  if (later) return { kind: 'later', at: later.open };
  const next = days.find(d => d.date > date && d.spans?.length);
  return { kind: 'closed', ...(next ? { next: { date: next.date, at: Math.min(...next.spans!.map(s => s.open)) } } : {}) };
}

/** 1290 becomes "9:30 PM". */
export function clockTime(minutesIn: number): string {
  const m = minutesIn % 1440;
  const h = Math.floor(m / 60);
  return `${h % 12 || 12}${m % 60 ? `:${String(m % 60).padStart(2, '0')}` : ''} ${h < 12 ? 'AM' : 'PM'}`;
}

export const dayName = (date: string, style: 'long' | 'short' = 'long') =>
  new Date(`${date}T12:00:00Z`).toLocaleDateString('en-US', { weekday: style, timeZone: 'UTC' });

/** What to say about it, in a few words. */
export function openWords(s: OpenState): string {
  switch (s.kind) {
    case 'open': return `Open until ${clockTime(s.until)}`;
    case 'later': return `Opens at ${clockTime(s.at)}`;
    case 'closed': return s.next ? `Opens ${dayName(s.next.date)} at ${clockTime(s.next.at)}` : 'Closed the rest of this week';
    case 'season': return 'Closed for the season';
    case 'na': return 'Hours: NA';
  }
}
