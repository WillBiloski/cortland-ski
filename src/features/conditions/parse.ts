import { resortClock } from '@/lib/resort-time';
import { LIFTS, TRAILS, type Level } from '@/features/mountain';
import { parseHtml, safeUrl, textOf, type HTMLElement } from '@/lib/html';
import { NA, type Conditions, type LiftReport, type Snow, type Status, type TrailReport } from './types';

export const CONDITIONS_PATH = '/ski-ride/current-conditions/';

const orNA = (s: string) => (s === '' || s === '-' || s === '–' ? NA : s);

function status(cell: HTMLElement | null, openClass: string): Status {
  if (!cell) return 'na';
  if (cell.classList.contains(openClass)) return 'open';
  if (cell.classList.contains(openClass.replace('open', 'closed'))) return 'closed';
  const text = textOf(cell).toLowerCase();
  return text === 'open' ? 'open' : text === 'closed' ? 'closed' : 'na';
}

function levelFrom(marker: string): Level | null {
  if (/🟢/u.test(marker)) return 'green';
  if (/🟦|🔵/u.test(marker)) return 'blue';
  const diamonds = marker.match(/[♦◆⬥]/gu)?.length ?? 0;
  if (diamonds >= 2) return 'double_black';
  return diamonds === 1 ? 'black' : null;
}

function minutes(value: string | undefined): number | null {
  const n = Number(value);
  return value && Number.isFinite(n) && n > 0 && n <= 1440 ? n : null;
}

function parseTrail(row: HTMLElement): TrailReport | null {
  const cell = row.querySelector('.trail-col-name');
  if (!cell || cell.tagName === 'TH') return null;
  const labels = cell.querySelectorAll('[aria-label]').map(e => e.getAttribute('aria-label') ?? '');
  for (const e of cell.querySelectorAll('span')) e.remove();
  const raw = textOf(cell);
  const name = raw.replace(/^[^\p{L}]+/u, '').replace(/[^\p{L}\p{N}.')!]+$/u, '').replace(/’/g, "'");
  if (!name) return null;
  const known = TRAILS.find(t => t.siteNames.includes(name));
  return {
    name,
    level: levelFrom(raw) ?? known?.level ?? 'green',
    day: status(row.querySelector('.trail-col-day'), 'trail-open'),
    night: status(row.querySelector('.trail-col-night'), 'trail-open'),
    surface: orNA(textOf(row.querySelector('.trail-col-surface')).replace(/,\s*/g, ', ')),
    groomed: labels.includes('Groomed'),
    snowmaking: labels.includes('Snowmaking'),
    park: labels.includes('Terrain Park'),
  };
}

function parseLift(row: HTMLElement): LiftReport | null {
  const name = textOf(row.querySelector('.lift-col-name'));
  if (!name) return null;
  const dayCell = row.querySelector('.lift-col-day');
  const nightCell = row.querySelector('.lift-col-night');
  const day = status(dayCell, 'lift-open');
  const night = status(nightCell, 'lift-open');
  return {
    name,
    day,
    night,
    opens: day === 'open' ? orNA(textOf(dayCell)) : NA,
    closes: night === 'open' ? orNA(textOf(nightCell)) : NA,
    opensAt: day === 'open' ? minutes(row.getAttribute('data-lift-open')) : null,
    closesAt: day === 'open' || night === 'open' ? minutes(row.getAttribute('data-lift-close')) : null,
  };
}

function updatedText(root: HTMLElement, selector: string): string {
  return orNA(textOf(root.querySelector(selector)).replace(/^[^:]*updated:\s*/i, ''));
}

/** Reads the resort's conditions page. Throws if the page no longer has the tables. */
export function parseConditions(html: string): Conditions {
  const root = parseHtml(html);
  const trailTable = root.querySelector('#gp-trail-table');
  const liftTable = root.querySelector('#gp-lift-table');
  if (!trailTable && !liftTable) {
    throw new Error('The conditions page has changed and could not be read');
  }
  const top = root.querySelector('#gp-conds-top-table');
  const bottom = root.querySelector('#gp-conds-bot-table');
  const cell = (table: HTMLElement | null, column: string) =>
    orNA(textOf(table?.querySelector(`td.cond-col-${column}`)));
  const inches = (v: string) => (/^[\d.]+(\s*[-–]\s*[\d.]+)?$/.test(v) ? `${v.replace(/\s/g, '')}"` : v);

  const map = root.querySelectorAll('a[href]')
    .map(a => a.getAttribute('href') ?? '')
    .find(h => /wintertrailmap[^/]*\.(png|jpe?g|webp)$/i.test(h));

  return {
    snow: {
      natural: inches(cell(top, 'natural')),
      snowmaking: inches(cell(top, 'snowmaking')),
      new24h: inches(cell(top, 'newsnow')),
      weather: cell(top, 'weather'),
      surface: cell(bottom, 'primarysurface').replace(/,\s*/g, ', '),
      daysOpen: cell(bottom, 'daysopen'),
      inspected: cell(bottom, 'inspection').replace(/^0/, ''),
    },
    lifts: (liftTable?.querySelectorAll('tr.gp-lift-item') ?? []).map(parseLift).filter(l => l !== null),
    trails: (trailTable?.querySelectorAll('tr') ?? []).map(parseTrail).filter(t => t !== null),
    updated: {
      snow: updatedText(root, '.gp-conds-updated'),
      lifts: updatedText(root, '.gp-lifts-updated'),
      trails: updatedText(root, '.gp-trails-updated'),
    },
    trailMapUrl: safeUrl(map),
  };
}

const NA_SNOW: Snow = {
  natural: NA, snowmaking: NA, new24h: NA, weather: NA, surface: NA, daysOpen: NA, inspected: NA,
};

/** Shown until the first successful download: real names, and NA for everything else. */
export const NA_CONDITIONS: Conditions = {
  snow: NA_SNOW,
  lifts: LIFTS.map(l => ({
    name: l.siteName, day: 'na', night: 'na', opens: NA, closes: NA, opensAt: null, closesAt: null,
  })),
  trails: TRAILS.flatMap(t => t.siteNames.map(name => ({
    name, level: t.level, day: 'na' as const, night: 'na' as const, surface: NA,
    groomed: false, snowmaking: false, park: false,
  }))),
  updated: { snow: NA, lifts: NA, trails: NA },
  trailMapUrl: null,
};

export type LiftState = 'running' | 'later' | 'done' | 'closed' | 'na';

export function liftState(lift: LiftReport, now: Date): LiftState {
  if (lift.day === 'na' && lift.night === 'na') return 'na';
  if (lift.day !== 'open' && lift.night !== 'open') return 'closed';
  const t = resortClock(now.getTime()).minutes;
  if (lift.opensAt !== null && t < lift.opensAt) return 'later';
  if (lift.closesAt !== null && t >= lift.closesAt) return 'done';
  return 'running';
}
