import { useState } from 'react';
import { View } from 'react-native';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { getTrail, LEVEL_NAME } from '@/features/mountain';
import { refKey, type Entry } from '@/features/times/board';
import { useTrailTimes } from '@/features/times/hooks';
import { timedLength } from '@/features/tracking/timing';
import { seasonOf } from '@/features/tracking/stats';
import { miles, raceTime, shortDate, timeOfDay } from '@/lib/format';
import { useNow } from '@/lib/use-now';
import { Button, Card, Choices, LevelIcon, List, Notice, Page, Row, Section, Txt } from '@/ui/kit';
import { space } from '@/ui/theme';

export default function TrailTimes() {
  const { trail: id } = useLocalSearchParams<{ trail: string }>();
  const trail = getTrail(id);
  const season = seasonOf(useNow());
  const [period, setPeriod] = useState<'season' | 'all'>('season');
  const { boards, mine: all, error, stale, loading, reload, signedIn } = useTrailTimes(period === 'season' ? season : null);
  if (!trail) return <Page><Card><Txt dim>That trail isn’t on the map.</Txt></Card></Page>;

  const board = boards.get(id) ?? [];
  const mine = all.filter(e => e.trail === id).sort((a, b) => b.at - a.at);
  const best = board.find(e => !e.who);

  /** Your best against theirs. Tapping your own compares you with whoever is ahead. */
  const compare = (e: Entry) => {
    const other = e === best ? board.find(x => x !== best) ?? mine.find(m => refKey(m) !== refKey(e)) : e;
    router.push({ pathname: '/compare', params: { ...(best ? { a: refKey(best) } : {}), b: refKey(other ?? e) } });
  };

  return (
    <Page refreshing={loading && signedIn && board.length > 0} onRefresh={reload}>
      <Stack.Screen options={{ title: trail.name }} />
      <View style={{ gap: space.xs }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.s }}>
          <LevelIcon level={trail.level} size={18} />
          <Txt bold>{LEVEL_NAME[trail.level]}</Txt>
        </View>
        <Txt size="small" dim>Timed over the middle {miles(timedLength(trail))} miles, so it doesn’t matter where you join or leave.</Txt>
      </View>
      <Choices options={[{ key: 'season', label: `This season, ${season}` }, { key: 'all', label: 'All time' }]} value={period} onChange={setPeriod} />
      {error ? <Notice text={error} action="Try again" onAction={reload} /> : null}
      {stale ? <Notice text="No connection. Friends’ times are from last time." action="Try again" onAction={reload} /> : null}

      <Section title="Fastest" note={board.length ? 'Tap a run to compare it with yours' : undefined}>
        {board.length ? (
          <List>{board.map(e => (
            <Row
              key={refKey(e)}
              left={<Txt size="title" tabular dim style={{ minWidth: 26 }}>{e.rank}</Txt>}
              title={e.who?.name ?? 'You'}
              note={shortDate(e.at)}
              right={<Txt size="title" tabular>{raceTime(e.seconds)}</Txt>}
              onPress={() => compare(e)}
            />
          ))}</List>
        ) : <Card><Txt dim>Nobody has a time here yet. Ski it from top to bottom while recording to set the first.</Txt></Card>}
      </Section>

      {mine.length > 1 ? (
        <Section title="All your runs here">
          <List>{mine.map(e => (
            <Row
              key={refKey(e)}
              title={shortDate(e.at)}
              note={timeOfDay(e.at)}
              right={<Txt bold tabular>{raceTime(e.seconds)}</Txt>}
              onPress={() => compare(e)}
            />
          ))}</List>
        </Section>
      ) : null}

      <View style={{ gap: space.m }}>
        <Button kind="quiet" text="Trail details" onPress={() => router.push({ pathname: '/trail/[id]', params: { id } })} />
        <Txt size="small" dim>Times are for fun. Ski in control, and never race on a busy trail.</Txt>
      </View>
    </Page>
  );
}
