import { getLift, LIFTS, type LatLon } from '../src/features/mountain';
import { fitUphill } from '../src/features/mountain/uphill';

const BOX = { width: 400, height: 800 };
const all = LIFTS.flatMap(l => l.line);
const camera = fitUphill(all, BOX, 0.1);

/** Where a place lands on the screen, worked out from the camera alone. */
function onScreen([lat, lon]: LatLon) {
  const { center, heading, altitude } = camera;
  const scale = (altitude! * 2 * Math.tan(Math.PI / 12)) / BOX.height;
  const h = (heading! * Math.PI) / 180;
  const east = (lon - center.longitude) * 111_320 * Math.cos((center.latitude * Math.PI) / 180);
  const north = (lat - center.latitude) * 111_132;
  return {
    x: BOX.width / 2 + (east * Math.cos(h) - north * Math.sin(h)) / scale,
    y: BOX.height / 2 - (east * Math.sin(h) + north * Math.cos(h)) / scale,
  };
}
const ends = (id: string) => { const { line } = getLift(id)!; return [onScreen(line[0]!), onScreen(line[line.length - 1]!)] as const; };

test('everything asked for is on the screen, inside the margin', () => {
  const spots = all.map(onScreen);
  expect(Math.min(...spots.map(p => p.x))).toBeCloseTo(40, 0);
  expect(Math.max(...spots.map(p => p.x))).toBeCloseTo(360, 0);
  expect(Math.min(...spots.map(p => p.y))).toBeGreaterThan(80);
  expect(Math.max(...spots.map(p => p.y))).toBeLessThan(720);
});

test('it lies the way the resort’s trail map does', () => {
  // Lodges at the bottom: every lift there goes up the screen.
  for (const id of ['visions-express', 'lift-1', 'lift-2', 'lift-3', 'lift-4']) {
    const [base, top] = ends(id);
    expect(top.y).toBeLessThan(base.y);
  }
  // Lift 1 leans right on the way up, 2 and 4 lean left, and 5 is far off to the left.
  const lean = (id: string) => { const [base, top] = ends(id); return top.x - base.x; };
  expect(lean('lift-1')).toBeGreaterThan(0);
  expect(lean('lift-2')).toBeLessThan(0);
  expect(lean('lift-4')).toBeLessThan(0);
  const [five] = ends('lift-5');
  expect(five.x).toBeLessThan(Math.min(...LIFTS.filter(l => l.id !== 'lift-5').map(l => ends(l.id)[0].x)));
});
