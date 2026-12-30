import { useCallback } from 'react';
import { Alert, View } from 'react-native';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { getTrail, LISTED_TRAILS } from '@/features/mountain';
import { blockUser, endLink, friendDays, leaderboard, links } from '@/features/social/api';
import { useSeason } from '@/features/tracking/hooks';
import { seasonOf } from '@/features/tracking/stats';
import { feet, miles, mph, plural, shortDate, whole } from '@/lib/format';
import { useNow } from '@/lib/use-now';
import { useRemote } from '@/lib/use-remote';
import { Button, Card, LevelIcon, List, Notice, Page, Row, Section, Txt } from '@/ui/kit';
import { useAction } from '@/ui/sign-in';
import { space, useTheme } from '@/ui/theme';

export default function Friend() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const t = useTheme();
  const season = seasonOf(useNow());
  const { totals: mine } = useSeason();
  const { busy, error: actionError, run } = useAction();
  const { data, error, loading, reload } = useRemote(useCallback(async () => {
    const [people, board, days] = await Promise.all([links(), leaderboard(season), friendDays(id)]);
    return { person: people.find(p => p.person.id === id)?.person, stats: board.find(s => s.user_id === id), days };
  }, [id, season]));

  if (!data) return <Page>{error ? <Notice text={error} action="Try again" onAction={reload} /> : <Card><Txt dim>Loading…</Txt></Card>}</Page>;
  const { person, stats, days } = data;
  if (!person || !stats) return <Page><Card><Txt dim>You’re not friends with this person any more.</Txt></Card></Page>;

  const theirs = new Set(days.filter(d => seasonOf(Date.parse(d.started_at)) === season).flatMap(d => d.trails));
  const you = new Set(mine.collected);
  const onlyThem = LISTED_TRAILS.filter(x => theirs.has(x.id) && !you.has(x.id));
  const rows: [string, string, string, number][] = [
    ['Vertical', `${feet(mine.dropM)} ft`, `${feet(stats.drop_m)} ft`, mine.dropM - stats.drop_m],
    ['Runs', whole(mine.runs), whole(stats.runs), mine.runs - stats.runs],
    ['Days', whole(mine.days), whole(stats.days), mine.days - stats.days],
    ['Trails', whole(mine.collected.length), whole(stats.trails), mine.collected.length - stats.trails],
    ['Distance', `${miles(mine.distM)} mi`, `${miles(stats.dist_m)} mi`, mine.distM - stats.dist_m],
    ['Top speed', `${mph(mine.topMps)} mph`, `${mph(stats.top_mps)} mph`, mine.topMps - stats.top_mps],
  ];

  const confirm = (title: string, text: string, button: string, work: () => Promise<void>) =>
    Alert.alert(title, text, [
      { text: 'Cancel', style: 'cancel' },
      { text: button, style: 'destructive', onPress: () => run(async () => { await work(); router.back(); }) },
    ]);

  return (
    <Page refreshing={loading} onRefresh={reload}>
      <Stack.Screen options={{ title: person.display_name }} />
      {error || actionError ? <Notice text={(error ?? actionError)!} /> : null}
      <Txt dim>@{person.username}</Txt>

      {person.shares_stats ? (
        <>
          <Section title="You and them" note={season}>
            <Card>
              <View style={{ flexDirection: 'row' }}>
                <Txt size="small" dim style={{ flex: 1.2 }}> </Txt>
                <Txt size="small" dim style={{ flex: 1, textAlign: 'right' }}>You</Txt>
                <Txt size="small" dim style={{ flex: 1, textAlign: 'right' }} numberOfLines={1}>{person.display_name}</Txt>
              </View>
              {rows.map(([label, a, b, diff]) => (
                <View key={label} style={{ flexDirection: 'row' }} accessible accessibilityLabel={`${label}. You ${a}, ${person.display_name} ${b}`}>
                  <Txt dim style={{ flex: 1.2 }}>{label}</Txt>
                  <Txt tabular bold={diff > 0} color={diff > 0 ? t.accent : undefined} style={{ flex: 1, textAlign: 'right' }}>{a}</Txt>
                  <Txt tabular bold={diff < 0} style={{ flex: 1, textAlign: 'right' }}>{b}</Txt>
                </View>
              ))}
            </Card>
          </Section>

          {onlyThem.length ? (
            <Section title="Trails they have that you don’t" note="This season">
              <Card style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: space.l, rowGap: space.s }}>
                {onlyThem.map(x => (
                  <View key={x.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <LevelIcon level={x.level} size={13} /><Txt size="small">{getTrail(x.id)?.name}</Txt>
                  </View>
                ))}
              </Card>
            </Section>
          ) : null}

          <Section title="Ski days">
            {days.length ? (
              <List>{days.map(d => (
                <Row
                  key={d.id}
                  title={shortDate(Date.parse(d.started_at))}
                  note={`${plural(d.runs, 'run')}, ${feet(d.drop_m)} ft, top ${mph(d.top_mps)} mph`}
                  onPress={() => router.push({ pathname: '/friend-day/[id]', params: { id: d.id, name: person.display_name } })}
                />
              ))}</List>
            ) : <Card><Txt dim>No days recorded yet.</Txt></Card>}
          </Section>
        </>
      ) : <Card><Txt dim>{person.display_name} keeps their stats private.</Txt></Card>}

      <View style={{ gap: space.s }}>
        <Button kind="quiet" text="Remove friend" disabled={busy} onPress={() => confirm(`Remove ${person.display_name}?`, 'You’ll stop seeing each other’s ski days. They aren’t told.', 'Remove', () => endLink(id))} />
        <Button kind="danger" text="Block" disabled={busy} onPress={() => confirm(`Block ${person.display_name}?`, 'They’re removed as a friend and can’t send you requests. They aren’t told.', 'Block', () => blockUser(id))} />
      </View>
    </Page>
  );
}
