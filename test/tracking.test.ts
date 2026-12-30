import { groundHeight, LIFTS, LISTED_TRAILS, TRAILS } from '../src/features/mountain';
import { analyze, clean } from '../src/features/tracking/analyze';
import type { Fix } from '../src/features/tracking/types';
import { simulate, type Leg } from './simulate';

const names = (s: ReturnType<typeof analyze>) =>
  s.runs.map(r => r.parts.map(p => p.trail).filter(Boolean));

describe('mountain data', () => {
  test('covers every row the resort reports', () => {
    expect(LISTED_TRAILS.flatMap(t => t.siteNames)).toHaveLength(57);
    expect(new Set(TRAILS.map(t => t.id)).size).toBe(TRAILS.length);
  });
  test('lifts go up and match the published vertical', () => {
    for (const l of LIFTS) expect(l.riseM).toBeGreaterThan(0);
    const heights = LIFTS.flatMap(l => l.line.map(p => groundHeight(p[0], p[1])!));
    const vertFt = (Math.max(...heights) - Math.min(...heights)) * 3.28084;
    expect(vertFt).toBeGreaterThan(780);
    expect(vertFt).toBeLessThan(1000);
  });
});

describe('a normal morning', () => {
  const legs: Leg[] = [
    { ride: 'visions-express' }, { wait: 40 },
    { ski: ['elysian-fields', 'stoic', 'platonic'] }, { wait: 120 },
    { ride: 'visions-express' }, { wait: 20 },
    { ski: ['karyatis-way', 'meadow', 'platonic'], mps: 7 }, { wait: 90 },
    { ride: 'lift-1' }, { wait: 15 },
    { ski: ['odyssey'], mps: 14 },
  ];
  const s = analyze(simulate(legs));

  test('counts runs and lift rides', () => {
    expect(s.runs).toHaveLength(3);
    expect(s.rides.map(r => r.lift)).toEqual(['visions-express', 'visions-express', 'lift-1']);
    expect(s.runs.map(r => r.lift)).toEqual(['visions-express', 'visions-express', 'lift-1']);
  });
  test('names the trails in order', () => {
    expect(names(s)).toEqual([
      ['elysian-fields', 'stoic', 'platonic'],
      ['karyatis-way', 'meadow', 'platonic'],
      ['odyssey'],
    ]);
  });
  test('measures vertical, speed and distance', () => {
    expect(s.dropM).toBeGreaterThan(580);
    expect(s.dropM).toBeLessThan(680);
    expect(s.topMps).toBeGreaterThan(15);
    expect(s.topMps).toBeLessThan(19);
    expect(s.runs[2]!.distM).toBeGreaterThan(780);
    expect(s.runs[2]!.distM).toBeLessThan(1100);
    expect(s.hikedM).toBe(0);
  });
  test('collects the trails', () => {
    expect(s.collected.sort()).toEqual(['elysian-fields', 'karyatis-way', 'meadow', 'odyssey', 'platonic', 'stoic']);
  });
});

/** Every trail that can be reached from the top of a lift, skied on its own with noisy GPS. */
describe('trail matching', () => {
  // Flat connectors don't drop enough to be a run by themselves.
  const long = TRAILS.filter(t => t.lengthM >= 150 && t.dropM >= 20);
  test.each([1, 2, 3, 4, 5, 6])('finds the right trail with GPS error, seed %i', seed => {
    const wrong: string[] = [];
    for (const t of long) {
      const s = analyze([...simulate([{ ski: [t.id] }], { seed, errorM: 5 })]);
      const main = s.runs.flatMap(r => r.parts).sort((a, b) => b.distM - a.distM)[0];
      if (main?.trail !== t.id) wrong.push(`${t.id} -> ${main?.trail ?? 'nothing'}`);
    }
    expect(wrong).toEqual([]);
  });
});

describe('every lift', () => {
  test.each(LIFTS.filter(l => l.lengthM > 50).map(l => l.id))('%s is recognised', id => {
    expect(analyze(simulate([{ ride: id }], { errorM: 5 })).rides.map(r => r.lift)).toEqual([id]);
  });
});

describe('messy input', () => {
  test('nothing recorded', () => {
    const s = analyze([]);
    expect(s).toMatchObject({ runs: [], rides: [], dropM: 0, topMps: 0, avgMps: 0, start: 0 });
  });
  test('ignores somewhere that is not the mountain', () => {
    const far: Fix[] = Array.from({ length: 200 }, (_, i) => ({ t: i * 1000, lat: 42.44 + i * 1e-4, lon: -76.5, speed: 25, acc: 5 }));
    expect(analyze(far).runs).toEqual([]);
  });
  test('driving past on Route 392 is not a run', () => {
    const road: [number, number][] = [[42.5096, -76.1535], [42.509, -76.148], [42.5086, -76.143], [42.505, -76.135], [42.501, -76.127]];
    expect(analyze(simulate([{ walk: road, mps: 18 }])).runs).toEqual([]);
  });
  test('a GPS spike does not set a speed record', () => {
    const fixes = simulate([{ ride: 'visions-express' }, { ski: ['elysian-fields', 'stoic'] }]);
    const i = fixes.length - 40;
    fixes[i] = { ...fixes[i]!, speed: 38 };
    fixes[i - 10] = { ...fixes[i - 10]!, lat: fixes[i - 10]!.lat + 0.01 };
    const s = analyze(fixes);
    expect(s.topMps).toBeLessThan(13);
    expect(s.runs).toHaveLength(1);
  });
  test('one wrong first reading does not throw away the rest', () => {
    const fixes = simulate([{ ride: 'visions-express' }]);
    const bad = { ...fixes[0]!, t: fixes[0]!.t - 1000, lat: 42.4925, lon: -76.123 };
    expect(clean([bad, ...fixes]).length).toBeGreaterThan(fixes.length - 8);
  });
  test('a lift ride the GPS missed still counts', () => {
    const fixes = simulate([{ ride: 'visions-express' }, { ski: ['elysian-fields', 'stoic'] }, { ride: 'visions-express' }, { ski: ['iliad'] }]);
    const whole = analyze(fixes);
    const ride = whole.rides[1]!;
    const s = analyze(fixes.filter(f => f.t < ride.start + 15_000 || f.t > ride.end - 15_000));
    expect(s.rides).toHaveLength(2);
    expect(s.runs).toHaveLength(2);
  });
  test('skinning up is not a lift ride', () => {
    const up = [...TRAILS.find(t => t.id === 'castor')!.lines[0]!].reverse();
    const s = analyze(simulate([{ walk: up, mps: 1.1 }, { ski: ['castor'] }]));
    expect(s.rides).toEqual([]);
    expect(s.hikedM).toBeGreaterThan(120);
    expect(s.runs).toHaveLength(1);
  });
  test('stopping halfway does not split a run', () => {
    const fixes = simulate([{ ride: 'visions-express' }, { ski: ['odyssey'] }]);
    const mid = fixes[fixes.length - 60]!.t;
    const s = analyze(fixes.map(f => (f.t > mid ? { ...f, t: f.t + 240_000 } : f)));
    expect(s.runs).toHaveLength(1);
    expect(s.runs[0]!.movingS).toBeLessThan(150);
  });
  test('laps on the learning area count', () => {
    const s = analyze(simulate([{ ride: 'boardwalk' }, { wait: 10 }, { ski: ['ligo'], mps: 3 }, { wait: 20 }, { ride: 'boardwalk' }, { wait: 10 }, { ski: ['ligo'], mps: 3 }], { errorM: 3 }));
    expect(s.runs).toHaveLength(2);
  });
});

test('a full day stays quick enough to redo while recording', () => {
  const lap: Leg[] = [{ ride: 'visions-express' }, { wait: 60 }, { ski: ['karyatis-way', 'meadow', 'platonic'] }, { wait: 200 }];
  const fixes = simulate(Array.from({ length: 25 }, () => lap).flat());
  const began = performance.now();
  const s = analyze(fixes);
  const ms = performance.now() - began;
  expect(s.runs).toHaveLength(25);
  console.log(`${fixes.length} readings, ${Math.round(ms)} ms`);
  expect(ms).toBeLessThan(500);
});
