import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { router, type Href } from 'expo-router';

/** Showing notifications, and opening the right screen when one is tapped. */

const CHANNEL = 'default';

Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
});

export async function canNotify(ask: boolean): Promise<boolean> {
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(CHANNEL, { name: 'Ski alerts', importance: AndroidImportance.DEFAULT });
  }
  const now = await Notifications.getPermissionsAsync();
  if (now.granted || !ask) return now.granted;
  return (await Notifications.requestPermissionsAsync()).granted;
}

/** Shows a notification from the app itself, if the person allows them. */
export async function notify(title: string, body: string, url: string) {
  if (!await canNotify(false)) return;
  await Notifications.scheduleNotificationAsync({ content: { title, body, data: { url } }, trigger: null });
}

/** Opens the screen a tapped notification is about, including the tap that started the app. */
export function followNotifications() {
  const open = (r: Notifications.NotificationResponse | null) => {
    const url = r?.notification.request.content.data?.url;
    // Only screens in this app.
    if (typeof url === 'string' && /^\/(?!\/)/.test(url)) router.push(url as Href);
  };
  open(Notifications.getLastNotificationResponse());
  Notifications.clearLastNotificationResponse();
  const sub = Notifications.addNotificationResponseReceivedListener(open);
  return () => sub.remove();
}
