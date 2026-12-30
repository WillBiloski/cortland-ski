/**
 * Refreshes the saved pages that the scraper tests read.
 *
 *   node scripts/update-fixtures.mjs [folder of saved .html files] [only this page]
 *
 * Keeps only the elements the app reads, so the files stay small.
 */
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from 'node-html-parser';

const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'test', 'fixtures');
const PAGES = {
  'current-conditions': ['/ski-ride/current-conditions/', ['a[href*="wintertrailmap"]', '.gp-lifts-updated', '#gp-lift-table', '.gp-conds-updated', '#gp-conds-top-table', '#gp-conds-bot-table', '.gp-trails-updated', '#gp-trail-table']],
  'ski-ride': ['/ski-ride/', ['.gp-weekly']],
  tickets: ['/lift-tickets/', ['article.lt-ticket', '.lt-date-row']],
  passes: ['/ski-ride/season-pass-details-perks/', ['.sp-hero-copy', '.sp-grid-3']],
  rentals: ['/ski-ride/gear-rentals/', ['table']],
  lessons: ['/ski-ride/lessons/', ['.gp-path-grid']],
  contact: ['/about-greek-peak/contact-us/', ['#gpFooterAddr']],
  dining: ['/plan-your-stay/dining-options/', ['.gp-restaurant', '.gp-special-list', '.gp-card', '.gp-info-item']],
  hours: ['/hours-of-operation/', ['.gp-hours-updated', '.gp-hours-through', '#gp-hours-table']],
};

const [saved, only] = process.argv.slice(2);
for (const [name, [url, selectors]] of Object.entries(PAGES)) {
  if (only && name !== only) continue;
  const html = saved
    ? await readFile(path.join(saved, `${name}.html`), 'utf8')
    : await (await fetch(`https://www.greekpeak.net${url}`)).text();
  const root = parse(html);
  const parts = selectors.flatMap(s => root.querySelectorAll(s)).map(e => e.outerHTML);
  if (!parts.length) throw new Error(`Nothing matched on ${url}`);
  await writeFile(path.join(OUT, `${name}.html`), `<main>\n${parts.join('\n').replace(/\n\s*\n+/g, '\n')}\n</main>\n`);
  console.log(name, parts.length);
}
