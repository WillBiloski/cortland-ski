import { supabase, testServer } from './client';
import type { SharedRun } from './share';

export interface Profile {
  id: string;
  username: string;
  display_name: string;
  shares_stats: boolean;
}

/** Your own profile, with the setting only you can see. */
export interface MyProfile extends Profile {
  keeps_backup: boolean;
}

export interface Standing {
  user_id: string;
  username: string;
  display_name: string;
  shares_stats: boolean;
  days: number;
  runs: number;
  drop_m: number;
  dist_m: number;
  top_mps: number;
  trails: number;
  last_day: string | null;
}

export interface FriendDay {
  id: string;
  user_id: string;
  started_at: string;
  ended_at: string;
  runs: number;
  drop_m: number;
  dist_m: number;
  top_mps: number;
  moving_s: number;
  trails: string[];
}

export interface Link {
  person: Profile;
  state: 'friend' | 'incoming' | 'outgoing';
}

/** An error whose message can be shown as it is. */
export class SocialError extends Error {}

const MESSAGES: [RegExp, string][] = [
  [/not_found/, 'No one has that username. Check the spelling with your friend.'],
  [/\bself\b/, 'That’s your own username.'],
  [/too_many_requests/, 'You have 50 requests waiting. Cancel some before sending more.'],
  [/no_profile/, 'Choose a username first.'],
  [/duplicate key|unique/i, 'That username is taken. Try another.'],
  [/profiles_username_check/, 'Use 3 to 20 letters, numbers or underscores.'],
  [/invalid login credentials/i, 'That email and password don’t match.'],
  [/already registered/i, 'There’s already an account with that email. Sign in instead.'],
  [/email not confirmed/i, 'Open the link we emailed you, then sign in.'],
  [/password should be/i, 'Use a password with at least 8 characters.'],
  [/rate limit|too many/i, 'Too many tries. Wait a minute and try again.'],
  [/network request failed|fetch failed|failed to fetch|aborted/i, 'No connection. Try again when you have signal.'],
];

export function friendly(e: unknown): string {
  if (e instanceof SocialError) return e.message;
  const text = e && typeof e === 'object' && 'message' in e ? String(e.message) : String(e);
  return MESSAGES.find(([pattern]) => pattern.test(text))?.[1] ?? 'Something went wrong. Try again.';
}

export function client() {
  if (testServer?.active()) return testServer.client;
  if (!supabase) throw new SocialError('Friends isn’t set up in this build.');
  return supabase;
}

export function ok<T>({ data, error }: { data: T; error: unknown }): NonNullable<T> {
  if (error) throw error;
  return data as NonNullable<T>;
}

export async function me(): Promise<string> {
  const { data } = await client().auth.getSession();
  if (!data.session) throw new SocialError('Sign in first.');
  return data.session.user.id;
}

const PROFILE = 'id, username, display_name, shares_stats';
const MINE = 'id, username, display_name, shares_stats, keeps_backup';

export async function myProfile(): Promise<MyProfile | null> {
  const { data, error } = await client().from('profiles').select(MINE).eq('id', await me()).maybeSingle();
  if (error) throw error;
  return data;
}

export async function createProfile(username: string, displayName: string): Promise<MyProfile> {
  const row = { id: await me(), username: username.trim().toLowerCase(), display_name: displayName.trim() };
  return ok(await client().from('profiles').insert(row).select(MINE).single());
}

export async function updateProfile(changes: Partial<Omit<MyProfile, 'id' | 'username'>>): Promise<MyProfile> {
  return ok(await client().from('profiles').update(changes).eq('id', await me()).select(MINE).single());
}

export async function links(): Promise<Link[]> {
  const mine = await me();
  const rows = ok(await client().from('friendships').select('a, b, requested_by, accepted'));
  if (!rows.length) return [];
  const others = rows.map(r => (r.a === mine ? r.b : r.a) as string);
  const people = ok(await client().from('profiles').select(PROFILE).in('id', others)) as Profile[];
  return rows.flatMap((r, i): Link[] => {
    const person = people.find(p => p.id === others[i]);
    if (!person) return [];
    return [{ person, state: r.accepted ? 'friend' : r.requested_by === mine ? 'outgoing' : 'incoming' }];
  });
}

export async function requestFriend(username: string): Promise<'requested' | 'accepted' | 'already_friends' | 'already_requested'> {
  return ok(await client().rpc('request_friend', { p_username: username.replace(/^@/, '') }));
}

export async function acceptFriend(user: string): Promise<void> {
  ok(await client().rpc('accept_friend', { p_user: user }));
}

/** Unfriends, declines or cancels, depending on where things stand. */
export async function endLink(user: string): Promise<void> {
  const mine = await me();
  const [a, b] = mine < user ? [mine, user] : [user, mine];
  const { error } = await client().from('friendships').delete().eq('a', a).eq('b', b);
  if (error) throw error;
}

export async function blockUser(user: string): Promise<void> {
  const { error } = await client().rpc('block_user', { p_user: user });
  if (error) throw error;
}

export async function blocked(): Promise<Profile[]> {
  const rows = ok(await client().from('blocks').select('blocked'));
  if (!rows.length) return [];
  return ok(await client().from('profiles').select(PROFILE).in('id', rows.map(r => r.blocked)));
}

export async function unblock(user: string): Promise<void> {
  const { error } = await client().from('blocks').delete().eq('blocker', await me()).eq('blocked', user);
  if (error) throw error;
}

export async function leaderboard(season: string): Promise<Standing[]> {
  return ok(await client().rpc('leaderboard', { p_season: season }));
}

const DAY = 'id, user_id, started_at, ended_at, runs, drop_m, dist_m, top_mps, moving_s, trails';

/** Recent days from friends, or from one person. */
export async function friendDays(user?: string): Promise<FriendDay[]> {
  const base = client().from('ski_sessions').select(DAY).order('started_at', { ascending: false }).limit(user ? 60 : 20);
  return ok(await (user ? base.eq('user_id', user) : base.neq('user_id', await me())));
}

export async function friendRuns(day: string): Promise<{ day: FriendDay; runs: SharedRun[] }> {
  const { detail, ...rest } = ok(await client().from('ski_sessions').select(`${DAY}, detail`).eq('id', day).single()) as FriendDay & { detail: SharedRun[] };
  return { day: rest, runs: detail };
}
