import mountain from '@/data/mountain.json';
import dem from '@/data/dem.json';
import { toPolyline, type LatLon, type Polyline } from './geo';

export type { LatLon } from './geo';

export type Level = 'green' | 'blue' | 'black' | 'double_black';

export interface Trail {
  id: string;
  name: string;
  /** Rows on the resort's conditions page that this trail covers. Empty if it isn't listed. */
  siteNames: string[];
  level: Level;
  glade: boolean;
  lengthM: number;
  dropM: number;
  lines: LatLon[][];
  shapes: Polyline[];
}

export interface Lift {
  id: string;
  name: string;
  siteName: string;
  lengthM: number;
  riseM: number;
  line: LatLon[];
  shape: Polyline;
}

export interface Place {
  name: string;
  kind: string;
  at: LatLon;
}

export const TRAILS: Trail[] = mountain.trails.map(t => ({
  ...t,
  level: t.level as Level,
  lines: t.lines as unknown as LatLon[][],
  shapes: t.lines.map(toPolyline),
}));

export const LIFTS: Lift[] = mountain.lifts.map(l => ({
  ...l,
  line: l.line as unknown as LatLon[],
  shape: toPolyline(l.line),
}));

export const PLACES: Place[] = mountain.places as unknown as Place[];

/** The trails that count towards "every trail on the mountain". */
export const LISTED_TRAILS = TRAILS.filter(t => t.siteNames.length > 0);

export const LEVELS: Level[] = ['green', 'blue', 'black', 'double_black'];
export const LEVEL_NAME: Record<Level, string> = {
  green: 'Easier',
  blue: 'More difficult',
  black: 'Most difficult',
  double_black: 'Expert only',
};

const trailById = new Map(TRAILS.map(t => [t.id, t]));
const trailBySite = new Map(TRAILS.flatMap(t => t.siteNames.map(n => [n.toLowerCase(), t] as const)));
const liftById = new Map(LIFTS.map(l => [l.id, l]));

export const getTrail = (id: string) => trailById.get(id);
export const getLift = (id: string) => liftById.get(id);
export const trailForSiteName = (name: string) => trailBySite.get(name.toLowerCase());

export const BASE: LatLon = [42.5082, -76.1452];

let cells: Int16Array | null = null;
function grid(): Int16Array {
  if (!cells) {
    const bytes = Uint8Array.from(atob(dem.decimetres), c => c.charCodeAt(0));
    cells = new Int16Array(bytes.buffer);
  }
  return cells;
}

/**
 * Ground height in metres, or null off the map.
 *
 * Phones report altitude to within 10 to 20 metres, which is too rough for
 * counting vertical. Looking up the ground under a position is far steadier.
 */
export function groundHeight(lat: number, lon: number): number | null {
  const y = (dem.north - lat) / dem.step - 0.5;
  const x = (lon - dem.west) / dem.step - 0.5;
  if (y < 0 || x < 0 || y >= dem.rows - 1 || x >= dem.cols - 1) return null;
  const r = Math.floor(y);
  const c = Math.floor(x);
  const dy = y - r;
  const dx = x - c;
  const h = grid();
  const at = (i: number, j: number) => h[i * dem.cols + j]! / 10;
  return (at(r, c) * (1 - dx) + at(r, c + 1) * dx) * (1 - dy)
    + (at(r + 1, c) * (1 - dx) + at(r + 1, c + 1) * dx) * dy;
}
