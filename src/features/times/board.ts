import { seasonOf } from '@/features/tracking/stats';
import type { SavedSession } from '@/features/tracking/db';
import type { Timing } from '@/features/tracking/types';

/** Points at one go down a trail, on this phone or a friend's. */
export interface TimeRef {
  trail: string;
  session: string;
  at: number;
}

export interface Entry extends TimeRef {
  /** Null for you. */
  who: { id: string; name: string } | null;
  seconds: number;
}

/** Your own timed runs, straight from this phone, so they show without a connection. */
export function myTimes(saved: readonly SavedSession[], me: string | null, season: string | null): (Entry & { timing: Timing })[] {
  return saved
    .filter(s => (!s.owner || !me || s.owner === me) && (!season || seasonOf(s.session.start) === season))
    .flatMap(s => s.session.runs.flatMap(r => r.parts.flatMap(p => (p.trail && p.timing
      ? [{ trail: p.trail, session: s.id, at: p.timing.start, who: null, seconds: p.timing.seconds, timing: p.timing }]
      : []))));
}

export interface Ranked extends Entry { rank: number }

/**
 * Everyone's best on each trail, fastest first. GPS is good to about a second,
 * so times that round to the same second share a place.
 */
export function rank(entries: readonly Entry[]): Map<string, Ranked[]> {
  const best = new Map<string, Entry>();
  for (const e of entries) {
    const key = `${e.trail} ${e.who?.id ?? ''}`;
    const known = best.get(key);
    if (!known || e.seconds < known.seconds) best.set(key, e);
  }
  const boards = new Map<string, Ranked[]>();
  for (const e of [...best.values()].sort((a, b) => a.seconds - b.seconds)) {
    const board = boards.get(e.trail) ?? [];
    const last = board[board.length - 1];
    const tied = last && Math.round(last.seconds) === Math.round(e.seconds);
    board.push({ ...e, rank: tied ? last.rank : board.length + 1 });
    boards.set(e.trail, board);
  }
  return boards;
}

export const refKey = (r: TimeRef) => `${r.session}:${r.trail}:${r.at}`;

export function parseRef(key: string | undefined): TimeRef | null {
  const [session, trail, at] = key?.split(':') ?? [];
  return session && trail && Number(at) ? { session, trail, at: Number(at) } : null;
}
