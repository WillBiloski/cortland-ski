import { useCallback, useMemo } from 'react';
import { View } from 'react-native';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { getTrail, type Trail } from '@/features/mountain';
import { useAccount } from '@/features/social/account';
import { myTimes, parseRef, refKey, type TimeRef } from '@/features/times/board';
import { speeds, thirds } from '@/features/times/compare';
import { serverTime, type FullTime } from '@/features/times/remote';
import { useSessions } from '@/features/tracking/hooks';
import { timedLength } from '@/features/tracking/timing';
import { duration, mph, plural, raceTime, shortDate, timeOfDay } from '@/lib/format';
import { useRemote } from '@/lib/use-remote';
import { Button, Card, Notice, Page, Section, Txt } from '@/ui/kit';
import { SpeedChart } from '@/ui/speed-chart';
import { space, useTheme } from '@/ui/theme';

/** Two runs down the same trail, side by side. Without `a`, it's your best against `b`. */
export default function Compare() {
  const params = useLocalSearchParams<{ a?: string; b?: string }>();
  const saved = useSessions();
  const { profile, status } = useAccount();
  const me = profile?.id ?? null;
  const signedIn = status === 'ready';

  const { a, b, unknown } = useMemo(() => {
    const mine = myTimes(saved, me, null);
    const refB = parseRef(params.b);
    const refA = parseRef(params.a) ?? mine
      .filter(e => e.trail === refB?.trail && refKey(e) !== params.b)
      .sort((x, y) => x.seconds - y.seconds)[0] ?? null;
    const find = (ref: TimeRef | null): FullTime | null => {
      const e = ref && mine.find(m => refKey(m) === refKey(ref));
      return e ? { session: e.session, trail: e.trail, at: e.at, name: 'You', you: true, timing: e.timing } : null;
    };
    const known = { a: find(refA), b: find(refB) };
    return { ...known, unknown: { a: known.a ? null : refA, b: known.b ? null : refB } };
  }, [saved, me, params.a, params.b]);

  const { data, error, loading, reload } = useRemote(useCallback(async () => {
    const get = (ref: TimeRef | null) => (ref && signedIn ? serverTime(ref) : null);
    const [first, second] = await Promise.all([get(unknown.a), get(unknown.b)]);
    return { a: first, b: second };
  }, [unknown, signedIn]));

  const left = a ?? data?.a ?? null;
  const right = b ?? data?.b ?? null;
  const trail = getTrail(parseRef(params.b)?.trail ?? '');
  if (!trail || !right) {
    return (
      <Page>
        {error ? <Notice text={error} action="Try again" onAction={reload} /> : null}
        <Card><Txt dim>{loading ? 'Loading…' : error ? 'NA' : 'That run was deleted, or isn’t shared any more.'}</Txt></Card>
      </Page>
    );
  }
  return (
    <Page>
      <Stack.Screen options={{ title: trail.name }} />
      {error ? <Notice text={error} action="Try again" onAction={reload} /> : null}
      <Result trail={trail} runs={left && refKey(left) !== refKey(right) ? [left, right] : [right]} />
      <Button kind="quiet" text="All times on this trail" onPress={() => router.push({ pathname: '/times/[trail]', params: { trail: trail.id } })} />
    </Page>
  );
}

function Result({ trail, runs }: { trail: Trail; runs: [FullTime, FullTime] | [FullTime] }) {
  const t = useTheme();
  const length = timedLength(trail);
  const both = runs.length === 2;
  // Two of your own runs are told apart by when they were.
  const sameDay = both && shortDate(runs[0].at) === shortDate(runs[1].at);
  const nameOf = (r: FullTime) => (!both || !(runs[0].you && runs[1].you) ? (r.you ? 'You' : r.name) : sameDay ? timeOfDay(r.at) : shortDate(r.at));
  const colors = [t.accent, t.rival];
  const names = runs.map(nameOf);

  const rows: { label: string; cells: string[]; win?: number }[] = [
    { label: 'Time', cells: runs.map(r => raceTime(r.timing.seconds)), win: better(runs, r => -Math.round(r.timing.seconds)) },
    { label: 'Top speed', cells: runs.map(r => `${mph(r.timing.topMps)} mph`), win: better(runs, r => r.timing.topMps) },
    { label: 'Average speed', cells: runs.map(r => `${mph(length / r.timing.seconds)} mph`), win: better(runs, r => length / r.timing.seconds) },
    { label: 'Distance skied', cells: runs.map(r => `${miles2(r.timing.distM)} mi`) },
    { label: 'Standing still', cells: runs.map(r => duration(r.timing.stoppedS)) },
    { label: 'When', cells: runs.map(r => shortDate(r.at)) },
  ];
  const split = runs.map(r => thirds(r.timing));

  return (
    <>
      <View style={{ gap: space.xs }}>
        <Txt size="title">{both ? verdict(runs, names) : `${names[0]}, ${raceTime(runs[0].timing.seconds)}`}</Txt>
        {!both ? <Txt dim>There’s no other run of yours on this trail to compare it with yet.</Txt> : null}
      </View>

      <Card>
        <Table head={names} colors={colors} rows={rows} />
      </Card>

      <Section title="Speed down the trail" note={both ? 'Miles per hour. Touch to compare one spot' : 'Miles per hour'}>
        <Card>
          <SpeedChart
            label={runs.map((r, i) => `${names[i]}: top ${mph(r.timing.topMps)}, average ${mph(length / r.timing.seconds)} miles per hour`).join('. ')}
            series={runs.map((r, i) => ({
              name: names[i]!, color: colors[i]!, points: speeds(r.timing, length).map(p => ({ at: p.at, mph: p.mps * 2.236936 })),
            }))}
          />
        </Card>
      </Section>

      <Section title="Where the time went">
        <Card>
          <Table
            head={names}
            colors={colors}
            rows={['Top third', 'Middle third', 'Bottom third'].map((label, i) => ({
              label, cells: split.map(s => `${s[i]!.toFixed(1)} s`),
              win: both && Math.abs(split[0]![i]! - split[1]![i]!) >= 1 ? (split[0]![i]! < split[1]![i]! ? 0 : 1) : undefined,
            }))}
          />
          <Txt size="small" dim>GPS is good to about a second, so tiny gaps don’t mean much.</Txt>
        </Card>
      </Section>
    </>
  );
}

const miles2 = (m: number) => (m / 1609.344).toFixed(2);

function better(runs: FullTime[], score: (r: FullTime) => number): number | undefined {
  if (runs.length < 2) return undefined;
  const [a, b] = runs.map(score) as [number, number];
  return a === b ? undefined : a > b ? 0 : 1;
}

function verdict(runs: [FullTime, FullTime], names: string[]): string {
  const gap = Math.round(runs[1].timing.seconds) - Math.round(runs[0].timing.seconds);
  if (!gap) return 'Too close to call';
  const winner = gap > 0 ? 0 : 1;
  const by = plural(Math.abs(gap), 'second');
  if (runs[0].you && runs[1].you) return `Your ${names[winner]} run was ${by} faster`;
  return runs[winner]!.you ? `You were ${by} faster` : `${names[winner]} was ${by} faster`;
}

/** The numbers side by side, with the better one in bold. */
function Table({ head, colors, rows }: { head: string[]; colors: string[]; rows: { label: string; cells: string[]; win?: number }[] }) {
  return (
    <>
      <View style={{ flexDirection: 'row', gap: space.s }}>
        <View style={{ flex: 1.2 }} />
        {head.map((name, i) => (
          <View key={i} style={{ flex: 1, flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center', gap: 6 }}>
            <View style={{ width: 12, height: 3, borderRadius: 2, backgroundColor: colors[i] }} />
            <Txt size="small" bold numberOfLines={1} style={{ flexShrink: 1 }}>{name}</Txt>
          </View>
        ))}
      </View>
      {rows.map(({ label, cells, win }) => (
        <View key={label} style={{ flexDirection: 'row', gap: space.s }} accessible accessibilityLabel={`${label}. ${cells.map((c, i) => `${head[i]} ${c}`).join(', ')}`}>
          <Txt dim style={{ flex: 1.2 }}>{label}</Txt>
          {cells.map((c, i) => <Txt key={i} tabular bold={win === i} style={{ flex: 1, textAlign: 'right' }}>{c}</Txt>)}
        </View>
      ))}
    </>
  );
}
