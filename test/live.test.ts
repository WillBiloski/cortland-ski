import { sharedDay } from '../src/features/social/share';
import { analyze } from '../src/features/tracking/analyze';
import { LiveSession } from '../src/features/tracking/live';
import { badges, seasonOf, totals } from '../src/features/tracking/stats';
import { clock, duration, feet, mph } from '../src/lib/format';
import { randomId } from '../src/lib/id';
import { simulate, type Leg } from './simulate';

const lap = (ride: string, ...ski: string[]): Leg[] => [{ ride }, { wait: 30 }, { ski }, { wait: 90 }];
const fixes = simulate([
  ...lap('visions-express', 'elysian-fields', 'stoic', 'platonic'),
  ...lap('lift-1', 'odyssey'),
  ...lap('visions-express', 'karyatis-way', 'meadow', 'platonic'),
  ...lap('lift-1', 'olympian'),
  ...lap('visions-express', 'als-way'),
]);

test('live totals agree with the final answer', () => {
  const live = new LiveSession();
  const seen: number[] = [];
  for (let i = 0; i < fixes.length; i += 25) {
    live.add(fixes.slice(i, i + 25));
    seen.push(live.read().runs.length);
  }
  const now = live.read();
  const final = analyze(fixes);
  expect(final.runs).toHaveLength(5);
  expect(now.runs.map(r => r.parts.map(p => p.trail))).toEqual(final.runs.map(r => r.parts.map(p => p.trail)));
  expect(now.rides.map(r => r.lift)).toEqual(final.rides.map(r => r.lift));
  expect(now.dropM).toBeCloseTo(final.dropM, -1);
  expect(now.collected.sort()).toEqual(final.collected.sort());
  // The run count never goes backwards on screen.
  expect(seen).toEqual([...seen].sort((a, b) => a - b));
});

test('season totals and badges', () => {
  const s = analyze(fixes);
  const t = totals([s, { ...s, start: s.start + 86_400_000 }]);
  expect(t).toMatchObject({ days: 2, runs: 10, mostRuns: 5 });
  expect(t.collected).toContain('als-way');
  expect(t.favourites[0]).toEqual({ trail: 'platonic', times: 4 });
  const earned = badges([s]).filter(b => b.progress >= 1).map(b => b.id);
  expect(earned).toEqual(['first']);
  expect(badges([]).every(b => b.progress === 0)).toBe(true);
});

test('what friends get has the runs and trails but no positions', () => {
  const s = analyze(fixes);
  const day = sharedDay('some-id', s);
  expect(day).toMatchObject({ runs: 5, season: '2026-27', trails: s.collected });
  expect(day.detail[0]!.trails).toEqual(['elysian-fields', 'stoic', 'platonic']);
  expect(day.detail.flatMap(r => r.times!).length).toBeGreaterThan(3);
  // Greek Peak is at about 42.5, -76.1. Nothing in the upload may look like that.
  // Seconds are kept to a tenth, so 42.5 on its own is a time. A position needs more places.
  const numbers: number[] = [];
  JSON.stringify(day, (_, v) => { if (typeof v === 'number') numbers.push(v); return v; });
  expect(numbers.filter(n => !Number.isInteger(Number((n * 10).toFixed(6))))).toEqual([]);
  expect(JSON.stringify(day)).not.toMatch(/-7\d|"lat|"lon|fixes/);
});

test('seasons span New Year', () => {
  expect(seasonOf(new Date(2026, 11, 30).getTime())).toBe('2026-27');
  expect(seasonOf(new Date(2027, 2, 1).getTime())).toBe('2026-27');
  expect(seasonOf(new Date(2027, 10, 28).getTime())).toBe('2027-28');
});

test('formatting', () => {
  expect([clock(75), clock(4275), duration(95), duration(4275)]).toEqual(['1:15', '1:11:15', '1m 35s', '1h 11m']);
  expect([feet(290), mph(20)]).toEqual(['951', '44.7']);
  expect(randomId()).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
});
