import { parseHtml, safeUrl, textOf, type HTMLElement } from '@/lib/html';

export interface Special { day: string; title: string; price: string; kind: string; notes: string[] }
export interface Program { time: string; title: string; who: string; about: string }
export interface Ticket { title: string; tag: string; price: string; extra: string; about: string; url: string | null }
export interface Holiday { name: string; dates: string }
export interface SeasonPass { title: string; price: string; about: string; url: string | null; perks: { title: string; value: string }[] }
export interface Rental { item: string; price: string }
export interface Lesson { title: string; tag: string; about: string; examples: string; url: string | null }
export interface HoursGroup { group: string; rows: { place: string; hours: string[] }[] }

export interface Contact { info: string; patrol: string; address: string }

const PRICE = /^\$\d[\d,]*(\.\d{2})?$|^free$/i;
const noArrow = (s: string) => s.replace(/\s*→\s*$/, '');

function need<T>(items: T[], what: string): T[] {
  if (!items.length) throw new Error(`${what} could not be read`);
  return items;
}

/** /ski-ride/ */
export function parseSkiRide(html: string): { season: string; specials: Special[]; programs: Program[] } {
  const root = parseHtml(html);
  const specials = root.querySelectorAll('.gpw-card').map((c): Special => ({
    day: textOf(c.querySelector('.gpw-day-label')),
    title: textOf(c.querySelector('h3')),
    price: textOf(c.querySelector('.gpw-price')),
    kind: textOf(c.querySelector('.gpw-ticket-type')),
    notes: c.querySelectorAll('.gpw-details p').map(textOf).filter(Boolean),
  })).filter(s => s.title);
  const programs = root.querySelectorAll('.gpw-program-card').map((c): Program => ({
    time: textOf(c.querySelector('.gpw-program-time')),
    title: textOf(c.querySelector('h3')),
    who: textOf(c.querySelector('.gpw-program-meta')),
    about: textOf(c.querySelector('.gpw-program-description')),
  })).filter(p => p.title);
  need([...specials, ...programs], 'Weekly specials');
  return { season: textOf(root.querySelector('.gpw-eyebrow')), specials, programs };
}

/** /lift-tickets/ */
export function parseTickets(html: string): { tickets: Ticket[]; holidays: Holiday[] } {
  const root = parseHtml(html);
  const tickets = root.querySelectorAll('article.lt-ticket').map((c): Ticket => ({
    title: textOf(c.querySelector('h3')),
    tag: textOf(c.querySelector('.lt-ticket-header')).replace(/^★\s*/, ''),
    price: textOf(c.querySelector('.lt-value')),
    extra: textOf(c.querySelector('.lt-rate')),
    about: textOf(c.querySelector('.lt-ticket-details')),
    url: safeUrl(c.querySelector('a[href]')?.getAttribute('href')),
  })).filter(t => t.title && PRICE.test(t.price));
  const holidays = root.querySelectorAll('.lt-date-row').map((row): Holiday => {
    const parts = row.childNodes.map(n => n.text.replace(/\s+/g, ' ').trim()).filter(Boolean);
    return { name: parts[0] ?? '', dates: parts.slice(1).join(' ') };
  }).filter(h => h.name && h.dates);
  return { tickets: need(tickets, 'Lift tickets'), holidays };
}

/** /ski-ride/season-pass-details-perks/ */
export function parseSeasonPass(html: string): SeasonPass {
  const root = parseHtml(html);
  const hero = root.querySelector('.sp-hero-copy');
  const priceText = textOf(hero?.querySelector('.sp-hero-price'));
  const price = priceText.match(/\$\d[\d,]*/)?.[0];
  if (!hero || !price) throw new Error('Season pass could not be read');
  const title = hero.childNodes.map(n => n.text.replace(/\s+/g, ' ').trim()).find(Boolean) ?? 'Season Pass';
  const perks = root.querySelector('.sp-grid-3')?.querySelectorAll('h3').map(h => ({
    title: textOf(h),
    value: textOf((h.parentNode as HTMLElement).querySelector('.sp-value')),
  })).filter(p => p.title && p.value) ?? [];
  return {
    title,
    price,
    about: textOf(hero.querySelector('.sp-hero-price + p')) || priceText.replace(price, '').trim(),
    url: safeUrl(hero.querySelector('a[href]')?.getAttribute('href')),
    perks,
  };
}

/** /ski-ride/gear-rentals/ */
export function parseRentals(html: string): Rental[] {
  const rows = parseHtml(html).querySelectorAll('table tr').map(r => r.querySelectorAll('td').map(textOf));
  return need(
    rows.filter(r => r.length >= 2 && PRICE.test(r[1]!)).map(r => ({ item: r[0]!, price: r[1]!.replace(/\.00$/, '') })),
    'Rental prices',
  );
}

/** /ski-ride/lessons/ */
export function parseLessons(html: string): Lesson[] {
  return need(parseHtml(html).querySelectorAll('.gp-path-card').map((c): Lesson => ({
    title: textOf(c.querySelector('h3')),
    tag: textOf(c.querySelector('.gp-path-label')),
    about: textOf(c.querySelector('.gp-path-description')),
    examples: noArrow(textOf(c.querySelector('.gp-path-examples'))),
    url: safeUrl(c.getAttribute('href')),
  })).filter(l => l.title), 'Lessons');
}

/** /hours-of-operation/ */
export function parseHours(html: string): { updated: string; through: string; groups: HoursGroup[] } {
  const root = parseHtml(html);
  const table = root.querySelector('#gp-hours-table');
  const groups: HoursGroup[] = [];
  for (const row of table?.querySelectorAll('tr') ?? []) {
    const header = row.querySelector('.gp-dept-hdr');
    if (header) {
      groups.push({ group: textOf(header), rows: [] });
      continue;
    }
    const cells = row.querySelectorAll('td');
    if (cells.length < 2 || !groups.length) continue;
    for (const b of cells[1]!.querySelectorAll('button')) b.remove();
    const hours = textOf(cells[1]).split('|').map(h => h.trim()).filter(Boolean);
    groups[groups.length - 1]!.rows.push({ place: textOf(cells[0]), hours });
  }
  return {
    updated: textOf(root.querySelector('.gp-hours-updated')).replace(/^last updated:\s*/i, ''),
    through: textOf(root.querySelector('.gp-hours-through')).replace(/^hours shown:\s*/i, ''),
    groups: need(groups.filter(g => g.rows.length), 'Hours'),
  };
}

/** /about-greek-peak/contact-us/ */
export function parseContact(html: string): Contact {
  const text = textOf(parseHtml(html));
  const phone = (label: RegExp) => text.match(new RegExp(`${label.source}\\s*:?\\s*(\\(?\\d{3}\\)?[-. ]\\d{3}[-. ]\\d{4})`, 'i'))?.[1];
  const info = phone(/General Information/);
  const patrol = phone(/Ski Patrol Emergency/);
  if (!info || !patrol) throw new Error('Phone numbers could not be read');
  return { info, patrol, address: text.match(/2000 NYS.{0,40}?NY \d{5}/)?.[0] ?? '' };
}
