/**
 * Local notifications.
 *
 * The app never promises continuous background JavaScript. Instead, when a
 * phase will end while the app is away, a single local notification is
 * scheduled, and the real state is reconciled from timestamps on foreground.
 */
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

let handlerInstalled = false;

export function installNotificationHandler(): void {
  if (handlerInstalled) return;
  handlerInstalled = true;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: false,
      shouldShowList: true,
      shouldPlaySound: false,
      shouldSetBadge: false,
    }),
  });
}

export async function ensureNotificationPermission(): Promise<boolean> {
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  if (!current.canAskAgain) return false;
  const requested = await Notifications.requestPermissionsAsync();
  return requested.granted;
}

export type ScheduledPhase = {
  intervalLabel: string;
  secondsFromNow: number;
};

/**
 * Schedules the "interval finished" notification. Returns an id to cancel, or
 * null when permission is unavailable — the timer keeps working regardless.
 */
export async function schedulePhaseEndNotification(
  phase: ScheduledPhase,
): Promise<string | null> {
  const granted = await ensureNotificationPermission();
  if (!granted) return null;

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('timer', {
      name: 'Timer',
      importance: Notifications.AndroidImportance.DEFAULT,
      sound: null,
    });
  }

  return Notifications.scheduleNotificationAsync({
    content: {
      title: 'Next position',
      body: phase.intervalLabel,
      sound: false,
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
      seconds: Math.max(1, Math.round(phase.secondsFromNow)),
      channelId: 'timer',
    },
  });
}

export async function cancelNotification(identifier: string | null): Promise<void> {
  if (!identifier) return;
  await Notifications.cancelScheduledNotificationAsync(identifier).catch(() => undefined);
}

export async function cancelAllNotifications(): Promise<void> {
  await Notifications.cancelAllScheduledNotificationsAsync().catch(() => undefined);
}
