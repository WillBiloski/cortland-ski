import { parseHtml, safeUrl, textOf, type HTMLElement } from '@/lib/html';
import type { HoursGroup } from '@/features/resort/parse';

export interface Link { text: string; url: string }
export interface Special { day: string; what: string }
/** What the dining page says about a place. */
export interface Place {
  name: string;
  where: string;
  about: string;
  photo: string | null;
  menus: Link[];
  /** Booking a table, takeout and so on. */
  actions: Link[];
  specials: Special[];
}
/** A place with its hours, which come from another page. */
export interface Venue extends Place {
  id: string;
  hours: string[];
}

const plain = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]/g, '');
const links = (from: readonly HTMLElement[]): Link[] => from.flatMap(a => {
  const url = safeUrl(a.getAttribute('href')?.replace(/^http:/, 'https:'));
  const text = textOf(a).replace(/\s*[→↗]\s*$/, '');
  return url && text && !/hours-of-operation|events-at-greek-peak/.test(url) ? [{ text, url }] : [];
});

/** /plan-your-stay/dining-options/ */
export function parseDining(html: string): Place[] {
  const root = parseHtml(html);
  const places: Place[] = [];
  for (const c of root.querySelectorAll('.gp-restaurant')) {
    places.push({
      name: textOf(c.querySelector('.gp-restaurant-name')),
      where: textOf(c.querySelector('.gp-location')).replace(/^located at /i, ''),
      about: textOf(c.querySelector('.gp-intro')),
      photo: safeUrl(c.querySelector('.gp-restaurant-hero')?.getAttribute('src')),
      menus: links(c.querySelectorAll('.gp-menu-grid a')),
      actions: links(c.querySelectorAll('.gp-actions a')),
      specials: [],
    });
    // A bar inside the restaurant, tucked under it with its own menu.
    for (const d of c.querySelectorAll('.gp-details')) {
      const bar = /^discover (.*\bbar)$/i.exec(textOf(d.querySelector('summary')))?.[1];
      if (!bar) continue;
      places.push({
        name: bar, where: places[places.length - 1]!.where, about: textOf(d.querySelector('p')), photo: null,
        menus: links(d.querySelectorAll('a')).map(l => ({ ...l, text: 'Bar menu' })), actions: [], specials: [],
      });
    }
  }
  for (const c of root.querySelectorAll('.gp-card')) {
    places.push({
      name: textOf(c.querySelector('h3')),
      where: textOf(c.querySelector('.gp-location')),
      about: textOf(c.querySelectorAll('.gp-card-copy p').find(p => !p.classList.contains('gp-location'))),
      photo: safeUrl(c.querySelector('img')?.getAttribute('src')),
      menus: [], actions: [], specials: [],
    });
  }
  for (const c of root.querySelectorAll('.gp-info-item')) {
    const about = textOf(c.querySelector('p'));
    if (about) places.push({ name: textOf(c.querySelector('h3')), where: '', about, photo: null, menus: [], actions: [], specials: [] });
  }
  for (const list of root.querySelectorAll('.gp-special-list')) {
    const place = places.find(p => plain(p.name) === plain(textOf(list.querySelector('h3'))));
    for (const row of list.querySelectorAll('.gp-special-row')) {
      const day = row.querySelector('.gp-special-day');
      const name = textOf(day);
      day?.remove();
      // The asterisk points at small print the app doesn't show.
      const what = row.innerHTML.split(/<br\s*\/?>/i).map(part => textOf(parseHtml(part)).replace(/\*$/, '')).filter(Boolean).join(', ');
      if (place && name && what) place.specials.push({ day: name, what });
    }
  }
  const found = places.filter(p => p.name);
  if (!found.length) throw new Error('Dining could not be read');
  return found;
}

/** Everywhere to eat on the hours page, with what the dining page adds. The hours page decides what exists. */
export function venues(groups: readonly HoursGroup[], places: readonly Place[]): Venue[] {
  const rows = groups.flatMap(g => (/dining|food/i.test(g.group) ? g.rows : g.rows.filter(r => /caf[eé]/i.test(r.place))));
  return rows.map(({ place, hours }) => {
    const key = plain(place);
    const more = places.find(p => plain(p.name) === key) ?? places.find(p => key.includes(plain(p.name)));
    return { where: '', about: '', photo: null, menus: [], actions: [], specials: [], ...more, name: place.replace(/^the /i, ''), id: key, hours };
  });
}
