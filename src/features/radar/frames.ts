import { BASE } from '@/features/mountain';

/**
 * Radar pictures of the last hour. The app draws its own map and lays these on
 * top, so they show up the same on every phone.
 *
 * Main source: NOAA's quality-controlled national mosaic. Echoes from the
 * ground, birds and wind farms are already removed, so a clear sky is a clear
 * map. New pictures arrive about every two minutes.
 *
 * Backup: the NEXRAD composite served by Iowa State's Mesonet, every five
 * minutes. It isn't filtered, so it can show specks on a dry day.
 */
export type Source = 'NOAA' | 'NEXRAD';
export interface Radar {
  source: Source;
  /** When each picture was taken, oldest first. */
  times: number[];
  /** How hard it's coming down at Greek Peak, or null when that isn't known. */
  here: Strength | null;
}
export type Strength = 'none' | 'very light' | 'light' | 'steady' | 'heavy';

/** Miles from side to side. Greek Peak is in the middle of each. Also written in scripts/build-radar-map.mjs. */
export const ACROSS = { near: 90, region: 300, wide: 900 } as const;
export type Range = keyof typeof ACROSS;
/** Height of the map over its width. The outlines go up to 1.2. */
export const SHAPE = 1.05;

const NOAA = 'https://opengeo.ncep.noaa.gov/geoserver/conus/conus_bref_qcd/ows';
const LAYER = 'conus_bref_qcd';
const MESONET = 'https://mesonet.agron.iastate.edu';
const STEP_MS = 5 * 60_000;
const FRAMES = 12;
const TOO_OLD_MS = 45 * 60_000;

/** NOAA's reflectivity colours, light to heavy. */
export const SCALE = ['#536AA3', '#5085B7', '#58C1B8', '#30D65B', '#0CAF11', '#0A730C', '#F4CA17', '#F4B217', '#D00808', '#A90808'];

const R = 6_378_137;
export function mercator([lat, lon]: readonly [number, number]): [number, number] {
  return [(lon * Math.PI * R) / 180, R * Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360))];
}
const [CX, CY] = mercator(BASE);
/** Mercator metres from the middle to the side. They're longer than real ones this far north. */
const half = (range: Range) => (ACROSS[range] * 1609.344) / Math.cos((BASE[0] * Math.PI) / 180) / 2;

/** Where a place is on the map, from 0 to 1 across and down. */
export function spot(at: readonly [number, number], range: Range): { x: number; y: number } {
  const [x, y] = mercator(at);
  const w = half(range) * 2;
  return { x: (x - CX) / w + 0.5, y: (CY - y) / (w * SHAPE) + 0.5 };
}

const wms = (base: string, layer: string, box: string, more: string) =>
  `${base}?service=WMS&version=1.1.1&layers=${layer}&styles=&srs=EPSG:3857&bbox=${box}&${more}`;

export function picture(source: Source, time: number, range: Range): string {
  const w = half(range);
  const box = [CX - w, CY - w * SHAPE, CX + w, CY + w * SHAPE].map(Math.round).join(',');
  const more = `request=GetMap&format=image/png&transparent=true&width=800&height=${800 * SHAPE}&time=${new Date(time).toISOString()}`;
  return source === 'NOAA' ? wms(NOAA, LAYER, box, more) : wms(`${MESONET}/cgi-bin/wms/nexrad/n0q-t.cgi`, 'nexrad-n0q-wmst', box, more);
}

/** From the service's list of pictures, the last hour at about five-minute steps. */
export function noaaTimes(capabilities: string): number[] {
  const list = /<Dimension[^>]*name="time"[^>]*>([^<]*)</.exec(capabilities)?.[1] ?? '';
  const times = list.split(',').map(s => Date.parse(s.trim())).filter(Number.isFinite).sort((a, b) => a - b);
  const newest = times.at(-1);
  if (newest === undefined) return [];
  const picked = new Set<number>();
  for (let i = FRAMES - 1; i >= 0; i--) {
    const want = newest - i * STEP_MS;
    const near = times.reduce((best, t) => (Math.abs(t - want) < Math.abs(best - want) ? t : best));
    if (Math.abs(near - want) < STEP_MS) picked.add(near);
  }
  return [...picked];
}

/** The colour at one spot on the map, as how hard it's coming down. */
export function strength([r, g, b, a]: readonly number[]): Strength {
  if (!a || r === undefined || g === undefined || b === undefined) return 'none';
  if (Math.max(r, g, b) - Math.min(r, g, b) < 40) return 'very light'; // the grays under the coloured scale
  const off = SCALE.map(c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)).reduce((n, v, i) => n + (v - [r, g, b][i]!) ** 2, 0));
  const i = off.indexOf(Math.min(...off));
  return i < 3 ? 'light' : i < 6 ? 'steady' : 'heavy';
}

async function atGreekPeak(time: number, signal: AbortSignal): Promise<Strength | null> {
  const box = [CX - 5000, CY - 5000, CX + 5000, CY + 5000].map(Math.round).join(',');
  const more = `request=GetFeatureInfo&query_layers=${LAYER}&info_format=application/json&width=11&height=11&x=5&y=5&time=${new Date(time).toISOString()}`;
  try {
    const res = await fetch(wms(NOAA, LAYER, box, more), { signal });
    const p = (await res.json())?.features?.[0]?.properties;
    return typeof p?.ALPHA_BAND === 'number' ? strength([p.RED_BAND, p.GREEN_BAND, p.BLUE_BAND, p.ALPHA_BAND]) : null;
  } catch {
    return null; // the pictures still say it
  }
}

async function noaa(signal: AbortSignal): Promise<Radar> {
  const res = await fetch(`${NOAA}?service=WMS&version=1.3.0&request=GetCapabilities`, { signal });
  if (!res.ok) throw new Error(`NOAA answered ${res.status}`);
  const times = noaaTimes(await res.text());
  const newest = times.at(-1);
  if (!newest) throw new Error('NOAA listed no radar pictures');
  if (Date.now() - newest > TOO_OLD_MS) throw new Error('NOAA is behind');
  return { source: 'NOAA', times, here: await atGreekPeak(newest, signal) };
}

/** The hour ending at the newest composite. */
export function nexradTimes(newest: number): number[] {
  const last = Math.floor(newest / STEP_MS) * STEP_MS;
  return Array.from({ length: FRAMES }, (_, i) => last - (FRAMES - 1 - i) * STEP_MS);
}

async function nexrad(signal: AbortSignal): Promise<Radar> {
  const res = await fetch(`${MESONET}/data/gis/images/4326/USCOMP/n0q_0.json`, { signal });
  if (!res.ok) throw new Error(`NEXRAD answered ${res.status}`);
  const newest = Date.parse((await res.json())?.meta?.valid);
  if (!Number.isFinite(newest)) throw new Error('NEXRAD gave no time');
  if (Date.now() - newest > TOO_OLD_MS) throw new Error('The radar pictures are out of date');
  return { source: 'NEXRAD', times: nexradTimes(newest), here: null };
}

let skipNoaaUntil = 0;
/** For when NOAA lists pictures but won't hand them over. */
export function preferBackup() {
  skipNoaaUntil = Date.now() + 15 * 60_000;
}

export async function loadRadar(signal: AbortSignal): Promise<Radar> {
  if (Date.now() < skipNoaaUntil) return nexrad(signal);
  try {
    return await noaa(signal);
  } catch (e) {
    if (signal.aborted) throw e;
    return nexrad(signal);
  }
}
