import { seasonOf } from '@/features/tracking/stats';
import type { Run, Session, Timing } from '@/features/tracking/types';

/** A time on a trail as friends see it. Splits say how far down the trail you were, not where you stood. */
export interface SharedTime {
  trail: string;
  at: number;
  seconds: number;
  top_mps: number;
  dist_m: number;
  stopped_s: number;
  splits: number[];
}

/** A run as friends see it: no positions, only what it added up to. */
export interface SharedRun {
  start: number;
  drop_m: number;
  dist_m: number;
  top_mps: number;
  moving_s: number;
  lift: string | null;
  trails: string[];
  /** Missing on days shared by older versions. */
  times?: SharedTime[];
}

const tenth = (n: number) => Number(n.toFixed(1));

const shareTime = (trail: string, t: Timing): SharedTime => ({
  trail,
  at: t.start,
  seconds: tenth(t.seconds),
  top_mps: tenth(t.topMps),
  dist_m: Math.round(t.distM),
  stopped_s: Math.round(t.stoppedS),
  splits: t.splits.map(tenth),
});

const shareRun = (r: Run): SharedRun => ({
  start: r.start,
  drop_m: Math.round(r.dropM),
  dist_m: Math.round(r.distM),
  top_mps: tenth(r.topMps),
  moving_s: Math.round(r.movingS),
  lift: r.lift,
  trails: r.parts.flatMap(p => (p.trail ? [p.trail] : [])),
  times: r.parts.flatMap(p => (p.trail && p.timing ? [shareTime(p.trail, p.timing)] : [])),
});

/** What gets uploaded for a day. Kept separate so a test can check there are no positions in it. */
export function sharedDay(id: string, s: Session) {
  return {
    id,
    started_at: new Date(s.start).toISOString(),
    ended_at: new Date(s.end).toISOString(),
    season: seasonOf(s.start),
    runs: s.runs.length,
    drop_m: Math.round(s.dropM),
    dist_m: Math.round(s.distM),
    top_mps: tenth(s.topMps),
    moving_s: Math.round(s.movingS),
    trails: s.collected,
    detail: s.runs.map(shareRun),
  };
}
