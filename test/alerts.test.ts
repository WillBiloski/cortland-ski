import { readFileSync } from 'node:fs';
import path from 'node:path';
import { createJob } from '../server/alerts';
import { messagesFor, whatsNew, type Seen, type Subscriber } from '../src/features/alerts/check';
import { parseConditions } from '../src/features/conditions/parse';
import type { Conditions } from '../src/features/conditions/types';

const html = readFileSync(path.join(__dirname, 'fixtures/current-conditions.html'), 'utf8');
const base = parseConditions(html);

/** The saved report with some rows opened or closed, and other snow. */
function report({ open = [], closed = [], snow = base.snow.new24h, at = base.updated.snow }: {
  open?: string[]; closed?: string[]; snow?: string; at?: string;
}): Conditions {
  const set = <T extends { name: string; day: string; night: string }>(rows: T[]) => rows.map(r => (
    open.includes(r.name) ? { ...r, day: 'open' } : closed.includes(r.name) ? { ...r, day: 'closed', night: 'closed' } : r)) as T[];
  return { ...base, snow: { ...base.snow, new24h: snow }, updated: { ...base.updated, snow: at }, trails: set(base.trails), lifts: set(base.lifts) };
}
const person = (extra: Partial<Subscriber> = {}): Subscriber => ({ token: 'ExponentPushToken[a]', snow_inches: null, trails: [], lifts: [], ...extra });
const DAY = '2026-12-30';

/** Feeds reports through one after another, as the job does. */
function follow(steps: [Conditions, string][], seen: Seen = {}) {
  return steps.map(([r, day]) => {
    const { news, next } = whatsNew(seen, r, day);
    seen = next;
    return news;
  });
}

test('the first look announces nothing', () => {
  expect(follow([[report({ snow: '10"' }), DAY]])).toEqual([{ snow: null, trails: [], lifts: [] }]);
});

test('a trail or lift opening is announced once a day', () => {
  const shut = report({ closed: ['Odyssey', 'Lift 5'] });
  const now = report({ open: ['Odyssey', 'Lift 5'] });
  const [, first, still, , flicker, , tomorrow] = follow([[shut, DAY], [now, DAY], [now, DAY], [shut, DAY], [now, DAY], [shut, '2026-12-31'], [now, '2026-12-31']]);
  expect(first).toMatchObject({ trails: ['odyssey'], lifts: ['lift-5'] });
  expect(still).toMatchObject({ trails: [], lifts: [] });
  expect(flicker!.trails).toEqual([]);
  expect(tomorrow!.trails).toEqual(['odyssey']);
});

test('a status that goes missing and comes back is not an opening', () => {
  const now = report({ open: ['Odyssey'] });
  const blank = { ...now, trails: now.trails.map(t => ({ ...t, day: 'na' as const, night: 'na' as const })) };
  expect(follow([[now, DAY], [blank, DAY], [now, DAY]]).map(n => n.trails)).toEqual([[], [], []]);
});

test('snow is announced when a new report has more, not again the next morning', () => {
  const [, none, some, same, more, morning, fresh] = follow([
    [report({ snow: '0"', at: 'Mon' }), DAY],
    [report({ snow: 'NA', at: 'Mon noon' }), DAY],
    [report({ snow: '2-3"', at: 'Mon 3pm' }), DAY],
    [report({ snow: '2-3"', at: 'Mon 4pm' }), DAY],
    [report({ snow: '6"', at: 'Mon 5pm' }), DAY],
    [report({ snow: '6"', at: 'Mon 5pm' }), '2026-12-31'],
    [report({ snow: '4"', at: 'Tue 6am' }), '2026-12-31'],
  ]).map(n => n.snow);
  expect(none).toBeNull();
  expect(some).toEqual({ inches: 2, before: 0, text: '2-3"' });
  expect(same).toBeNull();
  expect(more).toEqual({ inches: 6, before: 2, text: '6"' });
  expect(morning).toBeNull();
  expect(fresh).toEqual({ inches: 4, before: 0, text: '4"' });
});

test('people only hear about what they asked for', () => {
  const news = { snow: { inches: 4, before: 0, text: '4"' }, trails: ['odyssey', 'iliad'], lifts: ['lift-5'] };
  expect(messagesFor(news, [person()])).toEqual([]);
  expect(messagesFor(news, [person({ snow_inches: 6, trails: ['zeus'] })])).toEqual([]);
  expect(messagesFor(news, [person({ snow_inches: 3 })])).toMatchObject([{ title: '4" of new snow' }]);
  expect(messagesFor(news, [person({ trails: ['odyssey'] })])).toMatchObject([{ title: 'Odyssey is open' }]);
  expect(messagesFor(news, [person({ trails: ['odyssey', 'iliad'], lifts: ['lift-5'] })])).toMatchObject([
    { title: 'Odyssey and 2 more just opened', body: 'Now open: Odyssey, Iliad and Lift 5.' },
  ]);
  // Already told at 3 inches, so 5 is not news to them. It is to someone waiting for 5.
  const later = { snow: { inches: 5, before: 3, text: '5"' }, trails: [], lifts: [] };
  expect(messagesFor(later, [person({ snow_inches: 1 }), person({ token: 'b', snow_inches: 5 })]).map(m => m.to)).toEqual(['b']);
});

describe('the job', () => {
  const NOON = new Date('2026-12-30T17:00Z');
  let state: Record<string, unknown> | null;
  let calls: { url: string; method: string; body: any }[];
  let tickets: unknown[] | null;

  beforeEach(() => {
    calls = [];
    tickets = [{ status: 'ok', id: 't1' }];
    state = { ...follow2({ closed: ['Odyssey'] }), sent: [] };
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    global.fetch = jest.fn(async (input: any, init: any = {}) => {
      const url = String(input);
      const body = init.body ? JSON.parse(init.body) : undefined;
      calls.push({ url, method: init.method ?? 'GET', body });
      const reply = (data: unknown, status = 200) => ({ ok: status < 400, status, text: async () => (typeof data === 'string' ? data : JSON.stringify(data)), json: async () => data }) as any;
      if (url.includes('greekpeak.net')) return reply(html.replace(/trail-closed/g, 'trail-open'));
      if (url.includes('claim_alert_check')) return reply(state);
      if (url.includes('getReceipts')) return reply({ data: { old: { status: 'error', message: '', details: { error: 'DeviceNotRegistered' } } } });
      if (url.includes('/push/send')) return tickets ? reply({ data: tickets }) : reply('down', 503);
      if (url.includes('alerts?select')) return reply([person({ trails: ['odyssey'] })]);
      return reply('');
    }) as any;
  });
  afterEach(() => jest.restoreAllMocks());

  /** What the job would have saved after seeing a report. */
  const follow2 = (change: Parameters<typeof report>[0]) => whatsNew({}, report(change), DAY).next;
  const run = createJob({ url: 'https://db.test', key: 'k' });
  const saved = () => calls.find(c => c.method === 'PATCH')?.body.seen;

  test('sends a message and remembers it', async () => {
    expect(await run(NOON)).toBe('sent 1');
    expect(calls.find(c => c.url.includes('/push/send'))!.body).toMatchObject([{ title: 'Odyssey is open', to: 'ExponentPushToken[a]' }]);
    expect(saved()).toMatchObject({ day: DAY, open: { 'trail:odyssey': true }, sent: [{ id: 't1', token: 'ExponentPushToken[a]' }] });
  });
  test('tries again next time when sending fails', async () => {
    tickets = null;
    await expect(run(NOON)).rejects.toThrow('503');
    expect(saved()).toBeUndefined();
  });
  test('forgets phones that removed the app', async () => {
    tickets = [{ status: 'error', message: 'gone', details: { error: 'DeviceNotRegistered' } }];
    state!.sent = [{ id: 'old', token: 'ExponentPushToken[z]' }];
    await run(NOON);
    expect(calls.filter(c => c.method === 'DELETE').map(c => decodeURIComponent(c.url.split('eq.')[1]!))).toEqual(['ExponentPushToken[z]', 'ExponentPushToken[a]']);
  });
  test('rests at night and between checks', async () => {
    expect(await run(new Date('2026-12-30T07:00Z'))).toBe('asleep');
    expect(calls).toEqual([]);
    state = null;
    expect(await run(NOON)).toBe('too soon');
    expect(calls).toHaveLength(1);
  });
});
