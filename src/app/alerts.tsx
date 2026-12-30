import { useEffect, useState } from 'react';
import { AppState, Linking, Switch } from 'react-native';
import { router } from 'expo-router';
import { alerts, ALERTS_READY, useAlerts } from '@/features/alerts/store';
import { LEVEL_NAME, LEVELS, LIFTS, LISTED_TRAILS, type Level } from '@/features/mountain';
import { useAccount } from '@/features/social/account';
import { canNotify } from '@/lib/notify';
import { Empty } from '@/ui/empty';
import { Card, Choices, LevelIcon, List, Notice, Page, Row, Section, Txt } from '@/ui/kit';
import { useAction } from '@/ui/sign-in';
import { useTheme } from '@/ui/theme';

const SNOW = [
  { key: 'off', label: 'Off' }, { key: '1', label: '1 inch or more' }, { key: '3', label: '3 inches' }, { key: '6', label: '6 inches' },
] as const;

export default function AlertsPage() {
  const { status } = useAccount();
  if (!ALERTS_READY) {
    return (
      <Page>
        <Card>
          <Txt size="title">Alerts aren’t switched on yet</Txt>
          <Txt dim>They tell you about fresh snow, or when a trail or lift opens. They need a server to watch the resort’s report. Follow “Turn on alerts” in the project’s README.</Txt>
        </Card>
      </Page>
    );
  }
  if (status !== 'ready') {
    return (
      <Page>
        <Empty icon="bell" title="Know before you go" text="Get told about fresh snow, or when a trail or lift opens. It needs an account, so the server knows which phone to tell." action="Create an account" onAction={() => router.push('/account')} />
      </Page>
    );
  }
  return <Choose />;
}

function Choose() {
  const t = useTheme();
  const { snow, trails, lifts } = useAlerts();
  const [level, setLevel] = useState<Level>('green');
  const [blocked, setBlocked] = useState(false);
  const { busy, error, run } = useAction();
  const any = snow !== null || trails.length + lifts.length > 0;
  useEffect(() => {
    if (!any || busy) return; // while busy, the phone may still be asking
    const check = () => void canNotify(false).then(ok => setBlocked(!ok));
    check();
    const sub = AppState.addEventListener('change', s => { if (s === 'active') check(); });
    return () => sub.remove();
  }, [any, busy]);

  const toggle = (kind: 'trails' | 'lifts', id: string, name: string, on: boolean) => (
    <Switch accessibilityLabel={name} value={on} disabled={busy} trackColor={{ true: t.accent }} onValueChange={() => run(() => alerts.toggle(kind, id))} />
  );

  return (
    <Page>
      {error ? <Notice text={error} /> : null}
      {blocked && any && !busy && !error ? <Notice text="Notifications are off for Cortland Ski, so nothing will show up." action="Settings" onAction={() => Linking.openSettings()} /> : null}
      <Txt dim>The resort’s report is checked every ten minutes from 5 AM to 10 PM. You’re told once a day at most about each thing.</Txt>
      <Section title="Fresh snow" note="In the last 24 hours">
        <Choices options={SNOW} value={snow === null ? 'off' : String(snow) as '1' | '3' | '6'} onChange={v => run(() => alerts.change({ snow: v === 'off' ? null : Number(v) }))} />
      </Section>
      <Section title="Lifts opening">
        <List>{LIFTS.map(l => <Row key={l.id} title={l.name} right={toggle('lifts', l.id, l.name, lifts.includes(l.id))} />)}</List>
      </Section>
      <Section title="Trails opening" note={trails.length ? `${trails.length} chosen` : undefined}>
        <Choices options={LEVELS.map(l => ({ key: l, label: LEVEL_NAME[l] }))} value={level} onChange={setLevel} />
        <List>{LISTED_TRAILS.filter(x => x.level === level).map(x => (
          <Row key={x.id} left={<LevelIcon level={x.level} />} title={x.name} right={toggle('trails', x.id, x.name, trails.includes(x.id))} />
        ))}</List>
      </Section>
    </Page>
  );
}
