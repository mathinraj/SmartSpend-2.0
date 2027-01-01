import { Redirect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { Card } from '@/components/ui/card';
import { Icon } from '@/components/ui/icon';
import { ListRow } from '@/components/ui/list-row';
import { Screen } from '@/components/ui/screen';
import { SectionHeader } from '@/components/ui/section-header';
import { SwitchRow } from '@/components/ui/switch-row';
import { Text } from '@/components/ui/text';
import { updateSettings } from '@/db/settings';
import { useSettings } from '@/hooks/use-settings';
import { useTheme } from '@/hooks/use-theme';
import { useT } from '@/i18n';
import { exportNotificationsForDeveloper, exportSmsForDeveloper } from '@/lib/developer';
import { showDialog } from '@/lib/dialog';
import { ADB_TEST_PACKAGE, NotificationReader } from '@/lib/sms/notification-reader';
import { fetchOnScreenNotifications } from '@/lib/sms/scan';
import { SMS_PARSER_VERSION } from '@/lib/sms/parser';
import { APP_VERSION } from '@/lib/updates';
import { router } from '@/lib/router';

/** Notifications in the native queue, or null where the module is missing (iOS, Expo Go). */
function countRecorded(): number | null {
  return NotificationReader ? NotificationReader.readQueue().length : null;
}

/** Hidden tools for fixing the app, unlocked from Settings → About (tap the version 7 times, then the PIN). */
export default function DevOptionsScreen() {
  const db = useSQLiteContext();
  const colors = useTheme();
  const t = useT();
  const settings = useSettings();
  const [busy, setBusy] = useState(false);
  const [recorded, setRecorded] = useState(countRecorded);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') setRecorded(countRecorded());
    });
    return () => sub.remove();
  }, []);

  if (!settings) return null;
  // Reachable by link (spendtrak://dev-options), so the PIN is checked here too.
  if (!settings.developerMode) return <Redirect href="/dev-unlock" />;

  async function turnOff() {
    router.back();
    await updateSettings(db, { developerMode: false });
  }

  async function runExport(which: 'unparsed' | 'all') {
    if (busy) return;
    setBusy(true);
    try {
      if ((await exportSmsForDeveloper(db, which)) === 0) showDialog(t('Nothing to export'), t('SMS import has no messages like that on this phone.'));
    } catch (error) {
      showDialog(t('Export failed'), error instanceof Error ? error.message : String(error));
    } finally {
      setBusy(false);
    }
  }

  async function fetchOnScreen() {
    if (busy) return;
    setBusy(true);
    try {
      const fetched = await fetchOnScreenNotifications(db);
      setRecorded(countRecorded());
      if (!fetched) showDialog(t('Allow notification access'), t('Nothing is read until SpendTrak is allowed.'));
      else
        showDialog(
          fetched.found === 1 ? t('1 notification found') : t('{count} notifications found', { count: fetched.found }),
          t('{pending} new in the review list, {auto} added automatically. All of them are in the export.', { pending: fetched.result.pending, auto: fetched.result.autoAdded })
        );
    } catch (error) {
      showDialog(t('Something went wrong'), error instanceof Error ? error.message : String(error));
    } finally {
      setBusy(false);
    }
  }

  async function runNotificationExport() {
    if (busy) return;
    setBusy(true);
    try {
      if ((await exportNotificationsForDeveloper()) === 0) showDialog(t('Nothing to export'), t('No notifications recorded yet.'));
    } catch (error) {
      showDialog(t('Export failed'), error instanceof Error ? error.message : String(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen variant="stack">
      <Card flush>
        <SwitchRow
          leading={<Icon name="science" color={colors.primary} />}
          title={t('Developer options')}
          subtitle={`SpendTrak ${APP_VERSION} · SMS parser v${SMS_PARSER_VERSION}`}
          value={settings.developerMode}
          onValueChange={turnOff}
        />
      </Card>

      <SectionHeader title={t('Bank SMS import')} />
      <Card flush>
        <ListRow
          leading={<Icon name="warning" color={colors.warning} />}
          title={t('Export unread messages')}
          subtitle={t('Sender and full text')}
          onPress={() => void runExport('unparsed')}
        />
        <ListRow
          divider
          leading={<Icon name="json" color={colors.primary} />}
          title={t('Export all messages looked at')}
          subtitle={t('With how each was read. No OTPs.')}
          onPress={() => void runExport('all')}
        />
      </Card>
      <Text variant="caption" tone="secondary">
        {t('Exports hold full message text. Share them only with yourself, and delete them once the fix is done.')}
      </Text>

      {recorded !== null ? (
        <>
          <SectionHeader title={t('Payment app notifications')} />
          <Card flush>
            <ListRow
              leading={<Icon name="download" color={colors.primary} />}
              title={t('Fetch notifications on screen')}
              subtitle={t('From bank, UPI and card apps, including ones from before capture was on')}
              onPress={() => void fetchOnScreen()}
            />
            <SwitchRow
              divider
              leading={<Icon name="science" color={colors.primary} />}
              title={t('Accept adb test notifications')}
              subtitle={`adb shell cmd notification post -t '<title>' <package> '<text>'`}
              value={settings.notifyApps.includes(ADB_TEST_PACKAGE)}
              onValueChange={(on) =>
                void updateSettings(db, { notifyApps: on ? [...settings.notifyApps, ADB_TEST_PACKAGE] : settings.notifyApps.filter((p) => p !== ADB_TEST_PACKAGE) })
              }
            />
          </Card>
          <Text variant="caption" tone="secondary">
            {t('Needs notification access. Recording follows “Read payment app notifications” in Auto-capture.')}
          </Text>
          <Card flush>
            <ListRow
              leading={<Icon name="json" color={colors.primary} />}
              title={t('Export recorded notifications')}
              subtitle={t('{count} recorded. Amounts, names and references are masked.', { count: recorded })}
              onPress={() => void runNotificationExport()}
            />
            <ListRow
              divider
              leading={<Icon name="delete" color={colors.danger} />}
              title={t('Clear recorded notifications')}
              onPress={() => {
                NotificationReader?.clearQueue();
                setRecorded(countRecorded());
              }}
            />
          </Card>
          <Text variant="caption" tone="secondary">
            {t('Masking can miss a name. Check the file before sharing it or adding samples to the code.')}
          </Text>
        </>
      ) : null}
    </Screen>
  );
}
