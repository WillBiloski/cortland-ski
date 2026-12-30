import Storage from 'expo-sqlite/kv-store';
import { client, me, ok } from '@/features/social/api';
import type { Timing } from '@/features/tracking/types';
import type { Entry, TimeRef } from './board';

interface BestRow { trail: string; user_id: string; display_name: string; session_id: string; at: number; seconds: number }

/** Friends' best times, and yours from other phones. No season means all time. */
export async function serverBests(season: string | null): Promise<{ entries: Entry[]; stale: boolean }> {
  const mine = await me();
  const key = `times.v1.${mine}.${season ?? 'all'}`;
  const shape = (rows: BestRow[]): Entry[] => rows.map(r => ({
    trail: r.trail, session: r.session_id, at: r.at, seconds: r.seconds,
    who: r.user_id === mine ? null : { id: r.user_id, name: r.display_name },
  }));
  try {
    const rows = ok(await client().rpc('trail_bests', { p_season: season })) as BestRow[];
    Storage.setItem(key, JSON.stringify(rows)).catch(() => {});
    return { entries: shape(rows), stale: false };
  } catch (e) {
    // Signal on the hill comes and goes, so fall back to the last answer.
    const saved = await Storage.getItem(key).catch(() => null);
    if (!saved) throw e;
    return { entries: shape(JSON.parse(saved)), stale: true };
  }
}

export interface FullTime extends TimeRef { name: string; you: boolean; timing: Timing }

/** One time with everything needed to compare it. Null if it was deleted or is no longer shared. */
export async function serverTime(ref: TimeRef): Promise<FullTime | null> {
  const mine = await me();
  const { data: t, error } = await client().from('trail_times')
    .select('user_id, seconds, top_mps, dist_m, stopped_s, splits')
    .eq('session_id', ref.session).eq('trail', ref.trail).eq('at', ref.at).maybeSingle();
  if (error) throw error;
  if (!t) return null;
  const person = ok(await client().from('profiles').select('display_name').eq('id', t.user_id).maybeSingle());
  return {
    ...ref, name: person?.display_name ?? 'A friend', you: t.user_id === mine,
    timing: { start: ref.at, seconds: t.seconds, topMps: t.top_mps, distM: t.dist_m, stoppedS: t.stopped_s, splits: t.splits },
  };
}
