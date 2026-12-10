import { Platform } from 'react-native';
import { ReminderSettings } from '../store/useStore';

let Notifications: any = null;

// Lazy-load expo-notifications (crashes on web / some Expo Go builds)
async function getNotifications() {
  if (Notifications) return Notifications;
  try {
    Notifications = await import('expo-notifications');
    // Configure handler once loaded
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowAlert: true,
        shouldPlaySound: false,
        shouldSetBadge: false,
      }),
    });
    return Notifications;
  } catch (e) {
    console.warn('expo-notifications not available:', e);
    return null;
  }
}

/**
 * Request notification permissions
 */
export async function requestNotificationPermissions(): Promise<boolean> {
  const N = await getNotifications();
  if (!N) return false;
  try {
    const { status: existing } = await N.getPermissionsAsync();
    if (existing === 'granted') return true;
    const { status } = await N.requestPermissionsAsync();
    return status === 'granted';
  } catch (e) {
    console.warn('Notification permissions failed:', e);
    return false;
  }
}

/**
 * Schedule all reminders based on current settings
 */
export async function scheduleReminders(settings: ReminderSettings): Promise<void> {
  const N = await getNotifications();
  if (!N) return;

  try {
    // Cancel all existing scheduled notifications first
    await N.cancelAllScheduledNotificationsAsync();

    const hasPermission = await requestNotificationPermissions();
    if (!hasPermission) return;

    // Meal reminders
    if (settings.mealReminder) {
      const mealNames = ['Breakfast', 'Lunch', 'Dinner'];
      for (let i = 0; i < settings.mealTimes.length; i++) {
        const [hourStr, minStr] = settings.mealTimes[i].split(':');
        const hour = parseInt(hourStr);
        const minute = parseInt(minStr);
        const name = mealNames[i] || 'Meal';

        await N.scheduleNotificationAsync({
          content: {
            title: `🍽 Time for ${name}!`,
            body: `Don't forget to log your ${name.toLowerCase()} in NutriSnap.`,
          },
          trigger: {
            type: N.SchedulableTriggerInputTypes?.DAILY ?? 'daily',
            hour,
            minute,
          },
        });
      }
    }

    // Water reminders (every N hours from 8am to 10pm)
    if (settings.waterReminder) {
      const startHour = 8;
      const endHour = 22;
      for (let hour = startHour; hour < endHour; hour += settings.waterInterval) {
        await N.scheduleNotificationAsync({
          content: {
            title: '💧 Hydration Check',
            body: 'Remember to drink some water! Stay hydrated.',
          },
          trigger: {
            type: N.SchedulableTriggerInputTypes?.DAILY ?? 'daily',
            hour: Math.floor(hour),
            minute: 0,
          },
        });
      }
    }
  } catch (e) {
    console.warn('Failed to schedule reminders:', e);
  }
}

/**
 * Cancel all reminders
 */
export async function cancelAllReminders(): Promise<void> {
  const N = await getNotifications();
  if (!N) return;
  try {
    await N.cancelAllScheduledNotificationsAsync();
  } catch (e) {
    console.warn('Failed to cancel reminders:', e);
  }
}
