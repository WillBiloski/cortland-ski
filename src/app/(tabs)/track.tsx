import { useState } from 'react';
import { Alert, Linking, Pressable, Switch, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { useKeepAwake } from 'expo-keep-awake';
import { router } from 'expo-router';
import { getTrail, LEVELS, LISTED_TRAILS } from '@/features/mountain';
import { call, useContact } from '@/features/resort/contact';
import { useAccount } from '@/features/social/account';
import { live as sharing, useSharingLive } from '@/features/social/live';
import { useRestoring } from '@/features/social/sync';
import type { Reason } from '@/features/tracking/autofinish';
import { useSeason } from '@/features/tracking/hooks';
import { recorder, useRecorder, type Problem } from '@/features/tracking/recorder';
import { badges } from '@/features/tracking/stats';
import { clock, feet, miles, mph, plural, shortDate, timeOfDay, whole } from '@/lib/format';
import { canNotify } from '@/lib/notify';
import { useNow } from '@/lib/use-now';
import { Empty } from '@/ui/empty';
import { Icon } from '@/ui/icon';
import { Bar, Board, Button, Card, LevelIcon, List, Notice, Page, Row, Section, Stat, Stats, Txt } from '@/ui/kit';
import { RunCard, viewOf } from '@/ui/runs';
import { SettingsButton } from '@/ui/settings-button';
import { levelColor, space, useTheme } from '@/ui/theme';

const PROBLEMS: Record<Problem, string> = {
  denied: 'Location is off for this app, so runs can’t be recorded.',
  imprecise: 'Precise location is off. Turn it on so runs can be matched to trails.',
  'services-off': 'Location is turned off on this phone.',
  failed: 'Tracking couldn’t start. Try again.',
};

const STILL_NEWS = 12 * 3_600_000;
/** Days listed before asking for the rest. */
const FEW = 5;
const HALF = { flex: 1, paddingHorizontal: space.s } as const;
const WHY: Record<Reason, string> = {
  left: 'You left the mountain, so recording stopped.',
  quiet: 'You hadn’t skied for three hours, so recording stopped.',
};

function ProblemNotice({ problem }: { problem: Problem }) {
  return problem === 'failed'
    ? <Notice text={PROBLEMS.failed} />
    : <Notice text={PROBLEMS[problem]} action="Settings" onAction={() => Linking.openSettings()} />;
}

export default function Track() {
  const { recording } = useRecorder();
  return recording ? <Recording /> : <Ready />;
}

function Ready() {
  const t = useTheme();
  const { problem } = useRecorder();
  const { saved, totals, all, season, allTime } = useSeason();
  const restoring = useRestoring();
  const now = useNow();
  const [starting, setStarting] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const [newest] = saved;
  const stopped = newest?.endedBy && now - newest.session.end < STILL_NEWS ? { ...newest, endedBy: newest.endedBy } : null;
  const list = badges(all);
  const earned = list.filter(b => b.progress >= 1);
  const next = list.filter(b => b.progress < 1).sort((a, b) => b.progress - a.progress).slice(0, 2);

  async function start() {
    setStarting(true);
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    await recorder.start();
    setStarting(false);
    // So it can say when it has stopped by itself. The phone only ever asks once.
    if (recorder.get().startedAt) canNotify(true).catch(() => {});
  }

  const days = showAll ? saved : saved.slice(0, FEW);
  return (
    <Page title="Track" aside={<SettingsButton />}>
      {stopped ? (
        <Card>
          <View style={{ flexDirection: 'row', gap: space.m }}>
            <Icon name="check" size={18} color={t.open} />
            <View style={{ flex: 1 }}>
              <Txt bold>Your ski day was saved</Txt>
              <Txt size="small" dim>{WHY[stopped.endedBy]} Last reading at the mountain: {timeOfDay(stopped.session.end)}.</Txt>
            </View>
          </View>
          <View style={{ flexDirection: 'row', gap: space.s }}>
            <Button style={HALF} kind="quiet" text="See the day" onPress={() => router.push({ pathname: '/session/[id]', params: { id: stopped.id } })} />
            <Button style={HALF} kind="quiet" text="Keep recording" onPress={() => recorder.reopen(stopped.id)} />
          </View>
        </Card>
      ) : null}
      {restoring ? (
        <Card>
          <Txt bold>Bringing back your ski days</Txt>
          <Bar value={restoring.done / restoring.total} />
          <Txt size="small" dim>{restoring.done} of {restoring.total}</Txt>
        </Card>
      ) : null}

      <Board>
        {totals.days ? (
          <>
            <View>
              <Txt size="small" dim>{season} season</Txt>
              <Txt size="huge" tabular>{feet(totals.dropM)}<Txt bold dim style={{ letterSpacing: 0 }}> vertical ft</Txt></Txt>
            </View>
            <Stats>
              <Stat value={whole(totals.days)} label={totals.days === 1 ? 'Day' : 'Days'} />
              <Stat value={whole(totals.runs)} label={totals.runs === 1 ? 'Run' : 'Runs'} />
              <Stat value={mph(totals.topMps)} unit="mph" label="Top speed" />
            </Stats>
          </>
        ) : (
          <View style={{ gap: space.xs }}>
            <Txt size="title">Record your first ski day</Txt>
            <Txt dim>Start before your first lift. Runs, trails and lifts are picked out for you, even with the phone locked in your pocket. It stops by itself when you leave.</Txt>
          </View>
        )}
        {problem ? <ProblemNotice problem={problem} /> : null}
        <Button text="Start recording" icon="play" onPress={start} busy={starting} />
      </Board>

      <Section title="Ski days">
        {saved.length ? (
          <>
            <List>{days.map(({ id, session: s }) => (
              <Row
                key={id}
                title={shortDate(s.start)}
                note={s.runs.length ? `${plural(s.runs.length, 'run')}, top ${mph(s.topMps)} mph` : 'No runs found'}
                right={s.runs.length ? <Txt bold tabular>{feet(s.dropM)} <Txt size="small" dim>ft</Txt></Txt> : undefined}
                onPress={() => router.push({ pathname: '/session/[id]', params: { id } })}
              />
            ))}</List>
            {saved.length > FEW ? <Button kind="quiet" text={showAll ? 'Show fewer' : `Show all ${saved.length} days`} onPress={() => setShowAll(x => !x)} /> : null}
          </>
        ) : <Empty icon="ski" title="No ski days yet" text="Each day you record is saved here with its map, runs and trail times." />}
      </Section>

      <Section title="Trail collection" note={`${allTime.collected.length} of ${LISTED_TRAILS.length} trails skied`}>
        <Card pad={false}>
          <Pressable onPress={() => router.push('/trails')} accessibilityRole="button" accessibilityLabel="See every trail you’ve skied" style={({ pressed }) => ({ padding: space.l, gap: space.m, backgroundColor: pressed ? t.sunk : undefined })}>
            {LEVELS.map(level => {
              const list = LISTED_TRAILS.filter(x => x.level === level);
              const got = list.filter(x => allTime.collected.includes(x.id)).length;
              return (
                <View key={level} style={{ flexDirection: 'row', alignItems: 'center', gap: space.m }}>
                  <View style={{ width: 26, alignItems: 'center' }}><LevelIcon level={level} size={15} /></View>
                  <View style={{ flex: 1 }}><Bar value={got / list.length} color={levelColor(level, t.dark)} /></View>
                  <Txt size="small" dim tabular style={{ minWidth: 48, textAlign: 'right' }}>{got} of {list.length}</Txt>
                </View>
              );
            })}
          </Pressable>
        </Card>
      </Section>

      <Section title="Badges" note={`${earned.length} of ${list.length} earned`}>
        <Card>
          {earned.length ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.s }}>
              {earned.map(b => (
                <View key={b.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: t.openBg, borderRadius: 10, paddingHorizontal: space.m, paddingVertical: space.s }}>
                  <Icon name="trophy" size={13} color={t.open} />
                  <Txt size="small" bold color={t.open}>{b.name}</Txt>
                </View>
              ))}
            </View>
          ) : null}
          {next.map(b => (
            <View key={b.id} style={{ gap: 6 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: space.m }}>
                <Txt bold>{b.name}</Txt>
                <Txt size="small" dim tabular>{Math.floor(b.progress * 100)}%</Txt>
              </View>
              <Bar value={b.progress} />
              <Txt size="small" dim>{b.how}</Txt>
            </View>
          ))}
        </Card>
      </Section>
    </Page>
  );
}

function Recording() {
  const t = useTheme();
  const { startedAt, live, last, here, tracking, background, problem } = useRecorder();
  const now = useNow(1000);
  const [finishing, setFinishing] = useState(false);
  const { patrol } = useContact();

  const runs = live?.runs ?? [];
  const lastTrail = runs[runs.length - 1]?.parts.filter(p => p.trail).pop()?.trail;
  // A reading only arrives every few metres, so none for a while means standing still.
  const speed = last?.speed != null && now - last.t < 6000 ? last.speed : 0;

  function finish() {
    Alert.alert('Finish this ski day?', 'Recording stops and the day is saved.', [
      { text: 'Keep recording', style: 'cancel' },
      {
        text: 'Finish', onPress: async () => {
          setFinishing(true);
          const id = await recorder.finish();
          void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
          if (id) router.push({ pathname: '/session/[id]', params: { id } });
          else Alert.alert('Nothing to save', 'The phone didn’t get a GPS position at Greek Peak while recording.');
        },
      },
    ]);
  }

  return (
    <Page title="Recording" aside={<Txt size="title" tabular dim>{startedAt ? clock((now - startedAt) / 1000) : ''}</Txt>}>
      {!background ? <StayOpen /> : null}
      {problem ? <ProblemNotice problem={problem} /> : null}
      {!tracking ? <Notice text="Tracking is paused." action="Resume" onAction={() => recorder.resume()} /> : null}

      <Board>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' }}>
          <View>
            <Txt tabular style={{ fontSize: 64, lineHeight: 70, fontWeight: '700', letterSpacing: -2 }}>{mph(speed)}</Txt>
            <Txt size="small" dim>mph now</Txt>
          </View>
          <View style={{ alignItems: 'flex-end', flexShrink: 1 }}>
            <Txt bold>{lastTrail ? getTrail(lastTrail)?.name : !last ? 'Finding GPS…' : here ? 'On the mountain' : 'Not there yet'}</Txt>
            <Txt size="small" dim>{lastTrail ? 'Last trail' : !last ? 'Works best outside' : here ? 'No runs yet' : 'Starts at Greek Peak'}</Txt>
          </View>
        </View>
        <Stats>
          <Stat value={whole(runs.length)} label={runs.length === 1 ? 'Run' : 'Runs'} />
          <Stat value={feet(live?.dropM ?? 0)} unit="ft" label="Vertical" />
          <Stat value={mph(live?.topMps ?? 0)} unit="mph" label="Top speed" />
          <Stat value={miles(live?.distM ?? 0)} unit="mi" label="Skied" />
          <Stat value={whole(live?.rides.length ?? 0)} label="Lift rides" />
          <Stat value={whole(live?.collected.length ?? 0)} label="Trails" />
        </Stats>
        <Button text="Finish" icon="stop" onPress={finish} busy={finishing} />
      </Board>

      <ShareLive />

      <List>{[
        <Row key="patrol" left={<Icon name="phone" color={t.accent} />} title="Ski patrol emergency" note={patrol} onPress={() => call(patrol)} />,
      ]}</List>

      <Section title="Runs">
        {runs.length
          ? <List>{runs.map((r, i) => <RunCard key={r.start} run={viewOf(r)} n={i + 1} />).reverse()}</List>
          : <Card><Txt dim>Runs show up here once you’ve skied down from a lift.</Txt></Card>}
      </Section>
    </Page>
  );
}

/** Off at the start of every day, so nobody shares by accident. */
function ShareLive() {
  const t = useTheme();
  const { status } = useAccount();
  const on = useSharingLive();
  if (status !== 'ready') return null;
  return (
    <Card style={{ flexDirection: 'row', alignItems: 'center' }}>
      <View style={{ flex: 1 }}>
        <Txt bold>Show me on friends’ maps</Txt>
        <Txt size="small" dim>{on ? 'Friends can see where you are. It stops when you finish.' : 'Lets friends find you today. Only works at Greek Peak.'}</Txt>
      </View>
      <Switch
        accessibilityLabel="Show me on friends’ maps"
        value={on}
        trackColor={{ true: t.accent }}
        onValueChange={v => (v ? sharing.start() : sharing.stop())}
      />
    </Card>
  );
}

function StayOpen() {
  useKeepAwake();
  return <Notice text="Expo Go can only record while this screen is open. Use a full build of the app to record with the phone locked." />;
}
