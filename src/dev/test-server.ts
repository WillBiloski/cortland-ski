import Storage from 'expo-sqlite/kv-store';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { MyProfile } from '@/features/social/api';
import type { SharedRun } from '@/features/social/share';
import { ANALYSIS, analyze } from '@/features/tracking/analyze';
import { dropSessions } from '@/features/tracking/db';
import { packTrack, unpackTrack } from '@/features/tracking/pack';
import { seasonOf } from '@/features/tracking/stats';
import type { Fix } from '@/features/tracking/types';

/**
 * Made-up people to try the app with, and a pretend server for them that lives
 * on this phone. It answers the same questions as the real one, so every screen
 * runs its normal code. Nothing here reaches the real server, and builds for
 * release leave this whole folder out (see client.ts).
 *
 * The days come from scripts/build-test-profiles.mjs.
 */

interface Day {
  daysAgo: number; start: number; end: number;
  runs: number; drop_m: number; dist_m: number; top_mps: number; moving_s: number;
  trails: string[]; detail: SharedRun[]; track: string;
}
interface Person { id: string; username: string; display_name: string; days: Day[] }
interface Friendship { a: string; b: string; requested_by: string; accepted: boolean; asked?: number }
interface State {
  me: string;
  /** Midnight on the day you signed in. Days count back from here, so they stay put while you're signed in. */
  today: number;
  profiles: MyProfile[];
  friendships: Friendship[];
  blocks: { blocker: string; blocked: string }[];
  deleted: string[];
}
type Row = Record<string, unknown>;

/** Every made-up day's id starts with this, so they can be told apart from real ones. */
const MARK = 'test-';
const KEY = 'test.server';
const DAY_MS = 86_400_000;
const ABOUT: Record<string, string> = {
  'test-ben': 'Fast. Friends with Ana and Kai, and Zoe has asked',
  'test-ana': 'Steady. Friends with Ben and Kai, and Zoe has asked',
  'test-kai': 'New to skiing. Friends with Ben and Ana',
  'test-zoe': 'Waiting for replies to friend requests',
  'test-max': 'No friends yet. Try adding test_ben',
};

let loaded: Person[] | null = null;
const people = () => (loaded ??= require('./test-profiles.json') as Person[]);

function read(): State | null {
  try { return JSON.parse(Storage.getItemSync(KEY) ?? 'null') as State | null; } catch { return null; }
}
let state = read();
const save = () => (state ? Storage.setItemSync(KEY, JSON.stringify(state)) : Storage.removeItemSync(KEY));

const pair = (x: string, y: string) => (x < y ? { a: x, b: y } : { a: y, b: x });
const link = (from: string, to: string, accepted: boolean): Friendship => ({ ...pair(from, to), requested_by: from, accepted });
const between = (s: State, x: string, y: string) => s.friendships.find(f => f.a === pair(x, y).a && f.b === pair(x, y).b);

/** You and your friends, leaving out friends who keep their stats private. */
const visible = (s: State) => s.profiles.filter(p => p.id === s.me || (p.shares_stats && between(s, s.me, p.id)?.accepted));

const startOf = (s: State, d: Day) => s.today - d.daysAgo * DAY_MS + 9.5 * 3_600_000;

function days(s: State, who: readonly MyProfile[]) {
  return who.flatMap(p => people().find(x => x.id === p.id)!.days.map((d, i) => {
    const t0 = startOf(s, d);
    const { daysAgo: _, start, end, track, detail, ...totals } = d;
    return {
      ...totals,
      id: `${p.id}-${i + 1}`,
      user_id: p.id,
      started_at: new Date(t0 + start).toISOString(),
      ended_at: new Date(t0 + end).toISOString(),
      season: seasonOf(t0 + start),
      detail: detail.map(r => ({ ...r, start: t0 + r.start, times: (r.times ?? []).map(t => ({ ...t, at: t0 + t.at })) })),
    };
  })).filter(d => !s.deleted.includes(d.id));
}

const times = (s: State) => days(s, visible(s)).flatMap(d => d.detail.flatMap(r => r.times.map(t => ({
  ...t, session_id: d.id, user_id: d.user_id, season: d.season,
}))));

/** Worked out only when it's asked for, because it takes a moment. */
function backup(s: State, person: Person, i: number): Row {
  const d = person.days[i]!;
  const t0 = startOf(s, d);
  let fixes: Fix[] | null = null;
  const track = () => (fixes ??= unpackTrack(d.track).map(f => ({ ...f, t: f.t + t0 })));
  return {
    id: `${person.id}-${i + 1}`,
    started_at: new Date(t0).toISOString(),
    analysis: ANALYSIS,
    get summary() { return analyze(track()); },
    get track() { return packTrack(track()); },
  };
}

/** Ana laps the mountain for as long as the app is open. Kai was last seen a while ago. */
function positions(s: State) {
  const now = Date.now();
  return visible(s).flatMap(p => {
    if (p.id === s.me || (p.id !== 'test-ana' && p.id !== 'test-kai')) return [];
    const fixes = unpackTrack(people().find(x => x.id === p.id)!.days[0]!.track);
    const moving = p.id === 'test-ana';
    const at = moving ? now - 4000 : now - 12 * 60_000;
    const into = moving ? at % fixes[fixes.length - 1]!.t : 900_000;
    const f = fixes.findLast(x => x.t <= into) ?? fixes[0]!;
    return [{ user_id: p.id, display_name: p.display_name, lat: f.lat, lon: f.lon, at: new Date(at).toISOString() }];
  });
}

function totals(s: State, season: string) {
  const known = days(s, visible(s)).filter(d => d.season === season);
  return s.profiles.filter(p => p.id === s.me || between(s, s.me, p.id)?.accepted).map(p => {
    const theirs = known.filter(d => d.user_id === p.id);
    const sum = (key: 'runs' | 'drop_m' | 'dist_m') => theirs.reduce((n, d) => n + d[key], 0);
    return {
      user_id: p.id, username: p.username, display_name: p.display_name, shares_stats: p.shares_stats,
      days: theirs.length, runs: sum('runs'), drop_m: sum('drop_m'), dist_m: sum('dist_m'),
      top_mps: Math.max(0, ...theirs.map(d => d.top_mps)),
      trails: new Set(theirs.flatMap(d => d.trails)).size,
      last_day: theirs.map(d => d.started_at).sort().at(-1) ?? null,
    };
  });
}

function askFriend(s: State, username: string): string {
  const them = s.profiles.find(p => p.username === username.trim().toLowerCase());
  if (them?.id === s.me) throw new Error('self');
  if (!them || s.blocks.some(b => b.blocked === them.id)) throw new Error('not_found');
  const known = between(s, s.me, them.id);
  if (!known) {
    s.friendships.push({ ...link(s.me, them.id, false), asked: Date.now() });
    return 'requested';
  }
  if (known.accepted) return 'already_friends';
  if (known.requested_by === s.me) return 'already_requested';
  known.accepted = true;
  return 'accepted';
}

const drop = <T>(from: T[], gone: readonly unknown[]) => from.filter(x => !gone.includes(x));

function rowsOf(s: State, table: string): readonly object[] {
  switch (table) {
    case 'profiles': return s.profiles;
    case 'friendships':
      // Whoever you ask says yes a few seconds later.
      for (const f of s.friendships) if (f.asked && f.requested_by === s.me && Date.now() - f.asked > 5000) f.accepted = true;
      return s.friendships.filter(f => f.a === s.me || f.b === s.me);
    case 'blocks': return s.blocks.filter(b => b.blocker === s.me);
    case 'ski_sessions': return days(s, visible(s));
    case 'trail_times': return times(s);
    case 'backups': {
      const me = people().find(p => p.id === s.me)!;
      return s.profiles.find(p => p.id === s.me)!.keeps_backup
        ? me.days.map((_, i) => backup(s, me, i)).filter(b => !s.deleted.includes(b.id as string)) : [];
    }
    default: return [];
  }
}

function remove(s: State, table: string, gone: readonly Row[]) {
  if (table === 'friendships') s.friendships = drop(s.friendships, gone);
  if (table === 'blocks') s.blocks = drop(s.blocks, gone);
  if (table === 'ski_sessions') s.deleted.push(...gone.map(r => r.id as string));
}

/** Just the parts of a Supabase query that the app uses. */
class Query implements PromiseLike<{ data: unknown; error: null }> {
  private one = false;
  constructor(private rows: Row[], private work?: (rows: Row[]) => void) {}
  private keep(test: (r: Row) => boolean) { this.rows = this.rows.filter(test); return this; }
  select() { return this; }
  eq(key: string, value: unknown) { return this.keep(r => r[key] === value); }
  neq(key: string, value: unknown) { return this.keep(r => r[key] !== value); }
  in(key: string, values: readonly unknown[]) { return this.keep(r => values.includes(r[key])); }
  order(key: string, { ascending = true } = {}) {
    this.rows = [...this.rows].sort((a, b) => (String(a[key]) < String(b[key]) ? -1 : 1) * (ascending ? 1 : -1));
    return this;
  }
  limit(n: number) { this.rows = this.rows.slice(0, n); return this; }
  single() { this.one = true; return this; }
  maybeSingle() { return this.single(); }
  then<A, B>(done?: ((value: { data: unknown; error: null }) => A | PromiseLike<A>) | null, failed?: ((e: unknown) => B | PromiseLike<B>) | null) {
    return Promise.resolve().then(() => {
      this.work?.(this.rows);
      if (this.work) save();
      return { data: this.one ? this.rows[0] ?? null : this.rows, error: null };
    }).then(done, failed);
  }
}

const calls: Record<string, (s: State, args: Row) => unknown> = {
  request_friend: (s, a) => askFriend(s, a.p_username as string),
  accept_friend: (s, a) => { between(s, s.me, a.p_user as string)!.accepted = true; return true; },
  block_user: (s, a) => {
    s.friendships = drop(s.friendships, [between(s, s.me, a.p_user as string)]);
    s.blocks.push({ blocker: s.me, blocked: a.p_user as string });
  },
  leaderboard: (s, a) => totals(s, a.p_season as string),
  trail_bests: (s, a) => {
    const best = new Map<string, Row>();
    for (const t of times(s).sort((x, y) => x.seconds - y.seconds)) {
      const key = `${t.trail} ${t.user_id}`;
      if ((a.p_season && t.season !== a.p_season) || best.has(key)) continue;
      best.set(key, { ...t, display_name: s.profiles.find(p => p.id === t.user_id)!.display_name });
    }
    return [...best.values()];
  },
  friends_live: positions,
  share_position: () => null,
  save_alerts: () => null,
  delete_account: () => null,
};

function leave() {
  state = null;
  save();
  dropSessions(MARK);
}

const client = {
  auth: {
    getSession: async () => ({ data: { session: state && { user: { id: state.me } } } }),
    signOut: async () => { leave(); return { error: null }; },
  },
  from(table: string) {
    const s = state!;
    const rows = () => [...rowsOf(s, table)] as Row[];
    return {
      select: () => new Query(rows()),
      update: (next: Row) => new Query(rows(), found => found.forEach(r => Object.assign(r, next))),
      delete: () => new Query(rows(), found => remove(s, table, found)),
    };
  },
  async rpc(name: string, args: Row = {}) {
    try {
      const data = calls[name]!(state!, args);
      save();
      return { data: data ?? null, error: null };
    } catch (error) {
      return { data: null, error };
    }
  },
};

export const testServer = {
  /** Set while you're signed in as a test profile. */
  active: () => state !== null,
  client: client as unknown as SupabaseClient,
  profiles: () => people().map(({ id, display_name }) => ({ id, name: display_name, about: ABOUT[id]! })),
  signIn(me: string) {
    dropSessions(MARK);
    state = {
      me,
      today: new Date().setHours(0, 0, 0, 0),
      profiles: people().map(({ id, username, display_name }) => ({ id, username, display_name, shares_stats: true, keeps_backup: true })),
      friendships: [
        link('test-ben', 'test-ana', true), link('test-ben', 'test-kai', true), link('test-ana', 'test-kai', true),
        link('test-zoe', 'test-ben', false), link('test-zoe', 'test-ana', false),
      ],
      blocks: [],
      deleted: [],
    };
    save();
  },
};
