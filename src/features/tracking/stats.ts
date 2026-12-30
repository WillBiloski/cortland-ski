import { getLift, getTrail, LISTED_TRAILS } from '@/features/mountain';
import type { Session } from './types';

/** Ski seasons run across New Year. This one starts in July so no ski day is split. */
export function seasonOf(ms: number): string {
  const d = new Date(ms);
  const y = d.getMonth() >= 6 ? d.getFullYear() : d.getFullYear() - 1;
  return `${y}-${String((y + 1) % 100).padStart(2, '0')}`;
}

const dayOf = (ms: number) => new Date(ms).toDateString();

export interface Totals {
  days: number;
  runs: number;
  dropM: number;
  distM: number;
  topMps: number;
  movingS: number;
  liftS: number;
  /** Listed trails skied so far. */
  collected: string[];
  /** Times each trail appeared in a run, most first. */
  favourites: { trail: string; times: number }[];
  lifts: { lift: string; times: number }[];
  longestRunM: number;
  biggestDayM: number;
  mostRuns: number;
}

function tally(ids: string[]): [string, number][] {
  const n = new Map<string, number>();
  for (const id of ids) n.set(id, (n.get(id) ?? 0) + 1);
  return [...n].sort((a, b) => b[1] - a[1]);
}

const LISTED = new Set(LISTED_TRAILS.map(t => t.id));

export function totals(sessions: readonly Session[]): Totals {
  const sum = (f: (s: Session) => number) => sessions.reduce((n, s) => n + f(s), 0);
  const runs = sessions.flatMap(s => s.runs);
  const byDay = new Map<string, { dropM: number; runs: number }>();
  for (const s of sessions) {
    const d = byDay.get(dayOf(s.start)) ?? { dropM: 0, runs: 0 };
    byDay.set(dayOf(s.start), { dropM: d.dropM + s.dropM, runs: d.runs + s.runs.length });
  }
  const days = [...byDay.values()];
  return {
    days: days.filter(d => d.runs > 0).length,
    runs: runs.length,
    dropM: sum(s => s.dropM),
    distM: sum(s => s.distM),
    topMps: Math.max(0, ...sessions.map(s => s.topMps)),
    movingS: sum(s => s.movingS),
    liftS: sum(s => s.liftS),
    collected: [...new Set(sessions.flatMap(s => s.collected))].filter(id => LISTED.has(id)),
    favourites: tally(runs.flatMap(r => [...new Set(r.parts.flatMap(p => (p.trail && getTrail(p.trail) ? [p.trail] : [])))]))
      .map(([trail, times]) => ({ trail, times })),
    lifts: tally(sessions.flatMap(s => s.rides.flatMap(r => (r.lift && getLift(r.lift) ? [r.lift] : []))))
      .map(([lift, times]) => ({ lift, times })),
    longestRunM: Math.max(0, ...runs.map(r => r.distM)),
    biggestDayM: Math.max(0, ...days.map(d => d.dropM)),
    mostRuns: Math.max(0, ...days.map(d => d.runs)),
  };
}

export interface Badge {
  id: string;
  name: string;
  /** What you have to do. */
  how: string;
  /** Progress from 0 to 1. Earned at 1. */
  progress: number;
}

const FT = 3.28084;
const share = (have: number, need: number) => Math.min(1, have / need);

function levelShare(collected: Set<string>, level: string): number {
  const all = LISTED_TRAILS.filter(t => t.level === level);
  return all.filter(t => collected.has(t.id)).length / all.length;
}

export function badges(sessions: readonly Session[]): Badge[] {
  const t = totals(sessions);
  const got = new Set(t.collected);
  const glades = LISTED_TRAILS.filter(x => x.glade);
  const lifts = new Set(t.lifts.map(l => l.lift));
  const chairs = ['visions-express', 'lift-1', 'lift-2', 'lift-3', 'lift-4', 'lift-5'];
  const night = sessions.some(s => s.runs.some(r => new Date(r.start).getHours() >= 18));
  return [
    { id: 'first', name: 'First tracks', how: 'Record a run', progress: share(t.runs, 1) },
    { id: 'hermes', name: 'Hermes', how: 'Reach 45 mph', progress: share(t.topMps * 2.236936, 45) },
    { id: 'marathon', name: 'Marathon', how: 'Ski 26.2 miles in total', progress: share(t.distM / 1609.344, 26.2) },
    { id: 'olympus', name: 'Mount Olympus', how: 'Ski 9,570 vertical feet in a day', progress: share(t.biggestDayM * FT, 9570) },
    { id: 'everest', name: 'Everest', how: 'Ski 29,032 vertical feet in total', progress: share(t.dropM * FT, 29032) },
    { id: 'twenty', name: 'Last chair', how: 'Take 20 runs in a day', progress: share(t.mostRuns, 20) },
    { id: 'nyx', name: 'Nyx', how: 'Start a run after 6 PM', progress: night ? 1 : 0 },
    { id: 'lifts', name: 'Every chair', how: 'Ride all six chairlifts', progress: chairs.filter(c => lifts.has(c)).length / chairs.length },
    { id: 'greens', name: 'All greens', how: 'Ski every easier trail', progress: levelShare(got, 'green') },
    { id: 'blues', name: 'All blues', how: 'Ski every more difficult trail', progress: levelShare(got, 'blue') },
    { id: 'blacks', name: 'All blacks', how: 'Ski every most difficult trail', progress: levelShare(got, 'black') },
    { id: 'titan', name: 'Titan', how: 'Ski every expert only trail', progress: levelShare(got, 'double_black') },
    { id: 'pan', name: 'Pan', how: 'Ski every glade', progress: glades.filter(x => got.has(x.id)).length / glades.length },
    { id: 'mountain', name: 'Whole mountain', how: `Ski all ${LISTED_TRAILS.length} trails`, progress: t.collected.length / LISTED_TRAILS.length },
  ];
}
