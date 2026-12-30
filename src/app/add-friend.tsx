import { useCallback, useState } from 'react';
import { Share, View } from 'react-native';
import { useAccount } from '@/features/social/account';
import { endLink, links, requestFriend } from '@/features/social/api';
import { useRemote } from '@/lib/use-remote';
import { Avatar } from '@/ui/avatar';
import { Field } from '@/ui/field';
import { Board, Button, Card, Notice, Page, Section, Txt } from '@/ui/kit';
import { useAction } from '@/ui/sign-in';
import { space, useTheme } from '@/ui/theme';

const SENT = {
  requested: 'Request sent. You’ll be friends once they accept.',
  accepted: 'You’re friends now. They had already asked you.',
  already_friends: 'You’re already friends.',
  already_requested: 'You’ve already asked. Waiting for them to accept.',
};

export default function AddFriend() {
  const t = useTheme();
  const { profile } = useAccount();
  const [username, setUsername] = useState('');
  const [note, setNote] = useState<string | null>(null);
  const { busy, error, run } = useAction();
  const { data, reload } = useRemote(useCallback(async () => (await links()).filter(l => l.state === 'outgoing'), []));
  if (!profile) return <Page><Card><Txt dim>Sign in first.</Txt></Card></Page>;

  const add = () => run(async () => {
    setNote(null);
    setNote(SENT[await requestFriend(username)]);
    setUsername('');
    await reload();
  });

  return (
    <Page>
      <Card>
        <Field label="Their username" value={username} onChangeText={v => { setUsername(v); setNote(null); }} maxLength={21} autoFocus onSubmitEditing={() => username.trim() && add()} returnKeyType="send" />
        {error ? <Notice text={error} /> : note ? <Txt size="small" bold color={t.open}>{note}</Txt> : null}
        <Button text="Send request" icon="add" busy={busy} disabled={!username.trim()} onPress={add} />
      </Card>

      <Board>
        <View>
          <Txt size="small" dim>Your username</Txt>
          <Txt size="title">@{profile.username}</Txt>
        </View>
        <Button kind="quiet" text="Send it to a friend" icon="share" onPress={() => { Share.share({ message: `Add me on Cortland Ski. My username is @${profile.username}` }).catch(() => {}); }} />
      </Board>

      {data?.length ? (
        <Section title="Waiting for a reply">
          {data.map(({ person }) => (
            <Card key={person.id} style={{ flexDirection: 'row', alignItems: 'center' }}>
              <Avatar name={person.display_name} id={person.id} />
              <View style={{ flex: 1 }}><Txt bold>{person.display_name}</Txt><Txt size="small" dim>@{person.username}</Txt></View>
              <Button kind="quiet" text="Cancel" disabled={busy} onPress={() => run(async () => { await endLink(person.id); await reload(); })} style={{ minHeight: 44, paddingHorizontal: space.l }} />
            </Card>
          ))}
        </Section>
      ) : null}
    </Page>
  );
}
