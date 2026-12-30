import type { Trail } from '@/features/mountain';
import type { Sample } from './match';
import type { Timing } from './types';

/** The timed stretch, as shares of the trail's length. */
export const GATE_TOP = 0.1;
export const GATE_BOTTOM = 0.9;
export const STEPS = 20;

const MIN_LENGTH = 250; // GPS is good to a second or so, which would decide a shorter race
const LOST = 80; // metres of trail with no reading: the time can't be trusted
const STILL = 1; // slower than this is standing, metres per second

/** Trails worth racing the clock on: long enough, and drawn as a single line. */
export const isTimed = (t: Trail) => t.lengthM >= MIN_LENGTH && t.lines.length === 1;

/** Metres between the marks. */
export const timedLength = (t: Trail) => t.lengthM * (GATE_BOTTOM - GATE_TOP);

/**
 * Times one go down a trail. `along` says how far down the trail each reading
 * is, or null where it was too far away to tell.
 */
export function timeTrail(samples: readonly Sample[], along: readonly (number | null)[], length: number): Timing | null {
  const top = GATE_TOP * length;
  const bottom = GATE_BOTTOM * length;
  const pts = samples.flatMap((s, i) => {
    const d = along[i];
    return d === null || d === undefined ? [] : [{ s, d }];
  });

  // The last time past the top mark before first reaching the bottom one, so
  // waiting for friends above the mark, or climbing back up to it, costs nothing.
  let passed = false;
  const end = pts.findIndex(p => {
    passed ||= p.d <= top;
    return passed && p.d >= bottom;
  });
  if (end < 1) return null;
  let begin = end - 1;
  while (begin >= 0 && pts[begin]!.d > top) begin--;
  if (begin < 0) return null;

  const cross = (i: number, mark: number) => {
    const a = pts[i]!;
    const b = pts[i + 1]!;
    return a.s.t + (b.s.t - a.s.t) * (b.d > a.d ? Math.min(1, Math.max(0, (mark - a.d) / (b.d - a.d))) : 1);
  };

  const start = cross(begin, top);
  const splits = [0];
  let topMps = 0;
  let distM = 0;
  let stoppedS = 0;
  for (let i = begin; i < end; i++) {
    const a = pts[i]!;
    const b = pts[i + 1]!;
    if (b.d - a.d > LOST) return null;
    while (splits.length <= STEPS) {
      const mark = top + ((bottom - top) * splits.length) / STEPS;
      if (b.d < mark) break;
      splits.push((cross(i, mark) - start) / 1000);
    }
    const dt = (b.s.t - a.s.t) / 1000;
    const d = Math.hypot(b.s.xy[0] - a.s.xy[0], b.s.xy[1] - a.s.xy[1], b.s.h - a.s.h);
    distM += d;
    if (d / dt < STILL) stoppedS += dt;
    topMps = Math.max(topMps, a.s.v, b.s.v);
  }
  const seconds = splits[STEPS];
  if (splits.length !== STEPS + 1 || seconds === undefined || seconds < 5) return null;
  return { start: Math.round(start), seconds, topMps, distM, stoppedS, splits };
}
