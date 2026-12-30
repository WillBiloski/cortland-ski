import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import Constants from 'expo-constants';
import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { ALERTS_READY, useAlerts } from '@/features/alerts/store';
import { call, useContact } from '@/features/resort/contact';
import { account, useAccount } from '@/features/social/account';
import { testServer } from '@/features/social/client';
import { plural } from '@/lib/format';
import { Avatar } from '@/ui/avatar';
import { Icon, type IconName } from '@/ui/icon';
import { Board, Button, Card, List, Notice, Page, Row, Section, Txt } from '@/ui/kit';
import { TestProfiles } from '@/ui/sign-in';
import { space, useTheme } from '@/ui/theme';

export default function Settings() {
  const t = useTheme();
  const { patrol } = useContact();
  const { status } = useAccount();
  const { snow, trails, lifts } = useAlerts();
  const chosen = (snow === null ? 0 : 1) + trails.length + lifts.length;
  const icon = (name: IconName) => <View style={{ width: 24, alignItems: 'center' }}><Icon name={name} size={18} color={t.accent} /></View>;
  return (
    <Page>
      <AccountPanel />

      <Section title="On the mountain">
        <List>{[
          <Row
            key="alerts"
            left={icon('bell')}
            title="Alerts"
            note={!ALERTS_READY || status !== 'ready' ? 'Fresh snow, and trails or lifts opening' : chosen ? `${plural(chosen, 'alert')} on` : 'None on yet'}
            onPress={() => router.push('/alerts')}
          />,
          <Row key="patrol" left={icon('phone')} title="Call ski patrol" note={patrol} onPress={() => call(patrol)} />,
          <Row key="resort" left={icon('ticket')} title="Tickets, rentals and contacts" onPress={() => router.push('/resort')} />,
        ]}</List>
      </Section>

      <Section title="About">
        <List>{[
          <Row key="site" left={icon('web')} title="greekpeak.net" note="Conditions, hours and menus" onPress={() => { WebBrowser.openBrowserAsync('https://www.greekpeak.net/').catch(() => {}); }} />,
          <Row key="maps" left={icon('map')} title="Trail and lift lines" note="© OpenStreetMap contributors" onPress={() => { WebBrowser.openBrowserAsync('https://www.openstreetmap.org/copyright').catch(() => {}); }} />,
        ]}</List>
        <Txt size="small" dim>Version {Constants.expoConfig?.version ?? 'NA'}. This app isn’t made by Greek Peak.</Txt>
      </Section>

      {testServer ? <TestProfiles /> : null}
    </Page>
  );
}

/** Your account, or what you'd get with one. */
function AccountPanel() {
  const t = useTheme();
  const { status, profile, email, error } = useAccount();
  switch (status) {
    case 'loading': return <Card><Txt dim>Loading your account…</Txt></Card>;
    case 'error': return <Notice text={error ?? 'Your account couldn’t be loaded.'} action="Try again" onAction={() => void account.reload()} />;
    case 'needs-username': return (
      <Board>
        <View style={{ gap: space.xs }}>
          <Txt size="title">One more step</Txt>
          <Txt dim>Choose the username friends will add you with.</Txt>
        </View>
        <Button text="Choose a username" onPress={() => router.push('/account')} />
      </Board>
    );
    case 'ready': return (
      <Pressable onPress={() => router.push('/account')} accessibilityRole="button" accessibilityLabel={`Your account, ${profile!.display_name}`} style={({ pressed }) => ({ opacity: pressed ? 0.85 : 1 })}>
        <Board style={{ flexDirection: 'row', alignItems: 'center', gap: space.m }}>
          <Avatar name={profile!.display_name} size={52} />
          <View style={{ flex: 1 }}>
            <Txt size="title" numberOfLines={1}>{profile!.display_name}</Txt>
            <Txt size="small" dim numberOfLines={1}>@{profile!.username}{email ? `, ${email}` : ''}</Txt>
          </View>
          <Icon name="next" size={14} color={t.ink2} />
        </Board>
      </Pressable>
    );
    case 'off': return (
      <Card>
        <Txt bold>Accounts aren’t switched on in this build</Txt>
        <Txt size="small" dim>Follow “Turn on Friends” in the project’s README. Everything else works without one.</Txt>
      </Card>
    );
    case 'signed-out': return (
      <Board>
        <View style={{ gap: space.m }}>
          <Txt size="title">Create an account</Txt>
          <Reasons>{[
            ['friends', 'Add friends and compare trail times'],
            ['backup', 'Keep your ski days if you lose your phone'],
            ['pin', 'See each other on the live map'],
          ]}</Reasons>
        </View>
        <View style={{ gap: space.s }}>
          <Button text="Create an account" onPress={() => router.push('/account')} />
          <Pressable onPress={() => router.push({ pathname: '/account', params: { mode: 'in' } })} accessibilityRole="button" style={{ minHeight: 44, alignItems: 'center', justifyContent: 'center' }}>
            <Txt bold>I have an account</Txt>
          </Pressable>
        </View>
      </Board>
    );
  }
}

function Reasons({ children }: { children: [IconName, string][] }): ReactNode {
  const t = useTheme();
  return children.map(([name, text]) => (
    <View key={name} style={{ flexDirection: 'row', alignItems: 'center', gap: space.m }}>
      <View style={{ width: 24, alignItems: 'center' }}><Icon name={name} size={17} color={t.accent} /></View>
      <Txt style={{ flex: 1 }}>{text}</Txt>
    </View>
  ));
}
