import { TRAILS } from '@/features/mountain';
import { buildIndex, type XY } from '@/features/mountain/geo';
import { isTimed, timeTrail } from './timing';
import type { TrailPart } from './types';

/**
 * Works out which trails a run followed.
 *
 * Picking the closest trail for each reading flickers wherever trails cross or
 * run side by side. This finds the cheapest route through the whole run
 * instead: being far from a trail costs a little for every reading, and
 * changing trail costs a lot once, so a change needs several readings to agree.
 */

export interface Sample {
  t: number;
  xy: XY;
  /** Ground height in metres. */
  h: number;
  /** Speed in metres per second. */
  v: number;
}

const REACH = 60; // ignore trails further away than this, metres
const SIGMA = 12; // GPS error plus half a trail's width, metres
const OFF_COST = 4.2; // same as being about 35 m from a trail
const CHANGE_COST = 8;
const HEADING_SPAN = 20; // look this far each way for direction, past the width of a turn
const MIN_PART = 40; // shorter than this is crossing a trail, not skiing it

const OFF = -1;

/** Every trail line, with the trail it belongs to and how much of the trail comes before it. */
const LINES = TRAILS.flatMap((trail, id) => {
  let before = 0;
  return trail.shapes.map(shape => {
    const entry = { id, before, shape };
    before += shape.length;
    return entry;
  });
});
const nearbyLines = buildIndex(LINES.map(l => l.shape), REACH);
const TOTAL = TRAILS.map(t => t.shapes.reduce((sum, s) => sum + s.length, 0));

interface Hit {
  cost: number;
  /** Position along the trail's lines joined end to end, metres. */
  along: number;
}

function step(a: Sample, b: Sample): number {
  const dx = a.xy[0] - b.xy[0];
  const dy = a.xy[1] - b.xy[1];
  return Math.sqrt(dx * dx + dy * dy);
}

function heading(samples: Sample[], i: number): XY | null {
  let a = i;
  let b = i;
  const at = samples[i]!;
  const far = (j: number) => step(samples[j]!, at) >= HEADING_SPAN;
  while (a > 0 && !far(a)) a--;
  while (b < samples.length - 1 && !far(b)) b++;
  const dx = samples[b]!.xy[0] - samples[a]!.xy[0];
  const dy = samples[b]!.xy[1] - samples[a]!.xy[1];
  const len = Math.hypot(dx, dy);
  return len < 10 ? null : [dx / len, dy / len];
}

function hitsAt(samples: Sample[], i: number): Map<number, Hit> {
  const { xy } = samples[i]!;
  const dir = heading(samples, i);
  const hits = new Map<number, Hit>();
  for (const near of nearbyLines(xy)) {
    const { id, before } = LINES[near.line]!;
    const turn = dir ? 1 - (dir[0] * near.dir[0] + dir[1] * near.dir[1]) : 0;
    const cost = (near.distance / SIGMA) ** 2 / 2 + turn;
    const known = hits.get(id);
    if (!known || cost < known.cost) hits.set(id, { cost, along: before + near.along });
  }
  return hits;
}

export function matchTrails(samples: Sample[]): TrailPart[] {
  if (samples.length < 2) return [];
  const hits = samples.map((_, i) => hitsAt(samples, i));

  // Cheapest way to be on each trail at each reading, and where it came from.
  let costs = new Map<number, number>([[OFF, OFF_COST]]);
  hits[0]!.forEach((h, id) => costs.set(id, h.cost));
  const cameFrom: Map<number, number>[] = [new Map()];
  for (let i = 1; i < samples.length; i++) {
    let best = OFF;
    costs.forEach((c, id) => { if (c < (costs.get(best) ?? Infinity)) best = id; });
    const bestCost = costs.get(best)!;
    const next = new Map<number, number>();
    const from = new Map<number, number>();
    const consider = (id: number, cost: number) => {
      const stay = costs.get(id) ?? Infinity;
      const change = bestCost + CHANGE_COST;
      next.set(id, cost + Math.min(stay, change));
      from.set(id, stay <= change ? id : best);
    };
    consider(OFF, OFF_COST);
    hits[i]!.forEach((h, id) => consider(id, h.cost));
    costs = next;
    cameFrom.push(from);
  }

  let at = OFF;
  costs.forEach((c, id) => { if (c < (costs.get(at) ?? Infinity)) at = id; });
  const path = new Array<number>(samples.length);
  for (let i = samples.length - 1; i >= 0; i--) {
    path[i] = at;
    at = cameFrom[i]!.get(at) ?? at;
  }

  // Group readings on the same trail.
  type Group = { id: number; a: number; b: number };
  const groups: Group[] = [];
  path.forEach((id, i) => {
    const last = groups[groups.length - 1];
    if (last && last.id === id) last.b = i;
    else groups.push({ id, a: i, b: i });
  });

  const describe = ({ id, a, b }: Group): TrailPart & Group => {
    let distM = 0;
    let topMps = 0;
    let lo = Infinity;
    let hi = -Infinity;
    for (let i = a; i <= b; i++) {
      if (i > 0) distM += step(samples[i - 1]!, samples[i]!);
      topMps = Math.max(topMps, samples[i]!.v);
      const along = hits[i]!.get(id)?.along;
      if (along !== undefined) { lo = Math.min(lo, along); hi = Math.max(hi, along); }
    }
    const trail = TRAILS[id];
    const total = TOTAL[id] ?? 1;
    return {
      id, a, b,
      trail: trail?.id ?? null,
      distM,
      topMps,
      from: trail ? lo / total : 0,
      to: trail ? hi / total : 0,
    };
  };

  // Judge by how much of the trail was covered, not by distance moved. One long
  // step between readings can land next to a trail without following it.
  const longEnough = (p: TrailPart) => {
    const total = TOTAL[TRAILS.findIndex(t => t.id === p.trail)];
    return total === undefined
      ? p.distM >= MIN_PART
      : (p.to - p.from) * total >= Math.min(MIN_PART, total / 2);
  };

  const merged: (TrailPart & Group)[] = [];
  for (const part of groups.map(describe).filter(longEnough)) {
    const last = merged[merged.length - 1];
    if (last && last.trail === part.trail) {
      last.distM += part.distM;
      last.topMps = Math.max(last.topMps, part.topMps);
      last.from = Math.min(last.from, part.from);
      last.to = Math.max(last.to, part.to);
      last.b = part.b;
    } else {
      merged.push(part);
    }
  }
  return merged.map(({ id, a, b, ...part }) => {
    const trail = TRAILS[id];
    if (!trail || !isTimed(trail)) return part;
    // A few readings either side, because the marks can fall just outside the match.
    const from = Math.max(0, a - 10);
    const window = samples.slice(from, b + 11);
    const timing = timeTrail(window, window.map((_, i) => hits[from + i]!.get(id)?.along ?? null), TOTAL[id]!);
    return timing ? { ...part, timing } : part;
  });
}

/** Share of readings close enough to a trail to be skiing rather than, say, driving past. */
export function shareOnTrails(samples: Sample[]): number {
  return samples.filter(s => nearbyLines(s.xy).length > 0).length / Math.max(1, samples.length);
}
