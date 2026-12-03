import { useSQLiteContext } from 'expo-sqlite';
import { StyleSheet, Switch, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Icon } from '@/components/ui/icon';
import { ListRow } from '@/components/ui/list-row';
import { PickerButton } from '@/components/ui/picker-button';
import { Screen } from '@/components/ui/screen';
import { SectionHeader } from '@/components/ui/section-header';
import { SwitchRow } from '@/components/ui/switch-row';
import { Text } from '@/components/ui/text';
import { Spacing } from '@/constants/theme';
import { updateSettings } from '@/db/settings';
import { useSettings } from '@/hooks/use-settings';
import { useTheme } from '@/hooks/use-theme';
import { localeTag, t, translateBuiltIn, useT } from '@/i18n';
import { formatTime, fromDateTimeKeys, toDateKey, toTimeKey } from '@/lib/format';
import { confirmNotifications, nextBackupReminder } from '@/lib/notifications';
import { pickTime } from '@/lib/pickers';
import { describeReminder, inQuietHours } from '@/lib/reminders';
import type { Settings } from '@/types/models';
import { router } from '@/lib/router';

function backupHint(settings: Settings): string {
  const next = nextBackupReminder(settings);
  if (!next) return t('The backup reminder starts once you’ve added an account.');
  const when = next.toLocaleDateString(localeTag(), { weekday: 'short', day: 'numeric', month: 'short' });
  return t('Next backup reminder: {date} at {time}.', { date: when, time: formatTime(toTimeKey(next)) });
}

export default function RemindersScreen() {
  const db = useSQLiteContext();
  const colors = useTheme();
  const t = useT();
  const settings = useSettings();
  if (!settings) return null;

  async function toggle(key: 'dueReminders' | 'backupReminder' | 'monthlySummary', enabled: boolean) {
    if (enabled && !(await confirmNotifications())) return;
    await updateSettings(db, { [key]: enabled } as Partial<Settings>);
  }

  async function toggleReminder(id: string, enabled: boolean) {
    if (enabled && !(await confirmNotifications())) return;
    await updateSettings(db, { reminders: settings!.reminders.map((r) => (r.id === id ? { ...r, enabled } : r)) });
  }

  function changeQuietTime(key: 'dndStart' | 'dndEnd') {
    pickTime(fromDateTimeKeys(toDateKey(new Date()), settings![key]), (d) => updateSettings(db, { [key]: toTimeKey(d) }));
  }

  return (
    <Screen variant="stack">
      <SectionHeader title={t('Your reminders')} />
      {settings.reminders.length > 0 ? (
        <Card flush>
          {settings.reminders.map((r, i) => {
            const quiet = r.enabled && r.frequency !== 'interval' && inQuietHours(r.time, settings);
            return (
              <ListRow
                key={r.id}
                divider={i > 0}
                leading={<Icon name="bell" color={r.enabled ? colors.primary : colors.textMuted} />}
                title={translateBuiltIn(r.label) || t('Reminder')}
                subtitle={`${describeReminder(r)}${quiet ? ` · ${t('in quiet hours, muted')}` : ''}`}
                onPress={() => router.push({ pathname: '/reminder', params: { id: r.id } })}
                trailing={
                  <Switch
                    value={r.enabled}
                    onValueChange={(v) => toggleReminder(r.id, v)}
                    trackColor={{ false: colors.border, true: `${colors.primary}88` }}
                    thumbColor={r.enabled ? colors.primary : colors.card}
                    accessibilityLabel={t('{name} on or off', { name: translateBuiltIn(r.label) || t('Reminder') })}
                  />
                }
              />
            );
          })}
        </Card>
      ) : (
        <Text tone="secondary">{t('No reminders yet.')}</Text>
      )}
      <Button label={t('Add reminder')} icon="add" variant="secondary" onPress={() => router.push('/reminder')} />

      <SectionHeader title={t('Alerts')} />
      <Card flush>
        <SwitchRow
          leading={<Icon name="repeat" color={colors.primary} />}
          title={t('Payment due alerts')}
          subtitle={t('At 9 AM on the day a planned payment is due')}
          value={settings.dueReminders}
          onValueChange={(v) => toggle('dueReminders', v)}
        />
        <SwitchRow
          divider
          leading={<Icon name="chart" color={colors.primary} />}
          title={t('Monthly summary')}
          subtitle={t('On the 1st: what you spent last month and where it went')}
          value={settings.monthlySummary}
          onValueChange={(v) => toggle('monthlySummary', v)}
        />
        <SwitchRow
          divider
          leading={<Icon name="upload" color={colors.primary} />}
          title={t('Backup reminder')}
          subtitle={t('Weekly until you export a backup from Settings')}
          value={settings.backupReminder}
          onValueChange={(v) => toggle('backupReminder', v)}
        />
      </Card>
      {settings.backupReminder ? (
        <Text variant="caption" tone="secondary">
          {backupHint(settings)}
        </Text>
      ) : null}

      <SectionHeader title={t('Do Not Disturb')} />
      <Card flush>
        <SwitchRow
          leading={<Icon name="pause" color={colors.primary} />}
          title={t('Quiet hours')}
          subtitle={t('Your reminders stay silent during this time')}
          value={settings.dndEnabled}
          onValueChange={(dndEnabled) => updateSettings(db, { dndEnabled })}
        />
      </Card>
      {settings.dndEnabled ? (
        <View style={styles.row}>
          <PickerButton icon="clock" label={t('From {time}', { time: formatTime(settings.dndStart) })} onPress={() => changeQuietTime('dndStart')} />
          <PickerButton icon="clock" label={t('To {time}', { time: formatTime(settings.dndEnd) })} onPress={() => changeQuietTime('dndEnd')} />
        </View>
      ) : null}

      <Text variant="caption" tone="muted">
        {t('Reminders are scheduled on this phone; nothing is sent to a server.')}
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
});
