import { getTrail, groundHeight, LIFTS, type Lift } from '@/features/mountain';
import { nearestOn, toXY } from '@/features/mountain/geo';
import { matchTrails, shareOnTrails, type Sample } from './match';
import type { Fix, Ride, Run, Session } from './types';

/** Raise this when results change, and saved days are worked out again. */
export const ANALYSIS = 2;

const MAX_ERROR = 50; // drop readings vaguer than this, metres
const MAX_SPEED = 40; // 89 mph; anything faster is a glitch
const NEAR_LIFT = 25;
const TURN = 12; // height change that counts as really going up or down, metres
const TURN_BEGINNER = 4; // the same, next to the carpets
const MOVING = 1; // slower than this is standing around, metres per second
const GLIDING = 2.5; // faster than shuffling through a lift line, metres per second
const FLAT = 4; // height change that still counts as a flat run-in or run-out, metres
const LONG_GAP = 20; // seconds without a reading
const COLLECT_SHARE = 1 / 3;

const median3 = (a: number, b: number, c: number) => Math.max(Math.min(a, b), Math.min(Math.max(a, b), c));

/** Drops bad readings and anything away from the mountain, then smooths the rest. */
export function clean(fixes: readonly Fix[]): Sample[] {
  const kept: { fix: Fix; x: number; y: number; h: number }[] = [];
  let rejected = 0;
  for (const fix of [...fixes].sort((a, b) => a.t - b.t)) {
    if (fix.acc !== null && fix.acc > MAX_ERROR) continue;
    const h = groundHeight(fix.lat, fix.lon);
    if (h === null) continue;
    const [x, y] = toXY(fix.lat, fix.lon);
    const last = kept[kept.length - 1];
    if (last) {
      const dt = (fix.t - last.fix.t) / 1000;
      if (dt <= 0) continue;
      const jumped = Math.hypot(x - last.x, y - last.y) / dt > MAX_SPEED;
      // One bad reading is a glitch. Several in a row mean the earlier one was wrong.
      if (jumped && ++rejected < 5) continue;
    }
    rejected = 0;
    kept.push({ fix, x, y, h });
  }

  const raw = kept.map(({ fix, x, y }, i) => {
    if (fix.speed !== null && fix.speed >= 0 && fix.speed <= MAX_SPEED) return fix.speed;
    const prev = kept[i - 1];
    if (!prev) return 0;
    const v = Math.hypot(x - prev.x, y - prev.y) / ((fix.t - prev.fix.t) / 1000);
    return v <= MAX_SPEED ? v : 0;
  });

  return kept.map(({ fix, x, y, h }, i) => {
    const a = kept[i - 1];
    const b = kept[i + 1];
    const together = a && b && b.fix.t - a.fix.t < LONG_GAP * 1000;
    return {
      t: fix.t,
      xy: together ? [(a.x + 2 * x + b.x) / 4, (a.y + 2 * y + b.y) / 4] : [x, y],
      h: together ? (a.h + 2 * h + b.h) / 4 : h,
      // A single fast reading between two slow ones is noise, so take the middle of three.
      v: a && b ? median3(raw[i - 1]!, raw[i]!, raw[i + 1]!) : Math.min(raw[i]!, raw[i - 1] ?? raw[i + 1] ?? 0),
    };
  });
}

interface Span { a: number; b: number; lift: Lift | null; off: number }

/** Finds rides up one lift: staying near the cable while moving steadily towards the top. */
function ridesOn(lift: Lift, s: Sample[]): Span[] {
  const spans: Span[] = [];
  const need = Math.max(20, lift.lengthM * 0.5);
  let lo = Infinity;
  let hi = -Infinity;
  let a = -1;
  let b = -1;
  let lastNear = -1;
  let sum = 0;
  let count = 0;

  const close = () => {
    if (a >= 0 && hi - lo >= need) {
      const secs = (s[b]!.t - s[a]!.t) / 1000;
      const speed = (hi - lo) / Math.max(1, secs);
      if (speed > 0.3 && speed < 7) spans.push({ a, b, lift, off: sum / count });
    }
    lo = Infinity; hi = -Infinity; a = -1; b = -1; sum = 0; count = 0;
  };

  for (let i = 0; i < s.length; i++) {
    const near = nearestOn(lift.shape, s[i]!.xy, NEAR_LIFT);
    if (!near) {
      if (a >= 0 && s[i]!.t - s[lastNear]!.t > 45_000) close();
      continue;
    }
    lastNear = i;
    if (near.along < hi - 30) close(); // heading back down
    if (near.along <= lo + 4 && hi - lo < 15) { // still at the bottom, maybe queuing
      a = i; lo = Math.min(lo, near.along); hi = Math.max(near.along, lo); b = i; sum = 0; count = 0;
    }
    if (near.along > hi + 2) { hi = near.along; b = i; }
    sum += near.distance;
    count++;
  }
  close();
  return spans;
}

function findRides(s: Sample[]): Span[] {
  const all = LIFTS.flatMap(l => ridesOn(l, s)).sort((p, q) => p.off - q.off);
  const chosen: Span[] = [];
  for (const span of all) { // neighbouring lifts: keep the one that fits best
    if (!chosen.some(c => span.a < c.b && c.a < span.b)) chosen.push(span);
  }
  return chosen.sort((p, q) => p.a - q.a);
}

/** Splits a stretch into climbs and descents, ignoring wobbles smaller than `turn`. */
function slopes(s: Sample[], a: number, b: number, turn: number): { a: number; b: number; dh: number }[] {
  const out: { a: number; b: number; dh: number }[] = [];
  let start = a;
  let low = a;
  let high = a;
  let dir = 0;
  const push = (to: number) => { if (to > start) out.push({ a: start, b: to, dh: s[to]!.h - s[start]!.h }); start = to; };
  for (let i = a + 1; i <= b; i++) {
    const h = s[i]!.h;
    if (h > s[high]!.h) high = i;
    if (h < s[low]!.h) low = i;
    if (dir >= 0 && s[high]!.h - h >= turn) { // was climbing or undecided, now going down
      if (dir > 0 || high > start) push(high);
      dir = -1; low = i; high = i;
    } else if (dir <= 0 && h - s[low]!.h >= turn) {
      if (dir < 0 || low > start) push(low);
      dir = 1; low = i; high = i;
    }
  }
  push(dir < 0 ? low : dir > 0 ? high : b);
  return out.filter(o => Math.abs(o.dh) >= turn);
}

/** A climb with no lift track: skis on feet, or a lift the GPS missed. */
function guessLift(s: Sample[], a: number, b: number): Lift | null | undefined {
  const secs = (s[b]!.t - s[a]!.t) / 1000;
  if ((s[b]!.h - s[a]!.h) / Math.max(1, secs) < 0.35) return undefined; // too slow for a lift
  const gap = (p: Sample, q: readonly [number, number]) => Math.hypot(p.xy[0] - q[0], p.xy[1] - q[1]);
  return LIFTS.find(l => gap(s[a]!, l.shape.points[0]!) < 90
    && gap(s[b]!, l.shape.points[l.shape.points.length - 1]!) < 90) ?? null;
}

/** `first` and `last` are as far as the run may stretch: the lift rides either side of it. */
function buildRun(all: Sample[], a: number, b: number, first: number, last: number, lift: string | null): Run | null {
  // The highest and lowest readings aren't where the skiing starts and stops.
  // Take in flat stretches that were skied, and leave out standing around.
  const top = all[a]!.h;
  const bottom = all[b]!.h;
  const together = (i: number) => all[i + 1]!.t - all[i]!.t < LONG_GAP * 1000;
  while (a > first && all[a - 1]!.v >= GLIDING && all[a - 1]!.h > top - FLAT && together(a - 1)) a--;
  while (b < last && all[b + 1]!.v >= GLIDING && all[b + 1]!.h < bottom + FLAT && together(b)) b++;
  while (a < b && all[a]!.v < GLIDING && all[a + 1]!.h > top - 1.5) a++;
  while (b > a && all[b]!.v < GLIDING && all[b - 1]!.h < bottom + 1.5) b--;
  const s = all.slice(a, b + 1);
  if (s.length < 5 || shareOnTrails(s) < 0.5) return null;

  let distM = 0;
  let movingS = 0;
  for (let i = 1; i < s.length; i++) {
    const p = s[i - 1]!;
    const q = s[i]!;
    const flat = Math.hypot(q.xy[0] - p.xy[0], q.xy[1] - p.xy[1]);
    const d = Math.hypot(flat, q.h - p.h);
    const dt = (q.t - p.t) / 1000;
    distM += d;
    if (d / dt >= MOVING) movingS += dt;
  }
  if (movingS < 5) return null;
  return {
    start: s[0]!.t,
    end: s[s.length - 1]!.t,
    movingS,
    dropM: s[0]!.h - s[s.length - 1]!.h,
    distM,
    topMps: Math.max(...s.map(p => p.v)),
    avgMps: distM / movingS,
    lift,
    parts: matchTrails(s),
  };
}

/** Joins ranges like [0, 0.4] and [0.3, 0.6] and returns how much they cover. */
function covered(ranges: [number, number][]): number {
  let total = 0;
  let end = -Infinity;
  for (const [a, b] of ranges.sort((p, q) => p[0] - q[0])) {
    total += Math.max(0, b - Math.max(a, end));
    end = Math.max(end, b);
  }
  return total;
}

export function collectedTrails(runs: readonly Run[]): string[] {
  const ranges = new Map<string, [number, number][]>();
  for (const part of runs.flatMap(r => r.parts)) {
    if (!part.trail) continue;
    ranges.set(part.trail, [...(ranges.get(part.trail) ?? []), [part.from, part.to]]);
  }
  return [...ranges]
    .filter(([id, r]) => getTrail(id) && covered(r) >= COLLECT_SHARE)
    .map(([id]) => id);
}

/** Turns raw GPS readings into runs, lift rides and totals. */
export function analyze(fixes: readonly Fix[]): Session {
  const s = clean(fixes);
  const runs: Run[] = [];
  const rides: Ride[] = [];
  let hikedM = 0;

  let from = 0;
  let lift: Lift | null = null;
  let rode = false;
  const spans = findRides(s);
  const between = (a: number, b: number) => {
    if (b <= a) return;
    const turn = lift && lift.riseM < 25 ? TURN_BEGINNER : TURN;
    for (const part of slopes(s, a, b, turn)) {
      if (part.dh < 0) {
        const run = buildRun(s, part.a, part.b, a, b, rode ? lift?.id ?? null : null);
        if (run) runs.push(run);
      } else {
        const guess = guessLift(s, part.a, part.b);
        if (guess === undefined) { hikedM += part.dh; rode = false; lift = null; continue; }
        lift = guess;
        rode = true;
        rides.push({ lift: guess?.id ?? null, start: s[part.a]!.t, end: s[part.b]!.t, riseM: part.dh });
      }
    }
  };
  for (const span of spans) {
    between(from, span.a);
    lift = span.lift;
    rode = true;
    rides.push({
      lift: span.lift?.id ?? null, start: s[span.a]!.t, end: s[span.b]!.t,
      riseM: Math.max(0, s[span.b]!.h - s[span.a]!.h),
    });
    from = span.b;
  }
  between(from, s.length - 1);

  const add = (f: (r: Run) => number) => runs.reduce((sum, r) => sum + f(r), 0);
  const distM = add(r => r.distM);
  const movingS = add(r => r.movingS);
  const times = fixes.map(f => f.t);
  return {
    start: times.length ? times.reduce((a, b) => Math.min(a, b)) : 0,
    end: times.length ? times.reduce((a, b) => Math.max(a, b)) : 0,
    runs,
    rides,
    hikedM,
    dropM: add(r => r.dropM),
    distM,
    topMps: runs.reduce((m, r) => Math.max(m, r.topMps), 0),
    avgMps: movingS ? distM / movingS : 0,
    movingS,
    liftS: rides.reduce((sum, r) => sum + (r.end - r.start) / 1000, 0),
    collected: collectedTrails(runs),
  };
}
