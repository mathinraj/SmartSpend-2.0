import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Icon } from '@/components/ui/icon';
import { ListRow } from '@/components/ui/list-row';
import { Text } from '@/components/ui/text';
import { Radius, Spacing, contentWidth } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useT } from '@/i18n';
import { track } from '@/lib/analytics';
import { showDialog } from '@/lib/dialog';
import { connectDrive, currentSyncStatus, waitForSync } from '@/lib/drive-sync';
import { formatShortDate, toDateKey } from '@/lib/format';
import {
  countOwnData,
  findBackupInFolder,
  findBackupOnPhone,
  finishRestored,
  pickBackupFile,
  restoreAndFinish,
  type FoundBackup,
} from '@/lib/restore';

type Source = 'phone' | 'folder' | 'file';

/**
 * Onboarding's "Restore your data" step. A backup left on this phone is offered straight away; the
 * Downloads backup folder, a single file or Google Drive can be chosen. Restoring ends onboarding.
 */
export function RestoreStep({ onSkip }: { onSkip: () => void }) {
  const db = useSQLiteContext();
  const colors = useTheme();
  const t = useT();
  const insets = useSafeAreaInsets();
  const [found, setFound] = useState<(FoundBackup & { source: Source }) | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    findBackupOnPhone(db).then((backup) => {
      if (active && backup) setFound({ ...backup, source: 'phone' });
    });
    return () => {
      active = false;
    };
  }, [db]);

  async function run(label: string, task: () => Promise<void>) {
    setBusy(label);
    try {
      await task();
    } catch (error) {
      showDialog(t('Couldn’t restore'), error instanceof Error ? error.message : String(error));
    } finally {
      setBusy(null);
    }
  }

  const pick = (source: 'folder' | 'file') =>
    run(t('Looking for your backup…'), async () => {
      const backup = source === 'folder' ? await findBackupInFolder() : await pickBackupFile();
      if (backup) setFound({ ...backup, source });
    });

  const restoreFound = () =>
    found && run(t('Restoring your data…'), () => restoreAndFinish(db, found, found.source));

  const restoreFromDrive = () =>
    run(t('Restoring from Google Drive…'), async () => {
      if (!(await connectDrive(db))) return;
      await waitForSync();
      if ((await countOwnData(db)) > 0) {
        track('onboarding_restored', { source: 'drive' });
        await finishRestored(db);
        return;
      }
      const status = currentSyncStatus();
      if (status.phase !== 'idle' && status.message) {
        showDialog(t('Couldn’t restore'), status.message);
      } else {
        showDialog(
          t('No SpendTrak data in this Google account'),
          t('Google Drive sync stays on, so what you add from now on is backed up there. You can change the account in Settings.'),
          undefined,
          { icon: 'cloud' }
        );
      }
    });

  const sourceLabel = found
    ? { phone: t('Found on this phone'), folder: t('Found in your backup folder'), file: t('From the file you chose') }[found.source]
    : '';
  const madeAt = found?.madeAt ? new Date(found.madeAt) : null;

  return (
    <View style={[styles.flex, { backgroundColor: colors.background }]}>
      <ScrollView
        contentContainerStyle={[styles.content, contentWidth, { paddingTop: insets.top + Spacing.xxl, paddingBottom: insets.bottom + Spacing.xl }]}
        showsVerticalScrollIndicator={false}>
        <Animated.View entering={FadeInDown.duration(400)} style={styles.hero}>
          <View style={[styles.heroIcon, { backgroundColor: `${colors.primary}1A` }]}>
            <Icon name="backup" size={40} color={colors.primary} />
          </View>
          <Text variant="title" style={styles.center}>
            {t('Restore your data')}
          </Text>
          <Text tone="secondary" style={styles.center}>
            {t('Used SpendTrak before? Bring back your accounts, transactions and settings from a backup.')}
          </Text>
        </Animated.View>

        {found ? (
          <Animated.View entering={FadeInDown.duration(400)}>
            <Card style={[styles.found, { borderColor: colors.primary }]}>
              <View style={styles.foundHeader}>
                <View style={[styles.foundIcon, { backgroundColor: `${colors.primary}1F` }]}>
                  <Icon name="history" color={colors.primary} />
                </View>
                <View style={styles.flex}>
                  <Text variant="bodyStrong">{t('Backup found')}</Text>
                  <Text variant="caption" tone="secondary">
                    {madeAt ? `${sourceLabel} · ${formatShortDate(toDateKey(madeAt))}, ${madeAt.toTimeString().slice(0, 5)}` : sourceLabel}
                  </Text>
                </View>
              </View>
              <Text tone="secondary">
                {`${found.accounts === 1 ? t('1 account') : t('{count} accounts', { count: found.accounts })} · ${
                  found.transactions === 1 ? t('1 transaction') : t('{count} transactions', { count: found.transactions })
                }`}
              </Text>
              <Button label={t('Restore')} icon="history" onPress={() => void restoreFound()} disabled={busy !== null} />
            </Card>
          </Animated.View>
        ) : null}

        <Animated.View entering={FadeInDown.delay(120).duration(400)}>
          <Card flush>
            <ListRow
              leading={<Icon name="cloud" color={colors.primary} />}
              title={t('Restore from Google Drive')}
              subtitle={t('Sign in with the Google account you synced with')}
              subtitleLines={2}
              onPress={() => void restoreFromDrive()}
            />
            <ListRow
              divider
              leading={<Icon name="folder" color={colors.primary} />}
              title={t('Find in your backup folder')}
              subtitle={t('Downloads/spendtrak-backup, where daily backups and exports are saved')}
              subtitleLines={2}
              onPress={() => void pick('folder')}
            />
            <ListRow
              divider
              leading={<Icon name="json" color={colors.primary} />}
              title={t('Choose a backup file')}
              subtitle={t('A .json data backup from this phone, another phone, or the web app')}
              subtitleLines={2}
              onPress={() => void pick('file')}
            />
          </Card>
        </Animated.View>

        <View style={styles.footer}>
          <Button label={t('Skip, I’m new to SpendTrak')} variant="secondary" onPress={onSkip} disabled={busy !== null} />
        </View>
      </ScrollView>

      {busy ? (
        <View style={[StyleSheet.absoluteFill, styles.busy, { backgroundColor: `${colors.background}E6` }]}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text variant="bodyStrong">{busy}</Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  center: {
    textAlign: 'center',
  },
  content: {
    flexGrow: 1,
    paddingHorizontal: Spacing.lg,
    gap: Spacing.lg,
    maxWidth: 520,
  },
  hero: {
    alignItems: 'center',
    gap: Spacing.sm,
    marginBottom: Spacing.sm,
  },
  heroIcon: {
    width: 88,
    height: 88,
    borderRadius: 44,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.md,
  },
  found: {
    borderWidth: 1.5,
    gap: Spacing.md,
  },
  foundHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  foundIcon: {
    width: 40,
    height: 40,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  footer: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  busy: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.md,
  },
});
