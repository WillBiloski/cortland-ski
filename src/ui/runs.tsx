import { Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { getLift, getTrail } from '@/features/mountain';
import { refKey } from '@/features/times/board';
import type { SharedRun } from '@/features/social/share';
import type { Run } from '@/features/tracking/types';
import { duration, feet, miles, mph, raceTime, timeOfDay } from '@/lib/format';
import { Icon } from './icon';
import { LevelIcon, Txt } from './kit';
import { space, useTheme } from './theme';

export interface RunView {
  start: number;
  dropM: number;
  distM: number;
  topMps: number;
  movingS: number;
  lift: string | null;
  /** Trails in the order they were skied. */
  trails: {
    /** Null is ground that isn't a mapped trail. */
    id: string | null;
    /** Set when it was skied from top to bottom. */
    seconds?: number;
    /** What to open to compare it. Missing while still recording. */
    compare?: string;
  }[];
}

export const viewOf = (r: Run, session?: string): RunView => ({
  ...r,
  trails: r.parts.map(p => ({
    id: p.trail,
    ...(p.trail && p.timing ? {
      seconds: p.timing.seconds,
      ...(session ? { compare: refKey({ session, trail: p.trail, at: p.timing.start }) } : {}),
    } : {}),
  })),
});

export function sharedView(r: SharedRun, session: string): RunView {
  const times = [...r.times ?? []];
  return {
    start: r.start, dropM: r.drop_m, distM: r.dist_m, topMps: r.top_mps, movingS: r.moving_s, lift: r.lift,
    trails: r.trails.map(id => {
      const i = times.findIndex(x => x.trail === id);
      const [t] = i < 0 ? [] : times.splice(i, 1);
      return t ? { id, seconds: t.seconds, compare: refKey({ session, trail: id, at: t.at }) } : { id };
    }),
  };
}

/** One run: its number, the trails it was made of, and its numbers. */
export function RunCard({ run, n, best }: { run: RunView; n: number; best?: string }) {
  const t = useTheme();
  const lift = run.lift ? getLift(run.lift) : undefined;
  return (
    <View style={{ flexDirection: 'row', gap: space.m, padding: space.l }}>
      <Txt size="title" tabular dim style={{ minWidth: 30 }}>{n}</Txt>
      <View style={{ flex: 1, gap: space.s }}>
        <View style={{ gap: space.xs }}>
          {run.trails.length ? run.trails.map(({ id, seconds, compare }, i) => {
            const trail = id ? getTrail(id) : undefined;
            return (
              <Pressable
                key={i}
                disabled={!compare}
                onPress={() => router.push({ pathname: '/compare', params: { b: compare! } })}
                accessibilityRole={compare ? 'button' : undefined}
                accessibilityHint={compare ? 'Compares this run with your best' : undefined}
                hitSlop={{ top: 4, bottom: 4, left: 40, right: 16 }}
                style={{ flexDirection: 'row', alignItems: 'center', gap: space.s, minHeight: compare ? 32 : undefined }}
              >
                <View style={{ width: 24, alignItems: 'center' }}>
                  {trail ? <LevelIcon level={trail.level} size={14} /> : <View style={{ width: 10, height: 2, backgroundColor: t.ink2 }} />}
                </View>
                <Txt bold={!!trail} dim={!trail} style={{ flex: 1 }}>{trail?.name ?? 'Off the mapped trails'}</Txt>
                {seconds !== undefined ? <Txt bold tabular>{raceTime(seconds)}</Txt> : null}
                {compare ? <Icon name="next" size={12} color={t.ink2} /> : null}
              </Pressable>
            );
          }) : <Txt dim>Trails not recognised</Txt>}
        </View>
        <Txt size="small" dim tabular>
          {feet(run.dropM)} ft, {miles(run.distM)} mi, {duration(run.movingS)}, top {mph(run.topMps)} mph
        </Txt>
        <Txt size="small" dim>{timeOfDay(run.start)}{lift ? `, after ${lift.name}` : ''}</Txt>
        {best ? <Txt size="small" bold color={t.accent}>{best}</Txt> : null}
      </View>
    </View>
  );
}

/** Notes such as "Fastest run" for the runs that earned them. Needs a few runs to mean anything. */
export function bests(runs: RunView[]): Map<number, string> {
  const out = new Map<number, string>();
  if (runs.length < 3) return out;
  const top = (f: (r: RunView) => number) => runs.reduce((b, r, i) => (f(r) > f(runs[b]!) ? i : b), 0);
  const note = (i: number, text: string) => out.set(i, out.has(i) ? `${out.get(i)}, ${text.toLowerCase()}` : text);
  note(top(r => r.topMps), 'Fastest run');
  note(top(r => r.distM), 'Longest run');
  return out;
}
