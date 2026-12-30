import { useState } from 'react';
import { Alert, Switch, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { account, useAccount } from '@/features/social/account';
import { blocked, unblock, updateProfile } from '@/features/social/api';
import { useSessions } from '@/features/tracking/hooks';
import { plural } from '@/lib/format';
import { useRemote } from '@/lib/use-remote';
import { Avatar } from '@/ui/avatar';
import { Field } from '@/ui/field';
import { Icon, type IconName } from '@/ui/icon';
import { Button, Card, List, Notice, Page, Row, Section, Txt } from '@/ui/kit';
import { ChooseUsername, SignIn, useAction } from '@/ui/sign-in';
import { space, useTheme } from '@/ui/theme';

/** Signing up, picking a username, then everything about the account. */
export default function Account() {
  const { mode } = useLocalSearchParams<{ mode?: 'in' }>();
  const { status, error } = useAccount();
  const [joined, setJoined] = useState(false);
  switch (status) {
    case 'ready': return joined ? <Joined onDone={() => setJoined(false)} /> : <Manage />;
    case 'needs-username': return <Page><ChooseUsername onDone={() => setJoined(true)} /></Page>;
    case 'loading': return <Page><Card><Txt dim>Loading your account…</Txt></Card></Page>;
    case 'error': return (
      <Page>
        <Notice text={error ?? 'Your account couldn’t be loaded.'} action="Try again" onAction={() => void account.reload()} />
        <Button kind="quiet" text="Sign out" onPress={() => void account.signOut().catch(() => {})} />
      </Page>
    );
    default: return <Page><SignIn mode={mode} /></Page>;
  }
}

/** Where to go first with a new account. */
function Joined({ onDone }: { onDone: () => void }) {
  const t = useTheme();
  const { profile } = useAccount();
  const icon = (name: IconName) => <View style={{ width: 24, alignItems: 'center' }}><Icon name={name} size={18} color={t.accent} /></View>;
  return (
    <Page>
      <View style={{ alignItems: 'center', gap: space.m, paddingVertical: space.l }}>
        <Avatar name={profile!.display_name} size={72} />
        <View>
          <Txt size="title" center>You’re in, {profile!.display_name}</Txt>
          <Txt dim center>Friends can add you as @{profile!.username}</Txt>
        </View>
      </View>
      <List>{[
        <Row key="add" left={icon('add')} title="Add a friend" note="By username, or send them yours" onPress={() => router.replace('/add-friend')} />,
        <Row key="track" left={icon('ski')} title="Record a ski day" note="Your runs are saved and backed up" onPress={() => router.dismissTo('/track')} />,
        <Row key="map" left={icon('map')} title="See each other on the map" note="Switch on “Show me on friends’ maps” while you record" onPress={() => router.dismissTo('/map')} />,
      ]}</List>
      <Button kind="quiet" text="See my account" onPress={onDone} />
    </Page>
  );
}

function Manage() {
  const t = useTheme();
  const { profile, email } = useAccount();
  const [name, setName] = useState(profile?.display_name ?? '');
  const { busy, error, run } = useAction();
  const people = useRemote(blocked);
  const waiting = useSessions().filter(s => !s.backedUp).length;
  if (!profile) return null;

  return (
    <Page>
      {error ? <Notice text={error} /> : null}
      <Card>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.m }}>
          <Avatar name={profile.display_name} size={48} />
          <View style={{ flex: 1 }}><Txt bold>@{profile.username}</Txt>{email ? <Txt size="small" dim>{email}</Txt> : null}</View>
        </View>
        <Field label="Name" value={name} onChangeText={setName} maxLength={40} autoCapitalize="words" />
        <Button kind="quiet" text="Save name" busy={busy} disabled={!name.trim() || name.trim() === profile.display_name} onPress={() => run(async () => account.setProfile(await updateProfile({ display_name: name.trim() })))} />
      </Card>

      <Card style={{ flexDirection: 'row', alignItems: 'center' }}>
        <View style={{ flex: 1 }}>
          <Txt bold>Share my stats with friends</Txt>
          <Txt size="small" dim>Totals, runs, trail names and trail times. Turning this off takes you off their leaderboards.</Txt>
        </View>
        <Switch
          accessibilityLabel="Share my stats with friends"
          value={profile.shares_stats}
          disabled={busy}
          trackColor={{ true: t.accent }}
          onValueChange={v => run(async () => account.setProfile(await updateProfile({ shares_stats: v })))}
        />
      </Card>

      <Card style={{ flexDirection: 'row', alignItems: 'center' }}>
        <View style={{ flex: 1 }}>
          <Txt bold>Back up my ski days</Txt>
          <Txt size="small" dim>{profile.keeps_backup
            ? `${waiting ? `${plural(waiting, 'day')} still to back up` : 'All days are backed up'}, maps included. Only you can read them. Sign in on a new phone to get them back.`
            : 'Off. If you lose this phone, your ski days go with it.'}</Txt>
        </View>
        <Switch
          accessibilityLabel="Back up my ski days"
          value={profile.keeps_backup}
          disabled={busy}
          trackColor={{ true: t.accent }}
          onValueChange={v => {
            if (v) return void run(() => account.setBackup(true));
            Alert.alert('Turn off backup?', 'The backups already on the server are deleted. Your days stay on this phone.', [
              { text: 'Keep backing up', style: 'cancel' },
              { text: 'Turn off', style: 'destructive', onPress: () => run(() => account.setBackup(false)) },
            ]);
          }}
        />
      </Card>

      {people.data?.length ? (
        <Section title="Blocked">
          {people.data.map(p => (
            <Card key={p.id} style={{ flexDirection: 'row', alignItems: 'center' }}>
              <Txt bold style={{ flex: 1 }}>@{p.username}</Txt>
              <Button kind="quiet" text="Unblock" disabled={busy} onPress={() => run(async () => { await unblock(p.id); await people.reload(); })} />
            </Card>
          ))}
        </Section>
      ) : null}

      <View style={{ gap: space.s }}>
        <Button kind="quiet" text="Sign out" disabled={busy} onPress={() => run(async () => { await account.signOut(); router.back(); })} />
        <Button
          kind="danger"
          text="Delete account"
          disabled={busy}
          onPress={() => Alert.alert('Delete your account?', 'Your account, friends, shared days and backups are removed for good. Days saved on this phone stay here.', [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Delete account', style: 'destructive', onPress: () => run(async () => { await account.deleteAccount(); router.back(); }) },
          ])}
        />
      </View>
    </Page>
  );
}
