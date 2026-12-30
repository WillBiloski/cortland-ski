import { LIFTS, PLACES, TRAILS } from '@/features/mountain';
import { metresBetween, nearestOn, toXY } from '@/features/mountain/geo';
import type { Fix } from './types';

/**
 * Decides when a ski day is over without being told, so a forgotten recording
 * doesn't run all evening. It also says which readings belong to the mountain:
 * the rest are never saved, so the drive home isn't either.
 */

const MIN = 60_000;
const AREA = 400; // this close to anything on the trail map is "at the mountain", metres
const LINE = 60;
const GLIDING = 1.5; // slower than the slowest chairlift, metres per second
const AWAY_MS = 10 * MIN;
const QUIET_MS = 3 * 60 * MIN;

const LINES = [...TRAILS.flatMap(t => t.shapes), ...LIFTS.map(l => l.shape)];

function distanceToLines(f: Pick<Fix, 'lat' | 'lon'>, within: number): number {
  const xy = toXY(f.lat, f.lon);
  let best = Infinity;
  for (const line of LINES) best = Math.min(best, nearestOn(line, xy, Math.min(within, best))?.distance ?? Infinity);
  return best;
}

export const atMountain = (f: Pick<Fix, 'lat' | 'lon'>): boolean =>
  distanceToLines(f, AREA) <= AREA || PLACES.some(p => metresBetween(p.at, [f.lat, f.lon]) <= AREA);

export type Reason = 'left' | 'quiet';

export class DayWatch {
  private here: number | null = null;
  private skied: number;
  private away = false;

  constructor(startedAt: number) {
    this.skied = startedAt;
  }

  /** Whether the reading was at the mountain. */
  add(f: Fix): boolean {
    // A vague reading can land anywhere, so it can't say that you've left.
    if (f.acc !== null && f.acc > 200) return false;
    const near = atMountain(f);
    this.away = !near;
    if (near) {
      this.here = f.t;
      if ((f.speed ?? 0) >= GLIDING && distanceToLines(f, LINE) <= LINE) this.skied = f.t;
    }
    return near;
  }

  /** Why the day is over, or null while it isn't. */
  over(now: number): Reason | null {
    if (this.away && this.here !== null && now - this.here >= AWAY_MS) return 'left';
    return now - this.skied >= QUIET_MS ? 'quiet' : null;
  }
}
