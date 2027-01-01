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
import { NOTIFICATION_APPS, NotificationReader } from '@/lib/sms/notification-reader';
import { SMS_PARSER_VERSION } from '@/lib/sms/parser';
import { APP_VERSION } from '@/lib/updates';
import { router } from '@/lib/router';

/** The notification recorder's state, or null where the native module is missing (iOS, Expo Go). */
function readCapture() {
  if (!NotificationReader) return null;
  return { ...NotificationReader.getConfig(), access: NotificationReader.hasAccess(), count: NotificationReader.readQueue().length };
}

/** Hidden tools for fixing the app, unlocked from Settings → About (tap the version 7 times, then the PIN). */
export default function DevOptionsScreen() {
  const db = useSQLiteContext();
  const colors = useTheme();
  const t = useT();
  const settings = useSettings();
  const [busy, setBusy] = useState(false);
  const [capture, setCapture] = useState(readCapture);

  // Notification access is granted in system settings, so look again on return.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') setCapture(readCapture());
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

  function configureCapture(enabled: boolean, packages: string[]) {
    NotificationReader?.configure(enabled, packages);
    const next = readCapture();
    setCapture(next);
    if (enabled && next && !next.access) {
      showDialog(
        t('Allow notification access'),
        t('Turn on SpendTrak in the list that opens. If its switch is greyed out, open App info, tap ⋮ and choose “Allow restricted settings” first.'),
        [
          { text: t('Not now'), style: 'cancel' },
          { text: t('Open settings'), onPress: () => NotificationReader?.openAccessSettings() },
        ],
        { icon: 'bell' }
      );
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

      {capture ? (
        <>
          <SectionHeader title={t('Payment app notifications')} />
          <Card flush>
            <SwitchRow
              leading={<Icon name="bell" color={colors.primary} />}
              title={t('Record notifications')}
              subtitle={t('From the apps below. Kept on this phone for 7 days, at most 200.')}
              value={capture.enabled}
              onValueChange={(on) => configureCapture(on, capture.packages)}
            />
            {capture.enabled && !capture.access ? (
              <ListRow
                divider
                leading={<Icon name="warning" color={colors.warning} />}
                title={t('Allow notification access')}
                subtitle={t('Nothing is recorded until SpendTrak is allowed.')}
                onPress={() => NotificationReader?.openAccessSettings()}
              />
            ) : null}
            {NOTIFICATION_APPS.map((app) => (
              <SwitchRow
                key={app.pkg}
                divider
                title={app.label}
                value={capture.packages.includes(app.pkg)}
                onValueChange={(on) =>
                  configureCapture(capture.enabled, on ? [...capture.packages, app.pkg] : capture.packages.filter((p) => p !== app.pkg))
                }
              />
            ))}
          </Card>
          <Card flush>
            <ListRow
              leading={<Icon name="json" color={colors.primary} />}
              title={t('Export recorded notifications')}
              subtitle={t('{count} recorded. Amounts, names and references are masked.', { count: capture.count })}
              onPress={() => void runNotificationExport()}
            />
            <ListRow
              divider
              leading={<Icon name="delete" color={colors.danger} />}
              title={t('Clear recorded notifications')}
              onPress={() => {
                NotificationReader?.clearQueue();
                setCapture(readCapture());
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
