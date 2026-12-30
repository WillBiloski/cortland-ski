import { getLift, getTrail, type LatLon } from '../src/features/mountain';
import { metresBetween } from '../src/features/mountain/geo';
import type { Fix } from '../src/features/tracking/types';

export type Leg =
  | { ride: string }
  | { ski: string[]; mps?: number }
  | { wait: number }
  | { walk: LatLon[]; mps: number };

/** Repeatable random numbers, so a failure can be reproduced. */
export function random(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function joinTrails(ids: string[]): LatLon[] {
  let path: LatLon[] = [];
  for (const id of ids) {
    const trail = getTrail(id);
    if (!trail) throw new Error(`No trail ${id}`);
    const line = trail.lines.flat();
    const end = path[path.length - 1];
    if (!end) { path = [...line]; continue; }
    // Join the next trail wherever it comes closest to the one before.
    let cut = path.length - 1;
    let join = 0;
    let best = Infinity;
    path.forEach((p, i) => line.forEach((q, j) => {
      const d = metresBetween(p, q);
      if (d < best) { best = d; cut = i; join = j; }
    }));
    path = [...path.slice(0, cut + 1), ...line.slice(join)];
  }
  return path;
}

/** Makes a believable GPS track: drifting error, turns, and a reading every five metres. */
export function simulate(legs: Leg[], { seed = 1, errorM = 4, start = Date.UTC(2027, 0, 9, 15) } = {}): Fix[] {
  const rnd = random(seed);
  const gauss = () => Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(2 * Math.PI * rnd());
  const fixes: Fix[] = [];
  let t = start;
  let ex = 0;
  let ey = 0;
  let last: LatLon | null = null;

  const emit = (p: LatLon, v: number, side: number) => {
    // GPS error wanders slowly rather than jumping around.
    ex = ex * 0.95 + gauss() * errorM * 0.31;
    ey = ey * 0.95 + gauss() * errorM * 0.31;
    const lat = p[0] + (ey + side * 0.5) / 111_132;
    const lon = p[1] + (ex + side) / 82_070;
    const here: LatLon = [lat, lon];
    if (last && metresBetween(last, here) < 5) return;
    last = here;
    fixes.push({ t, lat, lon, speed: Math.max(0, v + gauss() * 0.3), acc: errorM * 1.5 });
  };

  const follow = (path: LatLon[], mps: number, weave: number) => {
    let travelled = 0;
    let along = 0;
    let i = 1;
    let segStart = 0;
    while (i < path.length) {
      const a = path[i - 1]!;
      const b = path[i]!;
      const len = metresBetween(a, b);
      if (along - segStart > len) { segStart += len; i++; continue; }
      const f = len ? (along - segStart) / len : 0;
      const v = mps * (1 + 0.25 * Math.sin(travelled / 60));
      emit([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f], v, weave * Math.sin(travelled / 9));
      travelled += v;
      along += v;
      t += 1000;
    }
  };

  for (const leg of legs) {
    if ('ride' in leg) follow(getLift(leg.ride)!.line, 2.5, 0);
    else if ('ski' in leg) follow(joinTrails(leg.ski), leg.mps ?? 9, 7);
    else if ('walk' in leg) follow(leg.walk, leg.mps, 0);
    else {
      const at = last ?? getLift('visions-express')!.line[0]!;
      for (let s = 0; s < leg.wait; s++) { emit(at, 0, 0); t += 1000; }
    }
  }
  return fixes;
}
