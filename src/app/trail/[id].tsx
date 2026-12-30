import { useWindowDimensions, View } from 'react-native';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useConditions } from '@/features/conditions/store';
import { surfaceWords } from '@/features/conditions/surface';
import { NA } from '@/features/conditions/types';
import { getTrail, LEVEL_NAME } from '@/features/mountain';
import { fitUphill } from '@/features/mountain/uphill';
import { useSessions } from '@/features/tracking/hooks';
import { isTimed } from '@/features/tracking/timing';
import { feet, miles, mph, raceTime, shortDate, whole } from '@/lib/format';
import { Button, Card, LevelIcon, List, Page, Pill, Row, Section, Stat, Stats, Txt } from '@/ui/kit';
import { MountainMap } from '@/ui/mountain-map';
import { WatchButton } from '@/ui/watch-button';
import { space } from '@/ui/theme';

const MAP_H = 240;
const WORD = { open: 'Open', closed: 'Closed', na: NA } as const;

export default function TrailPage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { report } = useConditions();
  const sessions = useSessions();
  const { width } = useWindowDimensions();
  const trail = getTrail(id);
  if (!trail) return <Page><Card><Txt dim>That trail isn’t on the map.</Txt></Card></Page>;

  const rows = report.trails.filter(r => trail.siteNames.includes(r.name));
  const visits = sessions.flatMap(({ session }) => session.runs.flatMap(r => {
    const parts = r.parts.filter(p => p.trail === trail.id);
    return parts.length ? [{
      at: r.start, top: Math.max(...parts.map(p => p.topMps)), seconds: Math.min(...parts.map(p => p.timing?.seconds ?? Infinity)),
    }] : [];
  }));
  const best = visits.reduce<(typeof visits)[number] | null>((b, v) => (!b || v.top > b.top ? v : b), null);
  const fastest = Math.min(...visits.map(v => v.seconds));
  // Average slope over the whole trail. Short sections can be steeper.
  const pitch = Math.round((trail.dropM / trail.lengthM) * 100);

  return (
    <Page>
      <Stack.Screen options={{ title: trail.name }} />
      <View style={{ height: MAP_H, borderRadius: 16, overflow: 'hidden' }}>
        <MountainMap
          quiet
          selected={{ kind: 'trail', id: trail.id }}
          pitchEnabled={false}
          rotateEnabled={false}
          initialCamera={fitUphill(trail.lines.flat(), { width: width - space.l * 2, height: MAP_H }, 0.18, 250)}
        />
      </View>

      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.s }}>
        <LevelIcon level={trail.level} size={20} />
        <Txt bold>{LEVEL_NAME[trail.level]}{trail.glade ? ', glade' : ''}</Txt>
      </View>

      <Card>
        <Stats>
          <Stat value={miles(trail.lengthM)} unit="mi" label="Length" />
          <Stat value={feet(trail.dropM)} unit="ft" label="Drop" />
          <Stat value={`${pitch}%`} label="Average grade" />
        </Stats>
      </Card>

      <Section title="Today">
        {rows.length ? (
          <List>{rows.map(r => (
            <Row
              key={r.name}
              title={rows.length > 1 ? r.name : 'Status'}
              note={[
                r.surface !== NA ? surfaceWords(r.surface) : null,
                r.park ? 'Terrain park' : null,
                r.snowmaking ? 'Making snow' : null,
                r.night === 'open' ? 'Open at night' : null,
              ].filter(Boolean).join('. ') || undefined}
              right={<Pill text={WORD[r.day]} tone={r.day === 'open' ? 'open' : 'plain'} />}
            />
          ))}</List>
        ) : <Card><Txt dim>The resort doesn’t report on this trail.</Txt></Card>}
        {rows.length ? <WatchButton kind="trails" id={trail.id} /> : null}
      </Section>

      <Section title="Your runs here">
        <Card>
          <Stats>
            <Stat value={whole(visits.length)} label="Times skied" />
            <Stat value={best ? mph(best.top) : NA} unit={best ? 'mph' : undefined} label="Top speed" />
            {isTimed(trail) ? <Stat value={Number.isFinite(fastest) ? raceTime(fastest) : NA} label="Best time" /> : null}
            <Stat value={visits.length ? shortDate(Math.max(...visits.map(v => v.at))) : NA} label="Last skied" />
          </Stats>
        </Card>
        {isTimed(trail) ? <Button kind="quiet" icon="trophy" text="Leaderboard" onPress={() => router.push({ pathname: '/times/[trail]', params: { trail: trail.id } })} /> : null}
      </Section>
    </Page>
  );
}
