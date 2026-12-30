import { LIFTS, PLACES, TRAILS, type LatLon } from '../src/features/mountain';
import { nearestOn, toXY } from '../src/features/mountain/geo';
import { BADGED_LIFTS, featuresNear } from '../src/features/mountain/pick';

/** Whole-mountain view on a phone: one point on the screen is about 7 metres. */
const FAR = 7.4;
const near = (at: LatLon, scale: number) => featuresNear(at, 22 * scale, 16 * scale);
const middle = (line: readonly LatLon[]): LatLon => {
  const i = Math.floor((line.length - 1) / 2);
  const [a, b] = [line[i]!, line[i + 1] ?? line[i]!];
  return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
};

test.each(TRAILS.map(t => [t.name, t] as const))('tapping the middle of %s finds it', (_, trail) => {
  const line = trail.lines.reduce((a, b) => (b.length > a.length ? b : a));
  const at = middle(line);
  // Zoomed in, it is the first answer unless another line runs through the same spot.
  const first = near(at, 0.5)[0]!;
  if (first.id !== trail.id) {
    const other = TRAILS.find(t => t.id === first.id)?.shapes ?? [LIFTS.find(l => l.id === first.id)!.shape];
    expect(Math.min(...other.map(s => nearestOn(s, toXY(at[0], at[1]), 50)?.distance ?? Infinity))).toBeLessThan(1);
  }
  // Zoomed out, it is at least one of the five on offer.
  expect(near(at, FAR).slice(0, 5)).toContainEqual({ kind: 'trail', id: trail.id });
});

test.each(LIFTS.map(l => [l.name, l] as const))('tapping %s finds it', (_, lift) => {
  expect(near(middle(lift.line), 0.5)).toContainEqual({ kind: 'lift', id: lift.id });
});

test('a tap on a badge means the badge, not the lines under it', () => {
  for (const l of BADGED_LIFTS) expect(near(l.line[0]!, 1)[0]).toEqual({ kind: 'lift', id: l.id });
  for (const p of PLACES) expect(near(p.at, 1)[0]).toEqual({ kind: 'place', id: p.name });
});

test('a tap in the woods finds nothing', () => {
  expect(near([42.49, -76.16], FAR)).toEqual([]);
});
