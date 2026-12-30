import { readFileSync } from 'node:fs';
import path from 'node:path';
import { TRAILS } from '../src/features/mountain';
import { liftState, NA_CONDITIONS, parseConditions } from '../src/features/conditions/parse';
import { parseContact, parseHours, parseLessons, parseRentals, parseSeasonPass, parseSkiRide, parseTickets } from '../src/features/resort/parse';
import { ACROSS, nexradTimes, noaaTimes, picture, SHAPE, spot, strength } from '../src/features/radar/frames';
import { parseWeather } from '../src/features/weather/parse';

const page = (name: string) => readFileSync(path.join(__dirname, 'fixtures', `${name}.html`), 'utf8');

/** The resort's page as it was on Wednesday 30 December 2026. */
describe('conditions', () => {
  const c = parseConditions(page('current-conditions'));

  test('snow report', () => {
    expect(c.snow).toEqual({
      natural: '1-3"', snowmaking: '2-12"', new24h: '2-3"', weather: 'Cloudy',
      surface: 'MG, PP, TC', daysOpen: '11', inspected: '5:00 PM',
    });
    expect(c.updated.trails).toBe('Wed, 12/30 8:06am');
    expect(c.trailMapUrl).toMatch(/^https:\/\/www\.greekpeak\.net\/.*wintertrailmap/);
  });
  test('trails', () => {
    expect(c.trails).toHaveLength(57);
    expect(c.trails.filter(t => t.day === 'open')).toHaveLength(11);
    expect(c.trails[0]).toEqual({
      name: 'Alpha', level: 'green', day: 'open', night: 'open', surface: 'MG, PP, TC',
      groomed: true, snowmaking: false, park: false,
    });
    expect(c.trails.find(t => t.name === 'East Meadow')).toMatchObject({ park: true, groomed: true });
    expect(c.trails.find(t => t.name === 'Castor')).toMatchObject({ snowmaking: true, day: 'closed', surface: 'NA' });
    expect(c.trails.find(t => t.name === 'Olympian')).toMatchObject({ level: 'double_black', day: 'open', night: 'closed' });
    expect(c.trails.find(t => t.name === 'Down & Dirty')?.level).toBe('black');
  });
  test('every trail on the page has a line on the map, with the same rating', () => {
    for (const t of c.trails) {
      const known = TRAILS.find(k => k.siteNames.includes(t.name));
      expect([t.name, known?.level]).toEqual([t.name, t.level]);
    }
  });
  test('lifts', () => {
    expect(c.lifts.map(l => l.name)).toEqual(['Visions', 'Lift 1', 'Lift 3', 'Boardwalk', 'Lift 2', 'Lift 4', 'Lift 5', 'Magic Carpet']);
    expect(c.lifts[0]).toEqual({ name: 'Visions', day: 'open', night: 'open', opens: '8:30 AM', closes: '9:00 PM', opensAt: 510, closesAt: 1260 });
  });
  test('lift state follows resort time, not phone time', () => {
    const visions = c.lifts[0]!;
    expect(liftState(visions, new Date('2026-12-30T08:00:00-05:00'))).toBe('later');
    expect(liftState(visions, new Date('2026-12-30T12:00:00-05:00'))).toBe('running');
    expect(liftState(visions, new Date('2026-12-30T21:00:00-05:00'))).toBe('done');
    expect(liftState(c.lifts[4]!, new Date())).toBe('closed');
  });
  test('a page without the tables is an error, not an empty mountain', () => {
    expect(() => parseConditions('<main><h1>Be right back</h1></main>')).toThrow(/could not be read/);
  });
  test('the starting point is NA everywhere', () => {
    expect(new Set(Object.values(NA_CONDITIONS.snow))).toEqual(new Set(['NA']));
    expect(NA_CONDITIONS.trails).toHaveLength(57);
    expect(NA_CONDITIONS.trails.every(t => t.day === 'na' && t.night === 'na' && t.surface === 'NA')).toBe(true);
    expect(NA_CONDITIONS.lifts.map(l => liftState(l, new Date()))).toEqual(Array(8).fill('na'));
  });
});

describe('ski and ride', () => {
  test('weekly specials and programs', () => {
    const r = parseSkiRide(page('ski-ride'));
    expect(r.season).toBe('2026–27 Ski Season');
    expect(r.specials.map(s => [s.day, s.title, s.price])).toEqual([
      ['Monday', 'College Night', '$29'], ['Tuesday', 'All-Day Special', '$48'], ['Tuesday', 'Family Night', '$29'],
    ]);
    expect(r.specials[0]!.notes).toEqual(['3:30–9 PM', 'January 4 – March 8, 2027', 'No blackout dates']);
    expect(r.programs.map(p => p.title)).toEqual(['MasterTrax', 'Ladies Night']);
  });
  test('tickets and holiday dates', () => {
    const { tickets, holidays } = parseTickets(page('tickets'));
    expect(tickets.map(t => [t.title, t.price, t.extra])).toEqual([
      ['1-Day Lift Ticket', '$120', '$125 holiday rate'],
      ['3-Day Pass', '$249', 'Just $83 per day'],
      ['Night Ticket', '$72', '$79 holiday rate'],
      ['Beginner Area Pass', '$62', '$68 holiday rate'],
    ]);
    expect(tickets.every(t => t.url?.startsWith('https://'))).toBe(true);
    expect(holidays).toHaveLength(3);
    expect(holidays[0]).toEqual({ name: 'Christmas & New Year’s', dates: 'December 25, 2026 – January 3, 2027' });
  });
  test('season pass', () => {
    const p = parseSeasonPass(page('passes'));
    expect(p).toMatchObject({ title: '2026/27 Unlimited Season Pass', price: '$999' });
    expect(p.perks.map(k => k.value)).toEqual(['20% OFF', '40% OFF', '20% OFF']);
  });
  test('rentals', () => {
    const r = parseRentals(page('rentals'));
    expect(r[0]).toEqual({ item: 'Ski/Snowboard Package', price: '$65' });
    expect(r).toHaveLength(5);
  });
  test('lessons', () => {
    const l = parseLessons(page('lessons'));
    expect(l).toHaveLength(4);
    expect(l[0]!.url).toBe('https://www.greekpeak.net/ski-ride/lessons/learn/');
  });
  test('phone numbers, with patrol kept apart from the front desk', () => {
    expect(parseContact(page('contact'))).toEqual({ info: '800-955-2754', patrol: '844-972-8765', address: '2000 NYS Rt. 392 Cortland, NY 13045' });
  });

  test('hours', () => {
    const h = parseHours(page('hours'));
    expect(h.updated).toBe('Wed, 12/30 7:35am');
    const ski = h.groups.find(g => g.group.startsWith('Ski Area'))!;
    expect(ski.rows.find(r => r.place === 'Ski Lifts')!.hours).toEqual(['Wed–Sat: 8:30a-9p', 'Sun: 8:30a-5p', 'Mon–Tue: 9:30a-9p']);
  });
  test('a changed page is an error', () => {
    for (const parse of [parseSkiRide, parseTickets, parseSeasonPass, parseRentals, parseLessons, parseHours, parseContact]) {
      expect(() => parse('<main></main>')).toThrow(/could not be read/);
    }
  });
});

describe('radar', () => {
  test('NOAA: the last hour from an uneven list of times, newest last', () => {
    const start = Date.parse('2026-12-30T16:18:08Z');
    const times = Array.from({ length: 60 }, (_, i) => new Date(start + i * 118_000 + (i % 3) * 9_000).toISOString());
    const f = noaaTimes(`<Dimension name="time" default="x" units="ISO8601">${times.join(',')}</Dimension>`);
    expect(f).toHaveLength(12);
    expect(new Date(f[11]!).toISOString()).toBe(times.at(-1));
    expect(f[11]! - f[0]!).toBeCloseTo(55 * 60_000, -5);
    expect(f).toEqual([...f].sort((a, b) => a - b));
  });
  test('NOAA: gaps are skipped, not filled with the wrong picture', () => {
    const f = noaaTimes('<Dimension name="time">2026-12-30T17:00:00Z,2026-12-30T17:30:00Z</Dimension>');
    expect(f.map(x => new Date(x).getUTCMinutes())).toEqual([0, 30]);
    expect(noaaTimes('<html>down for maintenance</html>')).toEqual([]);
  });
  test('backup: an hour of five-minute pictures, newest last', () => {
    const f = nexradTimes(Date.parse('2026-12-30T17:47:00Z')).map(x => new Date(x).toISOString().slice(11, 16));
    expect(f).toHaveLength(12);
    expect([f[0], f[11]]).toEqual(['16:50', '17:45']);
  });
  test('pictures cover the same ground as the drawn map', () => {
    const url = new URL(picture('NOAA', Date.parse('2026-12-30T17:47:00Z'), 'region'));
    const [w, s, e, n] = url.searchParams.get('bbox')!.split(',').map(Number) as [number, number, number, number];
    expect((n - s) / (e - w)).toBeCloseTo(SHAPE, 3);
    expect(Number(url.searchParams.get('height')) / Number(url.searchParams.get('width'))).toBeCloseTo(SHAPE, 3);
    // Syracuse is 37 miles due north of Greek Peak.
    const syracuse = spot([43.0481, -76.1474], 'region');
    expect(syracuse.x).toBeCloseTo(0.5, 2);
    expect((0.5 - syracuse.y) * SHAPE * ACROSS.region).toBeCloseTo(37.3, 0);
  });
  test('the colour over Greek Peak says how hard it is coming down', () => {
    expect(strength([0, 0, 0, 0])).toBe('none');
    expect(strength([150, 145, 130, 255])).toBe('very light');
    expect(strength([80, 133, 183, 255])).toBe('light');
    expect(strength([14, 170, 18, 255])).toBe('steady');
    expect(strength([208, 8, 8, 255])).toBe('heavy');
  });
});

test('visibility is converted from feet', () => {
  const spot = { temperature_2m: 28, visibility: 52800 };
  const json = { current: spot, hourly: { time: [] }, daily: { time: [] } };
  expect(parseWeather([json, json]).base.visibilityMi).toBe(10);
});
