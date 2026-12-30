import type { Conditions } from '@/features/conditions/types';
import { getLift, getTrail, LIFTS, trailForSiteName } from '@/features/mountain';

/**
 * Works out what is worth telling people. Runs in the alerts job on the server,
 * which hands it the resort's latest report and what the last check saw.
 */

export interface Seen {
  /** Resort date of the last check. What has been announced is forgotten each morning. */
  day?: string;
  /** Biggest snowfall announced today, in inches. */
  toldSnow?: number;
  /** When the resort last changed its snow report, in its own words. */
  snowReport?: string;
  /** Whether each trail and lift was open. Left out while unknown. */
  open?: Record<string, boolean>;
  /** Openings announced today, so one that flickers isn't announced twice. */
  told?: string[];
}

export interface News {
  /** Inches of new snow, and the most already announced today. */
  snow: { inches: number; before: number; text: string } | null;
  /** Ids of trails and lifts that just opened. */
  trails: string[];
  lifts: string[];
}

export interface Subscriber {
  token: string;
  snow_inches: number | null;
  trails: string[];
  lifts: string[];
}

export interface Message { to: string; title: string; body: string; data: { url: string }; sound: 'default' }

/** `2-3"` counts as 2: better a quiet morning than a promise the hill can't keep. */
const inches = (text: string) => Number(/^[\d.]+/.exec(text)?.[0] ?? 0);

function openNow(report: Conditions): Record<string, boolean> {
  const open: Record<string, boolean> = {};
  const note = (key: string, day: string, night: string) => {
    if (day === 'na' && night === 'na') return;
    open[key] = open[key] || day === 'open' || night === 'open';
  };
  for (const r of report.trails) {
    const id = trailForSiteName(r.name)?.id;
    if (id) note(`trail:${id}`, r.day, r.night);
  }
  for (const r of report.lifts) {
    const id = LIFTS.find(l => l.siteName === r.name)?.id;
    if (id) note(`lift:${id}`, r.day, r.night);
  }
  return open;
}

export function whatsNew(seen: Seen, report: Conditions, today: string): { news: News; next: Seen } {
  const fresh = seen.day !== today;
  const told = fresh ? [] : seen.told ?? [];
  const before = fresh ? 0 : seen.toldSnow ?? 0;
  const now = openNow(report);

  const opened = Object.keys(now).filter(k => now[k] && seen.open?.[k] === false && !told.includes(k));
  const amount = inches(report.snow.new24h);
  // The number stays up until the resort writes a new report, so yesterday's
  // snow must not be announced again this morning.
  const rewritten = seen.snowReport !== undefined && seen.snowReport !== report.updated.snow;
  const snow = rewritten && amount >= 1 && amount > before ? { inches: amount, before, text: report.snow.new24h } : null;

  const ids = (kind: string) => opened.filter(k => k.startsWith(`${kind}:`)).map(k => k.slice(kind.length + 1));
  return {
    news: { snow, trails: ids('trail'), lifts: ids('lift') },
    next: {
      day: today,
      toldSnow: snow ? amount : before,
      snowReport: report.updated.snow,
      open: { ...seen.open, ...now },
      told: [...told, ...opened],
    },
  };
}

const list = (names: string[]) => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`);

/** At most one message about snow and one about openings for each phone. */
export function messagesFor(news: News, people: readonly Subscriber[]): Message[] {
  return people.flatMap(p => {
    const out: Message[] = [];
    const add = (title: string, body: string, url: string) => out.push({ to: p.token, title, body, data: { url }, sound: 'default' });
    const { snow } = news;
    if (snow && p.snow_inches !== null && snow.inches >= p.snow_inches && snow.before < p.snow_inches) {
      add(`${snow.text} of new snow`, 'Greek Peak’s report for the last 24 hours.', '/');
    }
    const names = [
      ...news.trails.filter(id => p.trails.includes(id)).map(id => getTrail(id)!.name),
      ...news.lifts.filter(id => p.lifts.includes(id)).map(id => getLift(id)!.name),
    ];
    if (names.length) {
      const [first] = names;
      add(names.length === 1 ? `${first} is open` : `${first} and ${names.length - 1} more just opened`,
        names.length === 1 ? 'It just opened at Greek Peak.' : `Now open: ${list(names)}.`, '/map');
    }
    return out;
  });
}
