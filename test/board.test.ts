import { parseRef, rank, refKey, myTimes, type Entry } from '../src/features/times/board';
import { speeds, thirds } from '../src/features/times/compare';
import type { SavedSession } from '../src/features/tracking/db';
import { analyze } from '../src/features/tracking/analyze';
import { place, raceTime } from '../src/lib/format';
import { simulate } from './simulate';

const ben = { id: 'b', name: 'Ben' };
const ana = { id: 'a', name: 'Ana' };
const entry = (who: Entry['who'], seconds: number, trail = 'odyssey', at = 1000): Entry => ({ trail, session: `s-${who?.id ?? 'me'}-${at}`, at, who, seconds });

test('a board has everyone’s best, fastest first', () => {
  const boards = rank([entry(null, 70, 'odyssey', 1), entry(null, 61.2, 'odyssey', 2), entry(ben, 58), entry(ana, 90), entry(ben, 40, 'iliad')]);
  expect(boards.get('odyssey')!.map(e => [e.rank, e.who?.name ?? 'You', e.seconds])).toEqual([[1, 'Ben', 58], [2, 'You', 61.2], [3, 'Ana', 90]]);
  expect(boards.get('iliad')).toHaveLength(1);
  expect(boards.has('stoic')).toBe(false);
});

test('times that look the same share a place', () => {
  const board = rank([entry(null, 60.4), entry(ben, 59.6), entry(ana, 61)]).get('odyssey')!;
  expect(board.map(e => e.rank)).toEqual([1, 1, 3]);
  expect(raceTime(board[0]!.seconds)).toBe(raceTime(board[1]!.seconds));
});

test('a time can be pointed at from a link, and a broken link is nothing', () => {
  const e = entry(ben, 58);
  expect(parseRef(refKey(e))).toEqual({ session: e.session, trail: e.trail, at: e.at });
  for (const bad of [undefined, '', 'a', 'a:b', 'a:b:c', '::5']) expect(parseRef(bad)).toBeNull();
});

test('your times come from your own days in the season asked for', () => {
  const session = analyze(simulate([{ ride: 'lift-1' }, { wait: 30 }, { ski: ['odyssey'] }]));
  const saved = (id: string, owner: string | null) => ({ id, session, owner, synced: false, backedUp: false, endedBy: null }) as SavedSession;
  const all = [saved('mine', 'me'), saved('before-account', null), saved('someone-else', 'them')];
  expect(myTimes(all, 'me', null).map(e => e.session)).toEqual(['mine', 'before-account']);
  expect(myTimes(all, 'me', '2001-02')).toEqual([]);
  expect(myTimes(all, 'me', null)[0]).toMatchObject({ trail: 'odyssey', who: null });
});

test('thirds add up to the whole time and speeds follow the splits', () => {
  // 20 steps: 2 seconds each for the first half, 1 second each for the second.
  const splits = Array.from({ length: 21 }, (_, i) => (i <= 10 ? i * 2 : 20 + (i - 10)));
  const [top, middle, bottom] = thirds({ splits });
  expect(top + middle + bottom).toBeCloseTo(30);
  expect(top).toBeCloseTo(2 * bottom);
  const line = speeds({ splits }, 400); // 20 m a step
  expect(line).toHaveLength(21);
  expect(line[3]!.mps).toBeCloseTo(10);
  expect(line[17]!.mps).toBeCloseTo(20);
  expect(line.every(p => Number.isFinite(p.mps))).toBe(true);
});

test('places read properly', () => {
  expect([1, 2, 3, 4, 11, 12, 13, 21, 22, 101, 111].map(place)).toEqual(['1st', '2nd', '3rd', '4th', '11th', '12th', '13th', '21st', '22nd', '101st', '111th']);
});
