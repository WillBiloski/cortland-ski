import { parseDining } from '@/features/dining/parse';
import { fetchPage } from '@/lib/html';
import { createResource } from '@/lib/resource';
import { parseContact, parseHours, parseLessons, parseRentals, parseSeasonPass, parseSkiRide, parseTickets, type Contact } from './parse';

const HOUR = 3_600_000;

function page<T>(key: string, path: string, parse: (html: string) => T, freshMs = 12 * HOUR) {
  return createResource<T>({
    key: `resort.${key}.v1`,
    load: async signal => parse(await fetchPage(path, signal)),
    freshMs,
    keepMs: 7 * 24 * HOUR,
  });
}

/** One download per page, so a change to one page can't take down the others. */
export const resort = {
  skiRide: page('skiRide', '/ski-ride/', parseSkiRide),
  tickets: page('tickets', '/lift-tickets/', parseTickets),
  pass: page('pass', '/ski-ride/season-pass-details-perks/', parseSeasonPass),
  rentals: page('rentals', '/ski-ride/gear-rentals/', parseRentals),
  lessons: page('lessons', '/ski-ride/lessons/', parseLessons),
  contact: page('contact', '/about-greek-peak/contact-us/', parseContact),
  dining: page('dining', '/plan-your-stay/dining-options/', parseDining),
  hours: page('hours', '/hours-of-operation/', parseHours, HOUR),
};

/** Built in so patrol can be called with no data signal. Matches the resort's site on 30 December 2026. */
export const CONTACT: Contact = { info: '800-955-2754', patrol: '844-972-8765', address: '2000 NYS Rt. 392 Cortland, NY 13045' };
