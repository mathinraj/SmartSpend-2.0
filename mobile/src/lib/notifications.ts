import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { Linking } from 'react-native';

import { t, translateBuiltIn } from '@/i18n';
import { activeAnnouncements } from '@/lib/announcements';
import { showDialog } from '@/lib/dialog';
import { addDays, formatCurrency, fromDateTimeKeys } from '@/lib/format';
import { withLockSuppressed } from '@/lib/lock';
import { inQuietHours, intervalTimes } from '@/lib/reminders';
import type { PlannedPaymentListItem, Settings } from '@/types/models';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});

const CHANNEL_ID = 'reminders';
/** Scheduled by versions before custom reminders; still cancelled so it doesn't linger. */
const LEGACY_DAILY_ID = 'daily-reminder';
const REMINDER_PREFIX = 'reminder-';
const BACKUP_ID = 'backup-reminder';
const DUE_PREFIX = 'due-';
const ANNOUNCEMENT_PREFIX = 'announcement-';
const BACKUP_INTERVAL_DAYS = 7;
const BACKUP_ALERT_TIME = '10:00';
/** Android caps pending alarms per app; only the soonest payments get one. */
const MAX_DUE_ALERTS = 20;
const DUE_ALERT_TIME = '09:00';

async function ensureChannel() {
  try {
    await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
      name: t('Reminders'),
      importance: AndroidImportance.DEFAULT,
    });
  } catch (error) {
    // Expo Go sometimes fails to update an existing channel; Android keeps the existing one, so carry on.
    console.warn('Could not update the notification channel', error);
  }
}

/** Asks for notification permission if needed. The channel must exist first on Android 13+. */
export async function ensureNotificationPermission(): Promise<boolean> {
  await ensureChannel();
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  if (!current.canAskAgain) return false;
  return (await withLockSuppressed(() => Notifications.requestPermissionsAsync())).granted;
}

/** Asks for notification permission before turning a reminder on; explains how to fix it if denied. */
export async function confirmNotifications(): Promise<boolean> {
  if (await ensureNotificationPermission()) return true;
  showDialog(t('Notifications are off'), t('Allow notifications for SpendTrak in system settings to get reminders.'), [
    { text: t('Cancel'), style: 'cancel' },
    { text: t('Open settings'), onPress: () => Linking.openSettings() },
  ]);
  return false;
}

/** Shows a notification right away, if notifications are allowed. `url` opens on tap. */
export async function notifyNow(title: string, body: string, url: string, data?: Record<string, unknown>) {
  if (!(await Notifications.getPermissionsAsync()).granted) return;
  await ensureChannel();
  await Notifications.scheduleNotificationAsync({ content: { title, body, data: { ...data, url } }, trigger: null });
}

/** Schedules (or replaces) one notification at `date`, if notifications are allowed. `url` opens on tap. */
export async function scheduleAt(identifier: string, date: Date, title: string, body: string, url: string) {
  if (!(await Notifications.getPermissionsAsync()).granted) return;
  await ensureChannel();
  await Notifications.scheduleNotificationAsync({
    identifier,
    content: { title, body, data: { url } },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date, channelId: CHANNEL_ID },
  });
}

export async function cancelScheduled(identifier: string) {
  await Notifications.cancelScheduledNotificationAsync(identifier).catch(() => {});
}

/**
 * The next weekly backup reminder: every 7 days from the last backup (or from when the reminder started),
 * skipping dates already past, so it repeats weekly until a backup is made.
 */
export function nextBackupReminder(settings: Settings, now = new Date()): Date | null {
  const base = settings.lastBackupAt ?? settings.backupClockStart;
  if (!settings.backupReminder || !base) return null;
  let at = addDays(fromDateTimeKeys(base, BACKUP_ALERT_TIME), BACKUP_INTERVAL_DAYS);
  while (at.getTime() <= now.getTime()) at = addDays(at, BACKUP_INTERVAL_DAYS);
  return at;
}

/**
 * Replaces every reminder this app scheduled with ones matching current settings and payments.
 * `hasData` is false while there are no accounts, so a fresh install isn't asked to back up nothing.
 * Safe to call often.
 */
export async function syncReminders(settings: Settings, planned: PlannedPaymentListItem[], hasData: boolean) {
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(
    scheduled
      .filter(
        (n) =>
          n.identifier === LEGACY_DAILY_ID ||
          n.identifier === BACKUP_ID ||
          n.identifier.startsWith(REMINDER_PREFIX) ||
          n.identifier.startsWith(DUE_PREFIX) ||
          n.identifier.startsWith(ANNOUNCEMENT_PREFIX)
      )
      .map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier))
  );

  const backupAt = hasData ? nextBackupReminder(settings) : null;
  const reminders = settings.reminders.filter((r) => r.enabled);
  // Announcements with a time; those without one go out right away from `useAnnouncements`.
  const announcements = activeAnnouncements(settings).filter((a) => a.notification && a.notifyAt && a.notifyAt > Date.now());
  if (reminders.length === 0 && !settings.dueReminders && !backupAt && announcements.length === 0) return;
  if (!(await Notifications.getPermissionsAsync()).granted) return;
  await ensureChannel();

  for (const r of reminders) {
    const content = {
      title: translateBuiltIn(r.label) || 'SpendTrak',
      body: translateBuiltIn(r.message) || t("Don't forget to log your expenses."),
      // Opens Home (the default); marks the launch so Home offers a shortcut to reminder settings.
      data: { reminder: true },
    };
    const [hour, minute] = r.time.split(':').map(Number);
    if (r.frequency === 'interval') {
      for (const [i, date] of intervalTimes(r, settings).entries()) {
        await Notifications.scheduleNotificationAsync({
          identifier: `${REMINDER_PREFIX}${r.id}-${i}`,
          content,
          trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date, channelId: CHANNEL_ID },
        });
      }
    } else if (!inQuietHours(r.time, settings)) {
      await Notifications.scheduleNotificationAsync({
        identifier: `${REMINDER_PREFIX}${r.id}`,
        content,
        trigger:
          r.frequency === 'weekly'
            ? { type: Notifications.SchedulableTriggerInputTypes.WEEKLY, weekday: r.day + 1, hour, minute, channelId: CHANNEL_ID }
            : { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour, minute, channelId: CHANNEL_ID },
      });
    }
  }

  if (backupAt) {
    await Notifications.scheduleNotificationAsync({
      identifier: BACKUP_ID,
      content: {
        title: t('Time to back up SpendTrak'),
        body: settings.lastBackupAt
          ? t("It's been a week since your last backup. Export one so your data is safe if you lose this phone.")
          : t('Your data lives only on this phone. Export a backup so you can restore it if you lose the phone.'),
        data: { url: '/settings' },
      },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: backupAt, channelId: CHANNEL_ID },
    });
  }

  if (settings.dueReminders) {
    const now = Date.now();
    const upcoming = planned
      .filter((p) => p.enabled)
      .map((p) => ({ payment: p, at: fromDateTimeKeys(p.nextDate, DUE_ALERT_TIME) }))
      .filter(({ at }) => at.getTime() > now)
      .sort((a, b) => a.at.getTime() - b.at.getTime())
      .slice(0, MAX_DUE_ALERTS);

    for (const { payment, at } of upcoming) {
      await Notifications.scheduleNotificationAsync({
        identifier: `${DUE_PREFIX}${payment.id}`,
        content: {
          title: t('{name} is due today', { name: payment.name }),
          body: t('{amount} · Tap to mark it paid.', { amount: formatCurrency(payment.amount, settings.currency) }),
          data: { url: '/planned' },
        },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: at, channelId: CHANNEL_ID },
      });
    }
  }

  for (const a of announcements) {
    await Notifications.scheduleNotificationAsync({
      identifier: `${ANNOUNCEMENT_PREFIX}${a.id}`,
      content: { title: a.title, body: a.body, data: { url: a.action?.url ?? '', announcement: true } },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: new Date(a.notifyAt!), channelId: CHANNEL_ID },
    });
  }
}
