import { DayWatch } from '../src/features/tracking/autofinish';
import { packTrack, unpackTrack } from '../src/features/tracking/pack';
import type { Fix } from '../src/features/tracking/types';
import { simulate, type Leg } from './simulate';

const MIN = 60_000;
const lap: Leg[] = [{ ride: 'visions-express' }, { wait: 30 }, { ski: ['elysian-fields', 'stoic', 'platonic'] }];
const morning = simulate([...lap, ...lap]);
const from = morning[0]!.t;
const done = morning[morning.length - 1]!.t;

/** Readings every 30 seconds along the road to Cortland. */
const drive = (start: number, minutes: number): Fix[] => Array.from({ length: minutes * 2 }, (_, i) => ({
  t: start + i * 30_000, lat: 42.515 + i * 0.002, lon: -76.15, speed: 18, acc: 5,
}));

/** Plays readings through the watch and says when and why it ended the day. */
function play(fixes: Fix[]) {
  const watch = new DayWatch(from);
  const kept: Fix[] = [];
  for (const f of fixes) {
    if (watch.add(f)) kept.push(f);
    const why = watch.over(f.t);
    if (why) return { why, after: (f.t - done) / MIN, kept, watch };
  }
  return { why: null, after: 0, kept, watch };
}

test('keeps every reading from skiing and riding lifts', () => {
  const { why, kept } = play(morning);
  expect(why).toBeNull();
  expect(kept).toHaveLength(morning.length);
});

test('driving home ends the day after ten minutes, and the drive is not kept', () => {
  const { why, after, kept } = play([...morning, ...drive(done + 20 * MIN, 40)]);
  expect(why).toBe('left');
  expect(after).toBeLessThan(35);
  expect(kept[kept.length - 1]!.t).toBeLessThan(done + 22 * MIN);
});

test('a quick trip away does not end it', () => {
  const back = morning.map(f => ({ ...f, t: f.t - from + done + 12 * MIN }));
  expect(play([...morning, ...drive(done + 5 * MIN, 4), ...back]).why).toBeNull();
});

test('a two-hour lunch at the lodge does not end it, three hours does', () => {
  const { watch } = play(morning);
  expect(watch.over(done + 120 * MIN)).toBeNull();
  expect(watch.over(done + 181 * MIN)).toBe('quiet');
});

test('starting to record before the drive up does not end it', () => {
  const up = drive(from - 30 * MIN, 25).reverse().map((f, i) => ({ ...f, t: from - 30 * MIN + i * 30_000 }));
  const watch = new DayWatch(from - 30 * MIN);
  for (const f of [...up, ...morning]) {
    watch.add(f);
    expect(watch.over(f.t)).toBeNull();
  }
});

test('one wild reading does not count as leaving', () => {
  const watch = play(morning).watch;
  watch.add({ t: done + MIN, lat: 43, lon: -77, speed: null, acc: 3000 });
  expect(watch.over(done + 30 * MIN)).toBeNull();
});

test('a track survives being packed for a backup', () => {
  const fixes: Fix[] = [...morning, { t: done + 1000, lat: 42.5, lon: -76.14, speed: null, acc: null }, { t: done + 2000, lat: 42.5001, lon: -76.1401, speed: 0, acc: 12.3 }];
  const text = packTrack(fixes);
  const back = unpackTrack(text);
  expect(back).toHaveLength(fixes.length);
  back.forEach((f, i) => {
    const o = fixes[i]!;
    expect(f.t).toBe(o.t);
    expect(Math.abs(f.lat - o.lat)).toBeLessThan(1e-6);
    expect(Math.abs(f.lon - o.lon)).toBeLessThan(1e-6);
    if (o.speed === null) expect(f.speed).toBeNull();
    else expect(f.speed).toBeCloseTo(o.speed, 2);
  });
  expect(text.length / fixes.length).toBeLessThan(18);
  expect(unpackTrack(packTrack([]))).toEqual([]);
  expect(() => unpackTrack('2,zz')).toThrow(/newer version/);
});
