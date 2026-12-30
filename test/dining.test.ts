import { readFileSync } from 'node:fs';
import path from 'node:path';
import { datesShown, openState, openWords, week } from '../src/features/dining/hours';
import { parseDining, venues } from '../src/features/dining/parse';
import { parseHours } from '../src/features/resort/parse';

const page = (name: string) => readFileSync(path.join(__dirname, 'fixtures', `${name}.html`), 'utf8');
const hours = parseHours(page('hours'));
const places = venues(hours.groups, parseDining(page('dining')));
const dates = datesShown(hours.through, '2026-12-30');
/** Resort time, in winter. */
const at = (when: string) => Date.parse(`${when}:00-05:00`);
const says = (name: string, when: string) => {
  const v = places.find(p => p.name === name)!;
  return openWords(openState(v.hours, week(v.hours, dates), at(when)));
};

test('the week shown crosses into the new year', () => {
  expect(dates).toEqual(['2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02', '2027-01-03', '2027-01-04', '2027-01-05']);
  expect(datesShown('Wed 12/30 through Tue 1/5', '2027-01-02')).toEqual(dates);
  expect(datesShown('', '2027-01-02')).toEqual([]);
});

test('every place on the hours page is listed, with what the dining page adds', () => {
  expect(places.map(p => p.name)).toEqual([
    'Carvers Steakhouse', 'Trax Pub & Grill', 'Edgewater Cafe', 'Starbucks', 'Carvers Bar', 'Taverna', 'Waffle Shack',
    'Marty\'s Deli', 'Mountain Bites Food Truck', 'T-Bar', 'Mountain Shop & Cafe',
  ]);
  const [carvers, trax, edgewater] = places as [typeof places[0], typeof places[0], typeof places[0]];
  expect(carvers.where).toBe('Hope Lake Lodge');
  expect(carvers.menus.map(m => m.text)).toEqual(['Breakfast', 'Lunch', 'Dinner']);
  expect(carvers.actions).toEqual([{ text: 'Reserve a Table', url: 'https://www.opentable.com/r/carvers-steakhouse-cortland' }]);
  expect(carvers.specials).toEqual([{ day: 'Monday', what: 'BOGO Steak Night, Bar BINGO' }, { day: 'Thursday', what: 'Prime Rib Night' }, { day: 'Sunday', what: 'Bar BINGO' }]);
  expect(trax.specials.map(s => s.what)).toEqual(['50% Off Wing Orders', 'Kids Eat Free', '$5 Drafts']);
  expect(trax.actions.every(a => a.url.startsWith('https://'))).toBe(true);
  expect(edgewater.where).toBe('Cascades Indoor Waterpark');
  expect(places.find(p => p.name === 'Carvers Bar')!.menus).toHaveLength(1);
  expect(places.find(p => p.name === 'Mountain Bites Food Truck')!.about).toMatch(/food truck/);
});

test('open or not, all day long', () => {
  expect(says('Carvers Steakhouse', '2026-12-30T07:59')).toBe('Opens at 8 AM');
  expect(says('Carvers Steakhouse', '2026-12-30T08:00')).toBe('Open until 9 PM');
  expect(says('Carvers Steakhouse', '2026-12-30T21:00')).toBe('Opens Thursday at 8 AM');
  expect(says('Taverna', '2027-01-04T21:00')).toBe('Closed the rest of this week'); // closed on Tuesday, the last day shown
  expect(says('Taverna', '2027-01-04T12:00')).toBe('Opens at 4 PM');
  expect(says('Carvers Bar', '2026-12-31T23:15')).toBe('Open until 11:30 PM');
  expect(says('T-Bar', '2026-12-31T12:00')).toBe('Closed for the season');
  expect(says('Trax Pub & Grill', '2027-01-09T12:00')).toBe('Hours: NA'); // the saved hours have run out
});

test('wording the site hasn’t used yet', () => {
  const day = ['2026-12-31'];
  const now = at('2026-12-31T12:00');
  const state = (h: string[], when = now) => openState(h, week(h, ['2026-12-30', ...day]), when);
  expect(state(['Daily: 9a-5p']).kind).toBe('open');
  expect(state(['Wed–Thu: 7a-10a, 5p-9p'])).toEqual({ kind: 'later', at: 17 * 60 });
  expect(state(['Wed, Thu: 6p-1a'], at('2026-12-31T00:30'))).toEqual({ kind: 'open', until: 60 }); // still last night
  expect(state(['Thu: by reservation']).kind).toBe('na');
  expect(state([]).kind).toBe('na');
  expect(() => parseDining('<main></main>')).toThrow(/could not be read/);
});
