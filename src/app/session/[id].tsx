import { useMemo } from 'react';
import { Alert, useWindowDimensions, View } from 'react-native';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { Polyline as MapLine } from 'react-native-maps';
import Svg, { Line, Path } from 'react-native-svg';
import { getLift, getTrail, groundHeight, LEVEL_NAME, LEVELS, type LatLon } from '@/features/mountain';
import { fitUphill } from '@/features/mountain/uphill';
import { deleteSession, readFixes } from '@/features/tracking/db';
import { useSessions } from '@/features/tracking/hooks';
import type { Fix, Session } from '@/features/tracking/types';
import { duration, feet, miles, mph, plural, shortDate, timeOfDay, whole } from '@/lib/format';
import { Board, Button, Card, LevelIcon, List, Page, Row, Section, Stat, Stats, Txt } from '@/ui/kit';
import { MountainMap, toMap } from '@/ui/mountain-map';
import { bests, RunCard, viewOf } from '@/ui/runs';
import { space, useTheme } from '@/ui/theme';

export default function SessionPage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const saved = useSessions().find(s => s.id === id);
  if (!saved) return <Page><Card><Txt dim>This day isn’t on this phone any more.</Txt></Card></Page>;
  return <Day id={saved.id} s={saved.session} />;
}

function Day({ id, s }: { id: string; s: Session }) {
  const fixes = useMemo(() => readFixes(id), [id]);
  const views = s.runs.map(r => viewOf(r, id));
  const notes = bests(views);
  const byLevel = LEVELS.map(level => ({
    level, n: s.runs.flatMap(r => r.parts).filter(p => p.trail && getTrail(p.trail)?.level === level).length,
  }));
  const lifts = new Map<string, number>();
  for (const r of s.rides) if (r.lift) lifts.set(r.lift, (lifts.get(r.lift) ?? 0) + 1);

  const remove = () => Alert.alert('Delete this day?', 'Its runs and map are removed from this phone, your backup and your friends’ view.', [
    { text: 'Keep', style: 'cancel' },
    { text: 'Delete', style: 'destructive', onPress: () => { router.back(); deleteSession(id); } },
  ]);

  return (
    <Page>
      <Stack.Screen options={{ title: shortDate(s.start) }} />
      {fixes.length > 1 ? <Track fixes={fixes} s={s} /> : null}

      <Board>
        <View>
          <Txt size="small" dim>{timeOfDay(s.start)} to {timeOfDay(s.end)}</Txt>
          <Txt size="huge" tabular>{feet(s.dropM)}<Txt bold dim style={{ letterSpacing: 0 }}> vertical ft</Txt></Txt>
        </View>
        <Stats>
          <Stat value={whole(s.runs.length)} label={s.runs.length === 1 ? 'Run' : 'Runs'} />
          <Stat value={mph(s.topMps)} unit="mph" label="Top speed" />
          <Stat value={whole(s.collected.length)} label={s.collected.length === 1 ? 'Trail' : 'Trails'} />
        </Stats>
        {s.runs.length ? <Button text="Share a picture" icon="share" onPress={() => router.push({ pathname: '/share/[id]', params: { id } })} /> : null}
      </Board>

      <Card>
        <Stats>
          <Stat value={miles(s.distM)} unit="mi" label="Skied" />
          <Stat value={mph(s.avgMps)} unit="mph" label="Average moving" />
          <Stat value={feet(s.hikedM > 10 ? s.hikedM : 0)} unit="ft" label="Climbed on foot" />
          <Stat value={duration(s.movingS)} label="Skiing" />
          <Stat value={duration(s.liftS)} label="On lifts" />
          <Stat value={duration(Math.max(0, (s.end - s.start) / 1000 - s.movingS - s.liftS))} label="Everything else" />
        </Stats>
      </Card>

      {fixes.length > 1 ? <Profile fixes={fixes} s={s} /> : null}

      <Section title="Runs" note={views.some(r => r.trails.some(x => x.compare)) ? 'Tap a timed trail to compare it' : undefined}>
        {views.length
          ? <List>{views.map((r, i) => <RunCard key={r.start} run={r} n={i + 1} best={notes.get(i)} />)}</List>
          : <Card><Txt dim>No runs found. A run needs to drop at least 40 feet on a Greek Peak trail.</Txt></Card>}
      </Section>

      {views.length ? (
        <Section title="Terrain" note="Times you skied a trail of each rating">
          <Card>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              {byLevel.map(({ level, n }) => (
                <View key={level} style={{ alignItems: 'center', gap: space.xs }} accessible accessibilityLabel={`${LEVEL_NAME[level]}: ${n}`}>
                  <LevelIcon level={level} size={20} filled={n > 0} />
                  <Txt size="title" tabular>{n}</Txt>
                </View>
              ))}
            </View>
          </Card>
        </Section>
      ) : null}

      {lifts.size ? (
        <Section title="Lifts">
          <List>{[...lifts].sort((a, b) => b[1] - a[1]).map(([lift, n]) => (
            <Row key={lift} title={getLift(lift)?.name ?? lift} right={<Txt tabular dim>{plural(n, 'ride')}</Txt>} />
          ))}</List>
        </Section>
      ) : null}

      <Button text="Delete day" icon="trash" kind="danger" onPress={remove} />
    </Page>
  );
}

const MAP_H = 280;

const inside = (f: Fix, spans: { start: number; end: number }[]) => spans.some(x => f.t >= x.start && f.t <= x.end);

/** The day drawn over the mountain, runs only. Lift lines are already on the map. */
function Track({ fixes, s }: { fixes: Fix[]; s: Session }) {
  const { width } = useWindowDimensions();
  const lines = useMemo(() => s.runs.map(r => fixes.filter(f => f.t >= r.start && f.t <= r.end).map((f): LatLon => [f.lat, f.lon])), [fixes, s]);
  const all = lines.flat();
  return (
    <View style={{ height: MAP_H, borderRadius: 16, overflow: 'hidden' }}>
      <MountainMap quiet {...(all.length ? { initialCamera: fitUphill(all, { width: width - space.l * 2, height: MAP_H }, 0.13, 400) } : {})} pitchEnabled={false} rotateEnabled={false}>
        {lines.map(toMap).flatMap((line, i) => (line.length > 1 ? [
          <MapLine key={`${i}-edge`} coordinates={line} strokeColor="#1B2A3BCC" strokeWidth={5} zIndex={10} />,
          <MapLine key={i} coordinates={line} strokeColor="#FFC93C" strokeWidth={3} zIndex={11} />,
        ] : []))}
      </MountainMap>
    </View>
  );
}

/** Height through the day. Runs are drawn heavier than lifts. */
function Profile({ fixes, s }: { fixes: Fix[]; s: Session }) {
  const t = useTheme();
  const W = 320;
  const H = 96;
  const drawn = useMemo(() => {
    const pts = fixes.flatMap(f => {
      const h = groundHeight(f.lat, f.lon);
      return h === null ? [] : [{ f, h }];
    });
    if (pts.length < 2) return null;
    const hs = pts.map(p => p.h);
    const lo = hs.reduce((a, b) => Math.min(a, b));
    const hi = hs.reduce((a, b) => Math.max(a, b));
    const t0 = pts[0]!.f.t;
    const span = Math.max(1, pts[pts.length - 1]!.f.t - t0);
    const xy = (p: (typeof pts)[number]) => `${(((p.f.t - t0) / span) * W).toFixed(1)} ${(H - 4 - ((p.h - lo) / Math.max(1, hi - lo)) * (H - 8)).toFixed(1)}`;
    const every = Math.max(1, Math.floor(pts.length / 600));
    const thin = pts.filter((_, i) => i % every === 0);
    const whole = `M${thin.map(xy).join('L')}`;
    let down = '';
    let on = false;
    for (const p of thin) {
      const now = inside(p.f, s.runs);
      if (now) down += `${on ? 'L' : 'M'}${xy(p)}`;
      on = now;
    }
    return { whole, down, lo, hi };
  }, [fixes, s]);
  if (!drawn) return null;
  return (
    <Section title="Height" note={`${feet(drawn.lo)} to ${feet(drawn.hi)} ft`}>
      <Card>
        <View accessible accessibilityLabel={`Height over the day, from ${feet(drawn.lo)} to ${feet(drawn.hi)} feet`}>
          <Svg width="100%" height={H} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none">
            <Line x1={0} x2={W} y1={H - 1} y2={H - 1} stroke={t.line} strokeWidth={1} />
            <Path d={drawn.whole} fill="none" stroke={t.ink2} strokeWidth={1} opacity={0.6} vectorEffect="non-scaling-stroke" />
            {drawn.down ? <Path d={drawn.down} fill="none" stroke={t.accent} strokeWidth={2.5} vectorEffect="non-scaling-stroke" strokeLinejoin="round" /> : null}
          </Svg>
        </View>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <Txt size="small" dim>{timeOfDay(s.start)}</Txt>
          <Txt size="small" color={t.accent} bold>Runs</Txt>
          <Txt size="small" dim>{timeOfDay(s.end)}</Txt>
        </View>
      </Card>
    </Section>
  );
}
