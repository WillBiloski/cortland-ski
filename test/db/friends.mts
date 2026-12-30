import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, test } from 'node:test';
import { expect } from 'expect';
import { PGlite } from '@electric-sql/pglite';

/** Runs the real migrations on a real Postgres, with a stand-in for Supabase's sign-in tables. */
const ANA = '00000000-0000-4000-8000-00000000000a';
const BEN = '00000000-0000-4000-8000-00000000000b';
const CAT = '00000000-0000-4000-8000-00000000000c';
const DAY = '10000000-0000-4000-8000-000000000001';

let db: PGlite;

/** Runs a query the way the app would, signed in as someone. */
async function as<T = any>(user: string | null, sql: string, args: unknown[] = [], role = user ? 'authenticated' : 'anon'): Promise<T[]> {
  return db.transaction(async tx => {
    await tx.query(`select set_config('test.uid', $1, true)`, [user ?? '']);
    await tx.exec(`set local role ${role}`);
    return (await tx.query<T>(sql, args)).rows;
  });
}

const addDay = (user: string, id: string, extra: Partial<Record<string, unknown>> = {}) => {
  const row = { id, started_at: '2026-12-30T15:00Z', ended_at: '2026-12-30T18:00Z', season: '2026-27', runs: 5, drop_m: 1000, dist_m: 5000, top_mps: 15, moving_s: 900, trails: ['iliad', 'odyssey'], ...extra };
  const keys = Object.keys(row);
  return as(user, `insert into ski_sessions (${keys}) values (${keys.map((_, i) => `$${i + 1}`)})`, Object.values(row));
};

beforeEach(async () => {
  db = new PGlite();
  await db.exec(`
    create role anon; create role authenticated; create role service_role bypassrls;
    create schema auth;
    create table auth.users (id uuid primary key);
    create function auth.uid() returns uuid language sql stable as
      $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
    grant usage on schema auth, public to anon, authenticated, service_role;
    alter default privileges in schema public grant all on tables to anon, authenticated;
  `);
  const dir = path.join(import.meta.dirname, '../../supabase/migrations');
  for (const file of readdirSync(dir).sort()) await db.exec(readFileSync(path.join(dir, file), 'utf8'));
  for (const [id, name] of [[ANA, 'ana'], [BEN, 'ben'], [CAT, 'cat']] as const) {
    await db.query('insert into auth.users values ($1)', [id]);
    await as(id, 'insert into profiles (id, username, display_name) values ($1, $2, $3)', [id, name, name.toUpperCase()]);
  }
});
afterEach(() => db.close());

const befriend = async (x: string, y: string, yName: string) => {
  await as(x, 'select request_friend($1)', [yName]);
  await as(y, 'select accept_friend($1)', [x]);
};
const daysSeen = async (viewer: string, owner: string) =>
  (await as(viewer, 'select id from ski_sessions where user_id = $1', [owner])).length;

test('strangers see nothing', async () => {
  await addDay(BEN, DAY);
  expect(await daysSeen(ANA, BEN)).toBe(0);
  expect(await as(ANA, 'select username from profiles')).toEqual([{ username: 'ana' }]);
  await expect(as(null, 'select * from profiles')).rejects.toThrow(/permission denied/);
  await expect(as(null, 'select * from ski_sessions')).rejects.toThrow(/permission denied/);
  await expect(as(null, `select request_friend('ana')`)).rejects.toThrow(/permission denied/);
});

test('a request shows the name but not the stats until it is accepted', async () => {
  await addDay(BEN, DAY);
  expect(await as(ANA, `select request_friend(' Ben ') as r`)).toEqual([{ r: 'requested' }]);
  expect(await as(BEN, 'select username from profiles order by 1')).toHaveLength(2);
  expect(await daysSeen(ANA, BEN)).toBe(0);
  // The person asking can't accept for the other.
  expect(await as(ANA, 'select accept_friend($1) as ok', [BEN])).toEqual([{ ok: false }]);
  expect(await daysSeen(ANA, BEN)).toBe(0);
  expect(await as(BEN, 'select accept_friend($1) as ok', [ANA])).toEqual([{ ok: true }]);
  expect(await daysSeen(ANA, BEN)).toBe(1);
  expect(await daysSeen(CAT, BEN)).toBe(0);
});

test('asking each other makes you friends', async () => {
  await as(ANA, `select request_friend('ben')`);
  expect(await as(ANA, `select request_friend('ben') as r`)).toEqual([{ r: 'already_requested' }]);
  expect(await as(BEN, `select request_friend('ana') as r`)).toEqual([{ r: 'accepted' }]);
  expect(await as(BEN, `select request_friend('ana') as r`)).toEqual([{ r: 'already_friends' }]);
});

test('friendships cannot be forged', async () => {
  await expect(as(ANA, 'insert into friendships (a, b, requested_by, accepted) values ($1, $2, $2, true)', [ANA, BEN])).rejects.toThrow(/permission denied/);
  await as(ANA, `select request_friend('ben')`);
  await expect(as(ANA, 'update friendships set accepted = true')).rejects.toThrow(/permission denied/);
  await expect(as(ANA, `select request_friend('ana')`)).rejects.toThrow('self');
  await expect(as(ANA, `select request_friend('nobody')`)).rejects.toThrow('not_found');
});

test('turning sharing off hides days at once', async () => {
  await addDay(BEN, DAY);
  await befriend(ANA, BEN, 'ben');
  await as(BEN, 'update profiles set shares_stats = false where id = $1', [BEN]);
  expect(await daysSeen(ANA, BEN)).toBe(0);
  expect(await daysSeen(BEN, BEN)).toBe(1);
  const [ben] = await as(ANA, `select * from leaderboard('2026-27') where username = 'ben'`);
  expect(ben).toMatchObject({ shares_stats: false, runs: 0 });
});

test('unfriending and blocking', async () => {
  await addDay(BEN, DAY);
  await befriend(ANA, BEN, 'ben');
  await as(ANA, 'delete from friendships where a = $1 and b = $2', [ANA, BEN]);
  expect(await daysSeen(ANA, BEN)).toBe(0);

  await befriend(ANA, BEN, 'ben');
  await as(BEN, 'select block_user($1)', [ANA]);
  expect(await daysSeen(ANA, BEN)).toBe(0);
  await expect(as(ANA, `select request_friend('ben')`)).rejects.toThrow('not_found');
  expect(await as(ANA, 'select * from blocks')).toEqual([]); // they aren't told
  await as(BEN, 'delete from blocks where blocked = $1', [ANA]);
  expect(await as(ANA, `select request_friend('ben') as r`)).toEqual([{ r: 'requested' }]);
});

test('you can only write your own rows', async () => {
  await befriend(ANA, BEN, 'ben');
  await addDay(BEN, DAY);
  await expect(addDay(ANA, '10000000-0000-4000-8000-000000000002', { user_id: BEN })).rejects.toThrow(/row-level security/);
  await as(ANA, 'update ski_sessions set runs = 299');
  await as(ANA, 'delete from ski_sessions');
  await as(ANA, `update profiles set display_name = 'x' where id = $1`, [BEN]);
  expect(await as(BEN, 'select runs from ski_sessions')).toEqual([{ runs: 5 }]);
  expect(await as(BEN, 'select display_name from profiles where id = $1', [BEN])).toEqual([{ display_name: 'BEN' }]);
  await expect(addDay(ANA, '10000000-0000-4000-8000-000000000003', { top_mps: 200 })).rejects.toThrow(/check constraint/);
});

test('leaderboard adds up a season', async () => {
  await befriend(ANA, BEN, 'ben');
  await addDay(BEN, DAY);
  await addDay(BEN, '10000000-0000-4000-8000-000000000002', { trails: ['iliad', 'castor'], top_mps: 20 });
  await addDay(BEN, '10000000-0000-4000-8000-000000000003', { season: '2025-26' });
  await addDay(CAT, '10000000-0000-4000-8000-000000000004');
  const rows = await as(ANA, `select username, days::int, runs::int, drop_m, top_mps, trails::int from leaderboard('2026-27') order by 1`);
  expect(rows).toEqual([
    { username: 'ana', days: 0, runs: 0, drop_m: 0, top_mps: 0, trails: 0 },
    { username: 'ben', days: 1, runs: 10, drop_m: 2000, top_mps: 20, trails: 3 },
  ]);
});

test('deleting an account removes everything', async () => {
  await befriend(ANA, BEN, 'ben');
  await addDay(BEN, DAY);
  await as(BEN, 'select delete_account()');
  for (const table of ['ski_sessions', 'friendships']) {
    expect((await db.query(`select * from ${table}`)).rows).toEqual([]);
  }
  expect((await db.query('select username from profiles order by 1')).rows).toEqual([{ username: 'ana' }, { username: 'cat' }]);
});

test('usernames are unique and tidy', async () => {
  await db.query('insert into auth.users values ($1)', [DAY]);
  const make = (name: string) => as(DAY, 'insert into profiles (id, username, display_name) values ($1, $2, $2)', [DAY, name]);
  await expect(make('ana')).rejects.toThrow(/unique/);
  await expect(make('No Spaces')).rejects.toThrow(/check constraint/);
  await make('dan_99');
});

/** A day with timed trails, the way the app uploads it. */
const timing = (trail: string, seconds: number, at = 1) => ({ trail, at, seconds, top_mps: 15, dist_m: 600, stopped_s: 0, splits: [0, seconds / 2, seconds] });
const timedDay = (user: string, id: string, times: unknown[], extra = {}) =>
  addDay(user, id, { detail: JSON.stringify([{ start: 1, trails: [], times }]), ...extra });
const bests = async (user: string, season: string | null = null, trail: string | null = null) =>
  (await as(user, 'select trail, display_name as who, seconds from trail_bests($1, $2) order by trail, seconds', [season, trail]));
const D = (n: number) => `10000000-0000-4000-8000-00000000000${n}`;

test('trail times come from shared days and rank friends', async () => {
  await befriend(ANA, BEN, 'ben');
  await timedDay(ANA, D(1), [timing('odyssey', 50, 1), timing('odyssey', 48, 2), timing('stoic', 40, 3)]);
  await timedDay(BEN, D(2), [timing('odyssey', 45)]);
  await timedDay(BEN, D(3), [timing('odyssey', 30)], { season: '2025-26' });
  await timedDay(CAT, D(4), [timing('odyssey', 20)]);
  expect(await bests(ANA, '2026-27')).toEqual([
    { trail: 'odyssey', who: 'BEN', seconds: 45 }, { trail: 'odyssey', who: 'ANA', seconds: 48 }, { trail: 'stoic', who: 'ANA', seconds: 40 },
  ]);
  expect((await bests(ANA, null, 'odyssey'))[0]).toEqual({ trail: 'odyssey', who: 'BEN', seconds: 30 });
  expect(await bests(CAT)).toEqual([{ trail: 'odyssey', who: 'CAT', seconds: 20 }]);
  // Hidden with the rest of someone's stats, and gone with the day.
  await as(BEN, 'update profiles set shares_stats = false where id = $1', [BEN]);
  expect((await bests(ANA)).map(b => b.who)).toEqual(['ANA', 'ANA']);
  await as(ANA, 'delete from ski_sessions where id = $1', [D(1)]);
  expect(await bests(ANA)).toEqual([]);
});

test('uploading a day again replaces its times', async () => {
  await timedDay(ANA, D(1), [timing('odyssey', 50), timing('stoic', 40)]);
  await as(ANA, 'update ski_sessions set detail = $1 where id = $2', [JSON.stringify([{ times: [timing('odyssey', 47)] }]), D(1)]);
  expect(await bests(ANA)).toEqual([{ trail: 'odyssey', who: 'ANA', seconds: 47 }]);
});

test('times cannot be written directly, and impossible ones are dropped', async () => {
  await timedDay(ANA, D(1), [timing('odyssey', 6), { ...timing('stoic', 40), top_mps: 90 }, timing('iliad', 60), { trail: 'zeus' }]);
  await addDay(ANA, D(2), { detail: JSON.stringify([{ times: 'nonsense' }, { start: 1 }]) });
  expect(await bests(ANA)).toEqual([{ trail: 'iliad', who: 'ANA', seconds: 60 }]);
  await expect(as(ANA, 'update trail_times set seconds = 5')).rejects.toThrow(/permission denied/);
  await expect(as(ANA, `insert into trail_times (session_id, user_id, trail, at, season, seconds, top_mps, dist_m, stopped_s, splits)
    values ($1, $2, 'zeus', 1, '2026-27', 20, 10, 300, 0, '{0,20}')`, [D(1), ANA])).rejects.toThrow(/permission denied/);
});

test('turning backup off deletes your backups and refuses new ones', async () => {
  const save = (user: string) => as(user, `insert into backups (user_id, id, started_at, analysis, summary, track) values ($1, $2, now(), 2, '{}', '1,a')
    on conflict (user_id, id) do update set track = excluded.track`, [user, DAY]);
  const count = async () => (await db.query<{ user_id: string }>('select user_id from backups order by user_id')).rows.map(r => r.user_id);
  await save(ANA);
  await save(ANA);
  await save(BEN);
  await as(ANA, 'update profiles set keeps_backup = false where id = $1', [ANA]);
  expect(await count()).toEqual([BEN]);
  await expect(save(ANA)).rejects.toThrow(/row-level security/);
  await as(ANA, 'update profiles set keeps_backup = true where id = $1', [ANA]);
  await save(ANA);
  expect((await count()).sort()).toEqual([ANA, BEN].sort());
  await db.query('delete from backups');
});

test('backups are private, even from friends', async () => {
  await befriend(ANA, BEN, 'ben');
  const save = (user: string, owner: string) => as(user, 'insert into backups (user_id, id, started_at, analysis, summary, track) values ($1, $2, now(), 2, $3, $4)', [owner, DAY, '{}', '1,a b c']);
  await save(BEN, BEN);
  await save(ANA, ANA); // the same day id doesn't clash between people
  expect(await as(ANA, 'select user_id from backups')).toEqual([{ user_id: ANA }]);
  await expect(save(ANA, BEN)).rejects.toThrow(/row-level security/);
  await as(ANA, 'delete from backups');
  expect(await as(BEN, 'select track from backups')).toEqual([{ track: '1,a b c' }]);
  await expect(as(null, 'select * from backups')).rejects.toThrow(/permission denied/);
  await as(BEN, 'select delete_account()');
  expect((await db.query('select * from backups')).rows).toEqual([]);
});

test('friends on the map: only friends, only the resort, only for an hour', async () => {
  await befriend(ANA, BEN, 'ben');
  const here = (user: string, lat = 42.503, lon = -76.14, ago = 0) => as(user, 'select share_position($1, $2, $3)', [lat, lon, ago]);
  const seen = async (user: string) => (await as(user, 'select display_name as who from friends_live()')).map(r => r.who);
  await here(BEN);
  expect(await seen(ANA)).toEqual(['BEN']);
  expect(await seen(CAT)).toEqual([]);
  expect(await seen(BEN)).toEqual([]);
  expect(await as(CAT, 'select * from live_positions')).toEqual([]);
  // Only the latest is kept.
  await here(BEN, 42.505);
  expect((await db.query('select lat from live_positions')).rows).toEqual([{ lat: 42.505 }]);
  // Nowhere but the resort.
  await expect(here(BEN, 42.44, -76.5)).rejects.toThrow(/check constraint/);
  await expect(as(BEN, 'update live_positions set lat = 42.49')).rejects.toThrow(/permission denied/);
  // Old positions disappear, and are then deleted.
  await db.exec(`update live_positions set at = now() - interval '61 minutes'`);
  expect(await seen(ANA)).toEqual([]);
  expect(await as(ANA, 'select * from live_positions')).toEqual([]);
  await db.exec(`update live_positions set at = now() - interval '3 hours'`);
  await here(CAT);
  expect((await db.query('select user_id from live_positions')).rows).toEqual([{ user_id: CAT }]);
  // Stopping, and unfriending.
  await here(BEN);
  await as(ANA, 'delete from live_positions');
  expect(await seen(ANA)).toEqual(['BEN']);
  await as(ANA, 'select block_user($1)', [BEN]);
  expect(await seen(ANA)).toEqual([]);
  await as(BEN, 'delete from live_positions');
  expect((await db.query('select user_id from live_positions')).rows).toEqual([{ user_id: CAT }]);
});

test('alerts belong to a phone, and move with it', async () => {
  const token = 'ExponentPushToken[abc123]';
  const save = (user: string, t = token) => as(user, 'select save_alerts($1, 3, $2, $3)', [t, ['odyssey'], ['lift-1']]);
  await save(ANA);
  expect(await as(ANA, 'select snow_inches, trails from alerts')).toEqual([{ snow_inches: 3, trails: ['odyssey'] }]);
  expect(await as(BEN, 'select * from alerts')).toEqual([]);
  await save(BEN); // signed in on the same phone
  expect(await as(ANA, 'select * from alerts')).toEqual([]);
  expect(await as(BEN, 'select trails from alerts')).toHaveLength(1);
  await expect(save(ANA, 'nonsense')).rejects.toThrow(/check constraint/);
  await expect(as(null, 'select save_alerts($1, 3, $2, $2)', [token, []])).rejects.toThrow(/permission denied/);
});

test('only the alerts job can run a check, and not twice in a row', async () => {
  await expect(as(ANA, 'select claim_alert_check()')).rejects.toThrow(/permission denied/);
  await expect(as(ANA, 'select * from alert_state')).rejects.toThrow(/permission denied/);
  const claim = async () => (await as(null, 'select claim_alert_check() as seen', [], 'service_role'))[0].seen;
  expect(await claim()).toEqual({});
  expect(await claim()).toBeNull();
  await as(null, `update alert_state set seen = '{"day":"x"}' where only_row`, [], 'service_role');
  await db.exec(`update alert_state set checked_at = now() - interval '5 minutes'`);
  expect(await claim()).toEqual({ day: 'x' });
});
