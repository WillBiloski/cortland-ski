import { LIFTS, PLACES, TRAILS, type LatLon } from '.';
import { metresBetween, nearestOn, toXY } from './geo';

/** Something on the map with a name. Places are known by their name, friends by their account. */
export interface Feature {
  kind: 'trail' | 'lift' | 'place' | 'friend';
  id: string;
}

export const same = (a: Feature | null | undefined, b: Feature | null | undefined) =>
  !!a && !!b && a.kind === b.kind && a.id === b.id;

/** Lifts long enough to get a badge at the bottom station. */
export const BADGED_LIFTS = LIFTS.filter(l => l.lengthM > 200);

export interface Badge { feature: Feature; at: LatLon }

const BADGES: Badge[] = [
  ...BADGED_LIFTS.map(l => ({ feature: { kind: 'lift', id: l.id } as const, at: l.line[0]! })),
  ...PLACES.map(p => ({ feature: { kind: 'place', id: p.name } as const, at: p.at })),
];

/**
 * What a tap on the map was meant for, best guess first.
 *
 * Trails are drawn closer together than a fingertip is wide, so this returns
 * everything within `reachM` and lets the screen offer the rest. A badge sits
 * on top of the lines, so a tap within `badgeM` of one always means the badge.
 */
export function featuresNear(at: LatLon, reachM: number, badgeM: number, more: readonly Badge[] = []): Feature[] {
  const xy = toXY(at[0], at[1]);
  const hits: { feature: Feature; distance: number }[] = [];
  for (const { feature, at: spot } of [...more, ...BADGES]) {
    const distance = metresBetween(at, spot);
    if (distance <= badgeM) hits.push({ feature, distance: distance - badgeM });
  }
  for (const t of TRAILS) {
    const near = t.shapes.map(s => nearestOn(s, xy, reachM)?.distance ?? Infinity);
    hits.push({ feature: { kind: 'trail', id: t.id }, distance: Math.min(...near) });
  }
  for (const l of LIFTS) {
    hits.push({ feature: { kind: 'lift', id: l.id }, distance: nearestOn(l.shape, xy, reachM)?.distance ?? Infinity });
  }
  return hits
    .filter(h => h.distance <= reachM)
    .sort((a, b) => a.distance - b.distance)
    .map(h => h.feature)
    .filter((f, i, all) => all.findIndex(g => same(f, g)) === i);
}
