import { useCallback } from 'react';
import { Stack, useLocalSearchParams } from 'expo-router';
import { friendRuns } from '@/features/social/api';
import { duration, feet, miles, mph, shortDate, timeOfDay, whole } from '@/lib/format';
import { useRemote } from '@/lib/use-remote';
import { Card, List, Notice, Page, Section, Stat, Stats, Txt } from '@/ui/kit';
import { bests, RunCard, sharedView } from '@/ui/runs';

export default function FriendDayPage() {
  const { id, name } = useLocalSearchParams<{ id: string; name?: string }>();
  const { data, error, reload } = useRemote(useCallback(() => friendRuns(id), [id]));
  if (!data) return <Page>{error ? <Notice text={error} action="Try again" onAction={reload} /> : <Card><Txt dim>Loading…</Txt></Card>}</Page>;
  const { day } = data;
  const runs = data.runs.map(r => sharedView(r, id));
  const notes = bests(runs);
  return (
    <Page>
      <Stack.Screen options={{ title: name ?? '' }} />
      <Section title={shortDate(Date.parse(day.started_at))} note={`${timeOfDay(Date.parse(day.started_at))} to ${timeOfDay(Date.parse(day.ended_at))}`}>
        <Card>
          <Stats>
            <Stat value={whole(day.runs)} label={day.runs === 1 ? 'Run' : 'Runs'} />
            <Stat value={feet(day.drop_m)} unit="ft" label="Vertical" />
            <Stat value={miles(day.dist_m)} unit="mi" label="Skied" />
            <Stat value={mph(day.top_mps)} unit="mph" label="Top speed" />
            <Stat value={whole(day.trails.length)} label="Trails" />
            <Stat value={duration(day.moving_s)} label="Skiing" />
          </Stats>
        </Card>
      </Section>
      <Section title="Runs" note={runs.some(r => r.trails.some(x => x.compare)) ? 'Tap a timed trail to compare it with your best' : undefined}>
        <List>{runs.map((r, i) => <RunCard key={r.start} run={r} n={i + 1} best={notes.get(i)} />)}</List>
      </Section>
    </Page>
  );
}
