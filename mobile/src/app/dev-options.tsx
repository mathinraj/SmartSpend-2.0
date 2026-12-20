import { Redirect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';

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
import { exportSmsForDeveloper } from '@/lib/developer';
import { showDialog } from '@/lib/dialog';
import { SMS_PARSER_VERSION } from '@/lib/sms/parser';
import { APP_VERSION } from '@/lib/updates';
import { router } from '@/lib/router';

/** Hidden tools for fixing the app, unlocked from Settings → About (tap the version 7 times, then the PIN). */
export default function DevOptionsScreen() {
  const db = useSQLiteContext();
  const colors = useTheme();
  const t = useT();
  const settings = useSettings();
  const [busy, setBusy] = useState(false);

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
    </Screen>
  );
}
