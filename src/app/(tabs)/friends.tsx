import { useCallback, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { router, useIsFocused } from 'expo-router';
import { useAccount } from '@/features/social/account';
import { acceptFriend, endLink, friendDays, links, type FriendDay } from '@/features/social/api';
import { useFriendsLive } from '@/features/social/live';
import { feet, mph, plural, shortDate } from '@/lib/format';
import { useNow } from '@/lib/use-now';
import { useRemote } from '@/lib/use-remote';
import { Avatar } from '@/ui/avatar';
import { SeasonTotals, TrailTimes, type BoardView } from '@/ui/boards';
import { Empty } from '@/ui/empty';
import { Button, Card, IconButton, List, Notice, Page, Pill, Row, Section, Txt } from '@/ui/kit';
import { whereabouts } from '@/ui/live-friend';
import { Segments } from '@/ui/segments';
import { SettingsButton } from '@/ui/settings-button';
import { useAction } from '@/ui/sign-in';
import { space } from '@/ui/theme';

const VIEWS = [{ key: 'friends', label: 'Friends' }, { key: 'times', label: 'Trail times' }, { key: 'season', label: 'Season' }] as const;
type Tab = (typeof VIEWS)[number]['key'];

/** Friends and how you compare with them. */
export default function Friends() {
  const [view, setView] = useState<Tab>('friends');
  const { status } = useAccount();
  const ready = status === 'ready';

  const frame = ({ body, refreshing, reload }: BoardView) => (
    <Page
      title="Friends"
      refreshing={refreshing}
      onRefresh={reload}
      aside={
        <View style={{ flexDirection: 'row', gap: space.s }}>
          {ready ? <IconButton name="add" label="Add a friend" onPress={() => router.push('/add-friend')} /> : null}
          <SettingsButton />
        </View>
      }
    >
      <Segments options={VIEWS} value={view} onChange={setView} />
      {body}
      {view === 'times' && !ready ? <Join /> : null}
    </Page>
  );

  if (view === 'times') return <TrailTimes>{frame}</TrailTimes>;
  if (!ready) return frame({ body: <Join />, refreshing: false, reload: () => {} });
  return view === 'season' ? <SeasonTotals>{frame}</SeasonTotals> : <People>{frame}</People>;
}

function Join() {
  const { status } = useAccount();
  if (status === 'loading') return <Card><Txt dim>Loading…</Txt></Card>;
  const ask = {
    off: { title: 'Friends isn’t switched on yet', text: 'It needs a server to pass stats between phones. Follow “Turn on Friends” in the project’s README. Everything else works without it.', action: undefined },
    error: { title: 'Can’t reach your account', text: 'Check your connection, then open your account to try again.', action: 'Open account' },
    'needs-username': { title: 'One more step', text: 'Choose the username friends will add you with.', action: 'Choose a username' },
    'signed-out': { title: 'Ski with your friends', text: 'Create an account to race friends down each trail, compare seasons and find each other on the map.', action: 'Create an account' },
    ready: null,
  }[status];
  return ask ? <Empty icon="friends" title={ask.title} text={ask.text} action={ask.action ?? (__DEV__ ? 'See test profiles' : undefined)} onAction={() => router.push('/account')} /> : null;
}

const dayWords = (d: FriendDay) => `${plural(d.runs, 'run')}, ${feet(d.drop_m)} ft, top ${mph(d.top_mps)} mph`;

function People({ children }: { children: (view: BoardView) => ReactNode }) {
  const now = useNow();
  const out = useFriendsLive(useIsFocused());
  const { data, error, loading, reload } = useRemote(useCallback(async () => {
    const [people, days] = await Promise.all([links(), friendDays()]);
    return { people, days };
  }, []));
  const { busy, error: actionError, run } = useAction();

  const incoming = data?.people.filter(p => p.state === 'incoming') ?? [];
  const outgoing = data?.people.filter(p => p.state === 'outgoing') ?? [];
  const friends = data?.people.filter(p => p.state === 'friend') ?? [];
  const nameOf = (id: string) => friends.find(f => f.person.id === id)?.person.display_name ?? 'A friend';

  const body = (
    <>
      {error ? <Notice text={error} action="Try again" onAction={reload} /> : null}
      {actionError ? <Notice text={actionError} /> : null}

      {incoming.length ? (
        <Section title="Friend requests">
          {incoming.map(({ person }) => (
            <Card key={person.id}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.m }}>
                <Avatar name={person.display_name} id={person.id} />
                <View style={{ flex: 1 }}><Txt bold>{person.display_name}</Txt><Txt size="small" dim>@{person.username}</Txt></View>
              </View>
              <View style={{ flexDirection: 'row', gap: space.s }}>
                <Button style={{ flex: 1 }} text="Accept" busy={busy} onPress={() => run(async () => { await acceptFriend(person.id); await reload(); })} />
                <Button style={{ flex: 1 }} kind="quiet" text="Decline" disabled={busy} onPress={() => run(async () => { await endLink(person.id); await reload(); })} />
              </View>
            </Card>
          ))}
        </Section>
      ) : null}

      {out.length ? (
        <Section title="On the mountain now" note="Tap someone to find them on the map">
          <List>{out.map(f => (
            <Row
              key={f.id}
              left={<Avatar name={f.name} id={f.id} />}
              title={f.name}
              note={whereabouts(f, now)}
              right={now - f.at < 3 * 60_000 ? <Pill text="Live" tone="open" /> : undefined}
              onPress={() => router.navigate({ pathname: '/map', params: { friend: f.id, asked: String(Date.now()) } })}
            />
          ))}</List>
        </Section>
      ) : null}

      {friends.length ? (
        <Section title="Your friends">
          <List>{friends.map(({ person }) => {
            const last = data?.days.find(d => d.user_id === person.id);
            return (
              <Row
                key={person.id}
                left={<Avatar name={person.display_name} id={person.id} />}
                title={person.display_name}
                note={last ? `Last skied ${shortDate(Date.parse(last.started_at))}` : `@${person.username}`}
                onPress={() => router.push({ pathname: '/friend/[id]', params: { id: person.id } })}
              />
            );
          })}</List>
        </Section>
      ) : data ? (
        <Empty icon="friends" title="No friends here yet" text="Add someone by their username, or send them yours." action="Add a friend" onAction={() => router.push('/add-friend')} />
      ) : !error ? <Card><Txt dim>Loading…</Txt></Card> : null}

      {data?.days.length ? (
        <Section title="Their latest days">
          <List>{data.days.slice(0, 6).map(d => (
            <Row
              key={d.id}
              title={`${nameOf(d.user_id)}, ${shortDate(Date.parse(d.started_at))}`}
              note={dayWords(d)}
              onPress={() => router.push({ pathname: '/friend-day/[id]', params: { id: d.id, name: nameOf(d.user_id) } })}
            />
          ))}</List>
        </Section>
      ) : null}

      {outgoing.length ? (
        <List>{[
          <Row key="out" title={outgoing.length === 1 ? `Waiting for ${outgoing[0]!.person.display_name}` : `Waiting for ${outgoing.length} people`} note="They haven’t answered your request yet" onPress={() => router.push('/add-friend')} />,
        ]}</List>
      ) : null}
    </>
  );
  return children({ body, refreshing: loading && !!data, reload });
}
