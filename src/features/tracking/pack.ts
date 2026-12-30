import type { Fix } from './types';

/**
 * A day's GPS readings as compact text, for backups. Each number is stored as
 * the change since the reading before, which keeps a full day around 200 KB.
 */

const SCALE = [1, 1e6, 1e6, 100, 10] as const; // milliseconds, degrees, degrees, m/s, metres
const FORMAT = '1';

const values = (f: Fix) => [f.t, f.lat, f.lon, f.speed, f.acc];

export function packTrack(fixes: readonly Fix[]): string {
  const last = [0, 0, 0, 0, 0];
  const rows = fixes.map(f => values(f).map((v, i) => {
    if (v === null) return '';
    const n = Math.round(v * SCALE[i]!);
    const change = n - last[i]!;
    last[i] = n;
    return change.toString(36);
  }).join(' '));
  return [FORMAT, ...rows].join(',');
}

export function unpackTrack(text: string): Fix[] {
  const [format, ...rows] = text.split(',');
  if (format !== FORMAT) throw new Error('This backup was made by a newer version of the app');
  const last = [0, 0, 0, 0, 0];
  return rows.map(row => {
    const [t, lat, lon, speed, acc] = row.split(' ').map((part, i) => {
      if (part === '') return null;
      last[i] = last[i]! + parseInt(part, 36);
      return last[i]! / SCALE[i]!;
    });
    return { t: t!, lat: lat!, lon: lon!, speed: speed ?? null, acc: acc ?? null };
  });
}
