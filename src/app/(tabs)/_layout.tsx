import { NativeTabs } from 'expo-router/native-tabs';
import { useRecorder } from '@/features/tracking/recorder';
import { useTheme } from '@/ui/theme';

export default function Tabs() {
  const t = useTheme();
  const { recording } = useRecorder();
  // Pages add their own safe area padding, so iOS must not add it a second time.
  return (
    <NativeTabs tintColor={t.accent}>
      <NativeTabs.Trigger name="index" disableAutomaticContentInsets>
        <NativeTabs.Trigger.Icon sf="mountain.2.fill" md="landscape" />
        <NativeTabs.Trigger.Label>Mountain</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="map" disableAutomaticContentInsets>
        <NativeTabs.Trigger.Icon sf="map.fill" md="map" />
        <NativeTabs.Trigger.Label>Map</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="track" disableAutomaticContentInsets>
        <NativeTabs.Trigger.Icon sf="figure.skiing.downhill" md="downhill_skiing" />
        <NativeTabs.Trigger.Label>{recording ? 'Recording' : 'Track'}</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="friends" disableAutomaticContentInsets>
        <NativeTabs.Trigger.Icon sf="person.2.fill" md="group" />
        <NativeTabs.Trigger.Label>Friends</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="dining" disableAutomaticContentInsets>
        <NativeTabs.Trigger.Icon sf="fork.knife" md="restaurant" />
        <NativeTabs.Trigger.Label>Dining</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
