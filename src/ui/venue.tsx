import { View } from 'react-native';
import { resortClock } from '@/lib/resort-time';
import type { OpenState } from '@/features/dining/hours';
import { Icon, type IconName } from './icon';
import { Pill } from './kit';
import { useTheme } from './theme';

/** Say so when there may not be time to get there. */
const SOON = 45;

export function OpenPill({ state, now }: { state: OpenState; now: number }) {
  if (state.kind === 'open') {
    const left = state.until - resortClock(now).minutes;
    return left <= SOON ? <Pill text="Closing soon" tone="warn" /> : <Pill text="Open" tone="open" />;
  }
  return <Pill text={state.kind === 'na' ? 'NA' : state.kind === 'later' ? 'Later' : 'Closed'} />;
}

const iconFor = (name: string): IconName =>
  /truck/i.test(name) ? 'truck' : /starbucks|coffee|caf[eé]/i.test(name) ? 'coffee' : /\bbar\b|pub/i.test(name) ? 'drinks' : /waffle|deli|bites|taverna/i.test(name) ? 'snack' : 'dining';

export function VenueIcon({ name, open }: { name: string; open: boolean }) {
  const t = useTheme();
  return (
    <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: open ? t.openBg : t.sunk, alignItems: 'center', justifyContent: 'center' }}>
      <Icon name={iconFor(name)} size={18} color={open ? t.open : t.ink2} />
    </View>
  );
}
