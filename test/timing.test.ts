import { getTrail, TRAILS } from '../src/features/mountain';
import { analyze } from '../src/features/tracking/analyze';
import { isTimed, STEPS } from '../src/features/tracking/timing';
import { simulate, type Leg } from './simulate';

const timed = TRAILS.filter(isTimed);
const timesOn = (id: string, fixes: ReturnType<typeof simulate>) =>
  analyze(fixes).runs.flatMap(r => r.parts).filter(p => p.trail === id).flatMap(p => p.timing ?? []);
const ski = (legs: Leg[], errorM: number, seed = 1) => simulate(legs, { errorM, seed });

test('every timed trail gets a time close to the real one, through GPS error', () => {
  const off: number[] = [];
  for (const t of timed) {
    for (const seed of [1, 2, 3]) {
      const [real] = timesOn(t.id, ski([{ ski: [t.id] }], 0.01, seed));
      const [got] = timesOn(t.id, ski([{ ski: [t.id] }], 5, seed));
      expect([t.id, !!real, !!got]).toEqual([t.id, true, true]);
      off.push(Math.abs(real!.seconds - got!.seconds));
    }
  }
  off.sort((a, b) => a - b);
  expect(off[off.length >> 1]).toBeLessThan(0.7);
  expect(off[Math.floor(off.length * 0.95)]).toBeLessThan(2.5);
});

test('skiing twice as fast halves the time', () => {
  const day = (mps: number) => ski([{ ride: 'visions-express' }, { ski: ['elysian-fields', 'stoic', 'platonic'], mps }], 4);
  const [slow] = timesOn('stoic', day(7));
  const [fast] = timesOn('stoic', day(14));
  expect(fast!.seconds / slow!.seconds).toBeCloseTo(0.5, 1);
  expect(fast!.topMps / slow!.topMps).toBeCloseTo(2, 0);
});

test('splits climb steadily to the final time', () => {
  const [t] = timesOn('odyssey', ski([{ ski: ['odyssey'] }], 5));
  expect(t!.splits).toHaveLength(STEPS + 1);
  expect(t!.splits[0]).toBe(0);
  expect(t!.splits[STEPS]).toBe(t!.seconds);
  t!.splits.forEach((s, i, all) => { if (i) expect(s).toBeGreaterThanOrEqual(all[i - 1]!); });
  expect(t!.distM).toBeGreaterThan(getTrail('odyssey')!.lengthM * 0.75);
});

test('stopping on the way counts, stopping before the first mark does not', () => {
  const fixes = ski([{ ski: ['odyssey'] }], 1);
  const [plain] = timesOn('odyssey', fixes);
  const pause = (i: number) => fixes.map((f, n) => (n > i ? { ...f, t: f.t + 60_000 } : f));
  const [middle] = timesOn('odyssey', pause(fixes.length >> 1));
  expect(middle!.seconds - plain!.seconds).toBeCloseTo(60, 0);
  expect(middle!.stoppedS).toBeGreaterThan(55);
  const [before] = timesOn('odyssey', pause(4));
  expect(before!.seconds).toBeCloseTo(plain!.seconds, 0);
});

test('skiing part of a trail, or losing GPS on it, gives no time', () => {
  const fixes = ski([{ ski: ['odyssey'] }], 2);
  expect(timesOn('odyssey', fixes.slice(0, Math.floor(fixes.length * 0.7)))).toEqual([]);
  expect(timesOn('odyssey', fixes.filter((_, i) => i < 40 || i > 60))).toEqual([]);
});
