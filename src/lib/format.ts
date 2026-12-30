const FT = 3.28084;
const MI = 1609.344;

const count = (n: number) => Math.round(n).toLocaleString('en-US');

export const feet = (m: number) => count(m * FT);
export const miles = (m: number) => (m / MI).toFixed(m / MI >= 100 ? 0 : 1);
export const mph = (mps: number) => (mps * 2.236936).toFixed(1);
export const whole = count;

/** 4275 seconds becomes "1h 11m", 95 becomes "1m 35s". */
export function duration(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  if (s < 60) return `${s}s`;
  if (s < 3600) return `${Math.floor(s / 60)}m ${s % 60}s`;
  return `${Math.floor(s / 3600)}h ${Math.floor((s % 3600) / 60)}m`;
}

/** 4275 seconds becomes "1:11:15". */
export function clock(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const pad = (n: number) => String(n).padStart(2, '0');
  const h = Math.floor(s / 3600);
  return `${h ? `${h}:` : ''}${h ? pad(Math.floor((s % 3600) / 60)) : Math.floor(s / 60)}:${pad(s % 60)}`;
}

/** A time on a trail. GPS is only good to about a second, so there are no fractions. */
export const raceTime = (seconds: number) => clock(Math.round(seconds));

const ORDINAL = ['th', 'st', 'nd', 'rd'];
/** 1 becomes "1st", 12 becomes "12th". */
export const place = (n: number) => `${n}${ORDINAL[n % 100 > 10 && n % 100 < 14 ? 0 : n % 10] ?? 'th'}`;

export const timeOfDay = (ms: number) =>
  new Date(ms).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });

export const shortDate = (ms: number) =>
  new Date(ms).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });

export function ago(ms: number, now: number): string {
  const min = Math.round((now - ms) / 60_000);
  if (min < 1) return 'just now';
  if (min < 60) return `${min} min ago`;
  const h = Math.round(min / 60);
  return h < 24 ? `${h} hr ago` : `${plural(Math.round(h / 24), 'day')} ago`;
}

export const plural = (n: number, one: string, many = `${one}s`) => `${whole(n)} ${n === 1 ? one : many}`;

/** "2026-12-30T17:00" becomes "5 PM". The time is already the resort's. */
export function hourOf(iso: string): string {
  const h = Number(iso.slice(11, 13));
  return `${h % 12 || 12} ${h < 12 ? 'AM' : 'PM'}`;
}
