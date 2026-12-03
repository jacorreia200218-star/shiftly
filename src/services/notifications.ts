import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { planNotifications } from '@/domain/notificationPlan';
import type { AppData } from '@/domain/types';

/**
 * Notificações LOCAIS (sem servidor). Sempre que os dados mudam, todas as
 * notificações da app são canceladas e reagendadas com informação atual.
 */

const supported = Platform.OS === 'ios' || Platform.OS === 'android';

let configured = false;
/** Define como as notificações são apresentadas com a app aberta. Chamado no arranque. */
export function configureNotifications() {
  if (!supported || configured) return;
  configured = true;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false,
    }),
  });
}

export async function requestNotificationPermission(): Promise<boolean> {
  if (!supported) return false;
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  const res = await Notifications.requestPermissionsAsync();
  return res.granted;
}

export function notificationsSupported() {
  return supported;
}

export async function syncNotifications(data: AppData): Promise<void> {
  if (!supported) return;
  await Notifications.cancelAllScheduledNotificationsAsync();
  if (!data.settings.notifications.enabled) return;
  const perm = await Notifications.getPermissionsAsync();
  if (!perm.granted) return;
  for (const n of planNotifications(data)) {
    await Notifications.scheduleNotificationAsync({
      content: { title: n.title, body: n.body },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: n.date },
    });
  }
}
