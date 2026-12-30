import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { account, useAccount } from '@/features/social/account';
import { createProfile, friendly } from '@/features/social/api';
import { supabase, testServer } from '@/features/social/client';
import { Avatar } from './avatar';
import { Field } from './field';
import { Button, Card, List, Notice, Pill, Row, Section, Txt } from './kit';
import { space } from './theme';

type Mode = 'in' | 'up' | 'forgot' | 'reset';

const WORDS: Record<Mode, { title: string; button: string }> = {
  in: { title: 'Sign in', button: 'Sign in' },
  up: { title: 'Create an account', button: 'Create account' },
  forgot: { title: 'Reset your password', button: 'Email me a code' },
  reset: { title: 'Enter the code', button: 'Set password and sign in' },
};

/** Runs something, showing that it's busy and what went wrong. */
export function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function run(work: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try { await work(); } catch (e) { setError(friendly(e)); } finally { setBusy(false); }
  }
  return { busy, error, run };
}

export function SignIn({ mode }: { mode?: 'in' | 'up' }) {
  return (
    <>
      {supabase ? <SignInForm first={mode ?? 'up'} /> : null}
      {testServer ? <TestProfiles /> : null}
    </>
  );
}

/** Made-up people to try the app as. Release builds don't have them. */
export function TestProfiles() {
  const { error, run } = useAction();
  const { profile } = useAccount();
  return (
    <Section title="Test profiles" note="Only here when the app is run from a computer. Nothing you do as one reaches the real server.">
      {error ? <Notice text={error} /> : null}
      <List>{testServer!.profiles().map(p => (
        <Row
          key={p.id}
          left={<Avatar name={p.name} id={p.id} />}
          title={p.name}
          note={p.about}
          right={p.id === profile?.id ? <Pill text="You" tone="open" /> : undefined}
          onPress={p.id === profile?.id ? undefined : () => run(() => account.tryProfile(p.id))}
        />
      ))}</List>
    </Section>
  );
}

function SignInForm({ first }: { first: Mode }) {
  const [mode, setMode] = useState<Mode>(first);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [note, setNote] = useState<string | null>(null);
  const { busy, error, run } = useAction();

  const go = (m: Mode, message: string | null = null) => { setMode(m); setNote(message); };
  const submit = () => run(async () => {
    if (mode === 'in') await account.signIn(email, password);
    else if (mode === 'up') {
      if (await account.signUp(email, password)) go('in', 'Check your email and open the link, then sign in.');
    } else if (mode === 'forgot') {
      await account.sendReset(email);
      go('reset', 'If that email has an account, a code is on its way.');
    } else await account.reset(email, code, password);
  });
  const ready = email.includes('@') && (mode === 'forgot' || password.length > 0) && (mode !== 'reset' || code.trim().length >= 6);

  return (
    <Card>
      <Txt size="title">{WORDS[mode].title}</Txt>
      {note ? <Txt size="small" dim>{note}</Txt> : null}
      {error ? <Notice text={error} /> : null}
      <Field label="Email" value={email} onChangeText={setEmail} keyboardType="email-address" textContentType="username" autoComplete="email" />
      {mode === 'reset' ? <Field label="Code" value={code} onChangeText={setCode} keyboardType="number-pad" textContentType="oneTimeCode" autoComplete="one-time-code" /> : null}
      {mode !== 'forgot' ? (
        <Field
          label={mode === 'reset' ? 'New password' : 'Password'}
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          textContentType={mode === 'in' ? 'password' : 'newPassword'}
          autoComplete={mode === 'in' ? 'current-password' : 'new-password'}
          hint={mode === 'in' ? undefined : 'At least 8 characters'}
        />
      ) : null}
      <Button text={WORDS[mode].button} onPress={submit} busy={busy} disabled={!ready} />
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: space.m }}>
        <TextLink text={mode === 'in' ? 'Create an account' : 'I have an account'} onPress={() => go(mode === 'in' ? 'up' : 'in')} />
        {mode === 'in' ? <TextLink text="Forgot password" onPress={() => go('forgot')} /> : null}
      </View>
    </Card>
  );
}

function TextLink({ text, onPress }: { text: string; onPress: () => void }) {
  return <Pressable onPress={onPress} accessibilityRole="button" hitSlop={12} style={{ paddingVertical: space.s }}><Txt size="small" bold>{text}</Txt></Pressable>;
}

export function ChooseUsername({ onDone }: { onDone?: () => void }) {
  const [username, setUsername] = useState('');
  const [name, setName] = useState('');
  const { busy, error, run } = useAction();
  return (
    <Card>
      <Txt size="title">Choose a username</Txt>
      {error ? <Notice text={error} /> : null}
      <Field label="Username" value={username} onChangeText={v => setUsername(v.toLowerCase().replace(/[^a-z0-9_]/g, ''))} maxLength={20} hint="Friends add you with this. 3 to 20 letters, numbers or underscores." />
      <Field label="Name" value={name} onChangeText={setName} maxLength={40} autoCapitalize="words" hint="What friends see next to your stats." />
      <Button text="Save" busy={busy} disabled={username.length < 3 || !name.trim()} onPress={() => run(async () => { const made = await createProfile(username, name); onDone?.(); account.setProfile(made); })} />
    </Card>
  );
}
