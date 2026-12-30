import { useEffect } from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { account } from '@/features/social/account';
import { alerts } from '@/features/alerts/store';
import { live } from '@/features/social/live';
import { refreshOldSessions, savedSessions, subscribeSessions } from '@/features/tracking/db';
import { recorder } from '@/features/tracking/recorder'; // importing it registers the location task
import { feet, plural } from '@/lib/format';
import { followNotifications, notify } from '@/lib/notify';
import { useTheme } from '@/ui/theme';

export default function Layout() {
  const t = useTheme();
  useEffect(() => {
    void recorder.restore().then(refreshOldSessions);
    return followNotifications();
  }, []);
  // New days go to friends and the backup as soon as there's an account and a signal.
  useEffect(() => subscribeSessions(() => { account.sync().catch(() => {}); }), []);
  useEffect(() => {
    let ready = false;
    return account.subscribe(() => {
      const was = ready;
      ready = account.get().status === 'ready';
      if (!ready || was) return;
      alerts.refresh().catch(() => {});
      live.clear().catch(() => {});
    });
  }, []);
  useEffect(() => recorder.onAutoFinish(async (id, reason) => {
    const day = savedSessions().find(s => s.id === id)?.session;
    if (!day) return;
    const why = reason === 'left' ? 'You left the mountain' : 'You haven’t skied for a while';
    await Promise.allSettled([
      notify('Ski day saved', `${why}, so recording stopped. ${plural(day.runs.length, 'run')}, ${feet(day.dropM)} ft.`, `/session/${id}`),
      live.clear(),
      account.sync(),
    ]);
  }), []);
  return (
    <>
      <StatusBar style="auto" />
      <Stack
        screenOptions={{
          headerTintColor: t.accent,
          headerTitleStyle: { color: t.ink },
          headerStyle: { backgroundColor: t.bg },
          headerShadowVisible: false,
          headerBackButtonDisplayMode: 'minimal',
          contentStyle: { backgroundColor: t.bg },
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false, title: 'Back' }} />
        <Stack.Screen name="weather" options={{ title: 'Weather' }} />
        <Stack.Screen name="radar" options={{ title: 'Radar' }} />
        <Stack.Screen name="trails" options={{ title: 'Trail collection' }} />
        <Stack.Screen name="trail/[id]" options={{ title: '' }} />
        <Stack.Screen name="session/[id]" options={{ title: '' }} />
        <Stack.Screen name="friend/[id]" options={{ title: '' }} />
        <Stack.Screen name="friend-day/[id]" options={{ title: '' }} />
        <Stack.Screen name="times/[trail]" options={{ title: '' }} />
        {/* Swiping back only works from the edge here, or dragging along the chart would leave the page. */}
        <Stack.Screen name="compare" options={{ title: 'Compare', fullScreenGestureEnabled: false }} />
        <Stack.Screen name="share/[id]" options={{ title: 'Share' }} />
        <Stack.Screen name="alerts" options={{ title: 'Alerts' }} />
        <Stack.Screen name="resort" options={{ title: 'Resort' }} />
        <Stack.Screen name="dining/[id]" options={{ title: '' }} />
        <Stack.Screen name="add-friend" options={{ title: 'Add a friend' }} />
        <Stack.Screen name="settings" options={{ title: 'Settings' }} />
        <Stack.Screen name="account" options={{ title: 'Account' }} />
      </Stack>
    </>
  );
}
