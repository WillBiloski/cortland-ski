import { analyze, collectedTrails } from './analyze';
import type { Fix, Session } from './types';

/** Adds up sessions recorded one after another. */
export function combine(a: Session, b: Session): Session {
  const runs = [...a.runs, ...b.runs];
  const distM = a.distM + b.distM;
  const movingS = a.movingS + b.movingS;
  return {
    start: a.start || b.start,
    end: Math.max(a.end, b.end),
    runs,
    rides: [...a.rides, ...b.rides],
    hikedM: a.hikedM + b.hikedM,
    dropM: a.dropM + b.dropM,
    distM,
    topMps: Math.max(a.topMps, b.topMps),
    avgMps: movingS ? distM / movingS : 0,
    movingS,
    liftS: a.liftS + b.liftS,
    collected: collectedTrails(runs),
  };
}

/**
 * Keeps totals current while recording without redoing the whole day.
 *
 * Once a second lift ride is under way, everything before it is finished and
 * can't change, so it is banked and only the rest is worked out again.
 */
export class LiveSession {
  private banked: Session = analyze([]);
  private tail: Fix[] = [];

  add(fixes: readonly Fix[]) {
    this.tail.push(...fixes);
  }

  get last(): Fix | null {
    return this.tail[this.tail.length - 1] ?? null;
  }

  read(): Session {
    const recent = analyze(this.tail);
    const total = combine(this.banked, recent);
    const cut = recent.rides[recent.rides.length - 1];
    if (cut && recent.rides.length > 1) {
      this.banked = combine(this.banked, analyze(this.tail.filter(f => f.t < cut.start)));
      this.tail = this.tail.filter(f => f.t >= cut.start - 5000);
    }
    return total;
  }
}
