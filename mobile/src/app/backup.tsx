import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Card } from '@/components/ui/card';
import { Icon, type IconName } from '@/components/ui/icon';
import { ListRow } from '@/components/ui/list-row';
import { Screen } from '@/components/ui/screen';
import { SectionHeader } from '@/components/ui/section-header';
import { SwitchRow } from '@/components/ui/switch-row';
import { Text } from '@/components/ui/text';
import { Radius, Spacing } from '@/constants/theme';
import { updateSettings } from '@/db/settings';
import { getSyncState } from '@/db/sync';
import { useDbQuery } from '@/hooks/use-db-query';
import { useSettings } from '@/hooks/use-settings';
import { useTheme } from '@/hooks/use-theme';
import { tKey, useT } from '@/i18n';
import {
  BACKUP_FOLDER,
  chooseBackupFolder,
  existingFolder,
  exportWithPrompt,
  importBackupWithPrompt,
  restoreDailyBackupWithPrompt,
  type ExportFormat,
} from '@/lib/backup-actions';
import { listDailyBackups, runDailyBackup, useDailyBackupError, type DailyBackup } from '@/lib/daily-backup';
import { KEEP_DAILY_BACKUPS } from '@/lib/daily-backup-files';
import { showDialog } from '@/lib/dialog';
import { formatShortDate } from '@/lib/format';
import { router } from '@/lib/router';
import { formatSyncTime } from '@/lib/sync-status';

const REPORTS: { format: ExportFormat; icon: IconName; title: string; subtitle: string }[] = [
  { format: 'excel', icon: 'table', title: tKey('Excel workbook'), subtitle: tKey('Transactions, accounts, and monthly summary sheets') },
  { format: 'pdf', icon: 'receipt', title: tKey('PDF report'), subtitle: tKey('A printable summary with your transactions') },
  { format: 'csv', icon: 'table', title: tKey('CSV file'), subtitle: tKey('A plain transactions table for any spreadsheet app') },
];

/** Settings → Backup & restore: daily backups, exporting and importing data backups, and reports. */
export default function BackupScreen() {
  const db = useSQLiteContext();
  const colors = useTheme();
  const t = useT();
  const settings = useSettings();
  const syncState = useDbQuery(getSyncState, ['sync_state']);
  const error = useDailyBackupError();
  const [daily, setDaily] = useState<DailyBackup[] | null>(null);
  const hasFolder = existingFolder(settings?.backupFolderUri ?? null) !== null;

  const refresh = useCallback(() => {
    listDailyBackups(db)
      .then(setDaily)
      .catch(() => setDaily([]));
  }, [db]);
  useFocusEffect(refresh);

  async function backUpNow() {
    try {
      const where = await runDailyBackup(db, { force: true });
      refresh();
      showDialog(
        t('Backup saved'),
        where === 'folder' ? t('Saved to your {folder} folder.', { folder: BACKUP_FOLDER }) : t('Saved in SpendTrak’s storage on this phone.'),
        undefined,
        { icon: 'check' }
      );
    } catch (e) {
      showDialog(t('Backup failed'), e instanceof Error ? e.message : String(e));
    }
  }

  async function pickFolder() {
    if (await chooseBackupFolder(db)) await backUpNow();
  }

  const lastDaily = settings?.autoBackupAt ? formatSyncTime(settings.autoBackupAt) : null;

  return (
    <Screen variant="stack">
      <SectionHeader title={t('Daily backup')} />
      <Card flush>
        <SwitchRow
          leading={<Icon name="backup" color={colors.primary} />}
          title={t('Back up every day')}
          subtitle={t('Saves a data backup once a day while you use SpendTrak. The last {count} are kept.', { count: KEEP_DAILY_BACKUPS })}
          value={settings?.autoBackup ?? true}
          onValueChange={(autoBackup) => {
            void updateSettings(db, { autoBackup });
            if (autoBackup) void runDailyBackup(db).then(refresh);
          }}
        />
        <ListRow
          divider
          leading={<Icon name="folder" color={hasFolder ? colors.primary : colors.warning} />}
          title={hasFolder ? t('Saved to Downloads/{folder}', { folder: BACKUP_FOLDER }) : t('Saved only inside the app')}
          subtitleLines={2}
          subtitle={
            hasFolder
              ? t('Stays even if the app is removed. Tap to change the folder.')
              : t('Removed if the app is uninstalled. Tap to choose a folder in Downloads.')
          }
          onPress={() => void pickFolder()}
        />
        <ListRow
          divider
          leading={<Icon name="sync" color={colors.primary} />}
          title={t('Back up now')}
          subtitleLines={2}
          subtitle={error ? t('Last attempt failed: {error}', { error }) : lastDaily ? t('Last backup {time}', { time: lastDaily }) : t('No daily backup yet')}
          onPress={() => void backUpNow()}
        />
      </Card>

      <SectionHeader title={t('Restore')} />
      <Card flush>
        <ListRow
          leading={<Icon name="download" color={colors.primary} />}
          title={t('Import a backup file')}
          subtitleLines={2}
          subtitle={t('A .json data backup from this phone, another phone, or the web app')}
          onPress={() => importBackupWithPrompt(db)}
        />
        {daily?.map((backup) => {
          const label = formatShortDate(backup.date);
          return (
            <ListRow
              key={backup.date}
              divider
              leading={<Icon name="history" color={colors.primary} />}
              title={label}
              subtitle={backup.where === 'folder' ? t('Daily backup · backup folder') : t('Daily backup · inside the app')}
              onPress={() => restoreDailyBackupWithPrompt(db, backup.file, label)}
            />
          );
        })}
        {syncState?.account ? (
          <ListRow
            divider
            leading={<Icon name="cloud" color={colors.primary} />}
            title={t('Restore from Google Drive')}
            subtitle={t('One of the last 7 days’ copies in your Drive')}
            onPress={() => router.push('/drive-restore')}
          />
        ) : null}
      </Card>

      <SectionHeader title={t('Export')} />
      <Card flush>
        <ListRow
          leading={<Icon name="json" color={colors.primary} />}
          title={t('Data backup (.json)')}
          subtitle={t('All your data; restores here or on the web')}
          onPress={() => exportWithPrompt(db, 'backup')}
        />
        <View style={styles.tagRow}>
          <View style={[styles.tag, { backgroundColor: `${colors.primary}1F` }]}>
            <Icon name="download" size={14} color={colors.primary} />
            <Text variant="caption" tone="primary" style={styles.tagText}>
              {t('Needed to restore with Import')}
            </Text>
          </View>
        </View>
        {REPORTS.map((r) => (
          <ListRow
            key={r.format}
            divider
            leading={<Icon name={r.icon} color={colors.primary} />}
            title={t(r.title)}
            subtitle={t(r.subtitle)}
            onPress={() => exportWithPrompt(db, r.format)}
          />
        ))}
      </Card>
      <Text variant="caption" tone="muted">
        {t("Reports are for reading and sharing. They can't be imported back; use a data backup for that.")}
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  tagRow: {
    flexDirection: 'row',
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.md,
    marginTop: -Spacing.xs,
  },
  tag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 4,
    borderRadius: Radius.pill,
  },
  tagText: {
    fontWeight: '700',
  },
});
