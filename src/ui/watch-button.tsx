import { Alert } from 'react-native';
import { router } from 'expo-router';
import { alerts, ALERTS_READY, useAlerts } from '@/features/alerts/store';
import { useAccount } from '@/features/social/account';
import { friendly } from '@/features/social/api';
import { Button } from './kit';

/** Asks to be told when a trail or lift opens. Hidden in builds without alerts. */
export function WatchButton({ kind, id, short }: { kind: 'trails' | 'lifts'; id: string; short?: boolean }) {
  const { status } = useAccount();
  const on = useAlerts()[kind].includes(id);
  if (!ALERTS_READY) return null;
  return (
    <Button
      kind="quiet"
      icon="bell"
      text={on ? 'Stop alerts' : short ? 'Alert me' : 'Tell me when it opens'}
      onPress={() => {
        if (status !== 'ready') return router.push('/alerts');
        alerts.toggle(kind, id).catch(e => Alert.alert('Alerts didn’t change', friendly(e)));
      }}
    />
  );
}
