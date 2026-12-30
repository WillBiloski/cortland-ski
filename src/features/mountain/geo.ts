/** Flat-earth maths around the mountain. Good to a few centimetres at this size. */
export type LatLon = readonly [lat: number, lon: number];
export type XY = readonly [x: number, y: number];

const ORIGIN: LatLon = [42.502, -76.14];
const M_PER_LAT = 111_132;
const M_PER_LON = 111_320 * Math.cos((ORIGIN[0] * Math.PI) / 180);

/** Metres east and north of a fixed point on the mountain. */
export function toXY(lat: number, lon: number): XY {
  return [(lon - ORIGIN[1]) * M_PER_LON, (lat - ORIGIN[0]) * M_PER_LAT];
}

export const fromXY = ([x, y]: XY): LatLon => [ORIGIN[0] + y / M_PER_LAT, ORIGIN[1] + x / M_PER_LON];

export function metresBetween(a: LatLon, b: LatLon): number {
  const [ax, ay] = toXY(a[0], a[1]);
  const [bx, by] = toXY(b[0], b[1]);
  return Math.hypot(ax - bx, ay - by);
}

export interface Polyline {
  points: XY[];
  /** Distance along the line at each point. */
  along: number[];
  length: number;
  box: { minX: number; minY: number; maxX: number; maxY: number };
}

export function toPolyline(line: readonly (readonly number[])[]): Polyline {
  const points = line.map(p => toXY(p[0]!, p[1]!));
  const along = [0];
  for (let i = 1; i < points.length; i++) {
    const [ax, ay] = points[i - 1]!;
    const [bx, by] = points[i]!;
    along.push(along[i - 1]! + Math.hypot(bx - ax, by - ay));
  }
  const xs = points.map(p => p[0]);
  const ys = points.map(p => p[1]);
  return {
    points,
    along,
    length: along[along.length - 1]!,
    box: { minX: Math.min(...xs), minY: Math.min(...ys), maxX: Math.max(...xs), maxY: Math.max(...ys) },
  };
}

export interface Nearest {
  distance: number;
  /** How far down the line the closest point is, in metres. */
  along: number;
  /** Unit direction of the line there. */
  dir: XY;
}

// The two functions below run hundreds of thousands of times for a day's
// skiing. They index into points instead of destructuring them, because
// destructuring an array goes through an iterator and is many times slower.

/** Closest point on a line, or null when it is further away than `within`. */
export function nearestOn(line: Polyline, at: XY, within: number): Nearest | null {
  const { box, points, along } = line;
  const x = at[0];
  const y = at[1];
  if (x < box.minX - within || x > box.maxX + within || y < box.minY - within || y > box.maxY + within) {
    return null;
  }
  let best = within * within;
  let segment = 0;
  let part = 0;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1]!;
    const b = points[i]!;
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const len2 = dx * dx + dy * dy;
    if (len2 === 0) continue;
    const t = Math.min(1, Math.max(0, ((x - a[0]) * dx + (y - a[1]) * dy) / len2));
    const ex = a[0] + t * dx - x;
    const ey = a[1] + t * dy - y;
    const d2 = ex * ex + ey * ey;
    if (d2 <= best) { best = d2; segment = i; part = t; }
  }
  if (!segment) return null;
  const a = points[segment - 1]!;
  const b = points[segment]!;
  const len = along[segment]! - along[segment - 1]!;
  return {
    distance: Math.sqrt(best),
    along: along[segment - 1]! + part * len,
    dir: [(b[0] - a[0]) / len, (b[1] - a[1]) / len],
  };
}

export interface IndexHit extends Nearest {
  /** Position of the line in the list the index was built from. */
  line: number;
}

/**
 * Looks up every line near a point without measuring all of them. Segments are
 * filed under the grid squares they come within `reach` of.
 */
export function buildIndex(lines: Polyline[], reach: number): (at: XY) => IndexHit[] {
  const size = reach;
  const key = (cx: number, cy: number) => cx * 100_000 + cy;
  const cells = new Map<number, [line: number, segment: number][]>();
  lines.forEach((line, l) => {
    for (let i = 1; i < line.points.length; i++) {
      const [ax, ay] = line.points[i - 1]!;
      const [bx, by] = line.points[i]!;
      const x1 = Math.floor((Math.max(ax, bx) + reach) / size);
      const y1 = Math.floor((Math.max(ay, by) + reach) / size);
      for (let cx = Math.floor((Math.min(ax, bx) - reach) / size); cx <= x1; cx++) {
        for (let cy = Math.floor((Math.min(ay, by) - reach) / size); cy <= y1; cy++) {
          const k = key(cx, cy);
          const cell = cells.get(k);
          if (cell) cell.push([l, i]);
          else cells.set(k, [[l, i]]);
        }
      }
    }
  });
  return at => {
    const x = at[0];
    const y = at[1];
    const hits: IndexHit[] = [];
    const cell = cells.get(key(Math.floor(x / size), Math.floor(y / size)));
    if (!cell) return hits;
    // Segments of one line sit next to each other in a cell, so one pass is enough.
    for (let n = 0; n < cell.length; n++) {
      const l = cell[n]![0];
      const i = cell[n]![1];
      const line = lines[l]!;
      const a = line.points[i - 1]!;
      const b = line.points[i]!;
      const dx = b[0] - a[0];
      const dy = b[1] - a[1];
      const len2 = dx * dx + dy * dy;
      if (len2 === 0) continue;
      const t = Math.min(1, Math.max(0, ((x - a[0]) * dx + (y - a[1]) * dy) / len2));
      const ex = a[0] + t * dx - x;
      const ey = a[1] + t * dy - y;
      const distance = Math.sqrt(ex * ex + ey * ey);
      if (distance > reach) continue;
      const len = Math.sqrt(len2);
      const last = hits[hits.length - 1];
      if (last && last.line === l) {
        if (distance >= last.distance) continue;
        hits.pop();
      }
      hits.push({ line: l, distance, along: line.along[i - 1]! + t * len, dir: [dx / len, dy / len] });
    }
    return hits;
  };
}
