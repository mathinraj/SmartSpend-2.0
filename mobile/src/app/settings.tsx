import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { ActivityIndicator, Image, Linking, Share, StyleSheet, View } from 'react-native';

import { ProfileAvatar } from '@/components/profile-avatar';
import { BetaBadge } from '@/components/sms/beta-badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Icon } from '@/components/ui/icon';
import { ListRow } from '@/components/ui/list-row';
import { Screen } from '@/components/ui/screen';
import { SectionHeader } from '@/components/ui/section-header';
import { SwitchRow } from '@/components/ui/switch-row';
import { Text } from '@/components/ui/text';
import { getCurrency } from '@/constants/currencies';
import { CONTRIBUTE_URL, DEVELOPER } from '@/constants/developer';
import { Radius, Spacing } from '@/constants/theme';
import { resetAllData } from '@/db/reset';
import { hasSampleData } from '@/db/sample-data';
import { countPendingSms } from '@/db/sms';
import { getSyncState } from '@/db/sync';
import { useDbQuery } from '@/hooks/use-db-query';
import { useSettings } from '@/hooks/use-settings';
import { useTheme } from '@/hooks/use-theme';
import { LANGUAGES, t, tKey, useT } from '@/i18n';
import { analyticsAvailable, analyticsIdentity, setAnalyticsConsent, track, useAnalyticsChoice } from '@/lib/analytics';
import { exportWithPrompt, importBackupWithPrompt } from '@/lib/backup-actions';
import { showDialog } from '@/lib/dialog';
import { disconnectDrive, useSyncStatus } from '@/lib/drive-sync';
import { addDays, formatShortDate, toDateKey } from '@/lib/format';
import { EMPTY_HISTORY_FILTERS, setHistoryFilters } from '@/lib/history-filters';
import { clearPin } from '@/lib/lock';
import { smsImportAvailable } from '@/lib/sms/scan';
import { deleteProfilePhoto } from '@/lib/profile-photo';
import { describeSync, formatSyncTime } from '@/lib/sync-status';
import { PLAY_BUILD, PLAY_STORE_URL } from '@/lib/distribution';
import { checkForUpdatesWithDialog, downloadUpdate } from '@/lib/update-prompts';
import { APP_VERSION, RELEASES_PAGE, useUpdateState, type UpdateState } from '@/lib/updates';

const THEME_LABELS = { system: tKey('System'), light: tKey('Light'), dark: tKey('Dark') } as const;
const APP_ICON = require('@/assets/images/app-icon-small.png');
const WEB_APP_HOST = 'spendtrak.vercel.app';
const WEB_APP_URL = `https://${WEB_APP_HOST}`;
const PRIVACY_URL = `${WEB_APP_URL}/privacy`;

function lastBackupText(date: string | null): string {
  if (!date) return t('never backed up');
  const today = new Date();
  if (date === toDateKey(today)) return t('last backup today');
  if (date === toDateKey(addDays(today, -1))) return t('last backup yesterday');
  return t('last backup {date}', { date: formatShortDate(date) });
}

export default function SettingsScreen() {
  const db = useSQLiteContext();
  const colors = useTheme();
  const t = useT();
  const settings = useSettings();
  const sampleLoaded = useDbQuery(hasSampleData, ['accounts']);
  const analytics = useAnalyticsChoice();
  const syncState = useDbQuery(getSyncState, ['sync_state']);
  const smsPending = useDbQuery(countPendingSms, ['sms_messages']);
  const syncStatus = useSyncStatus();
  const currency = settings ? getCurrency(settings.currency) : undefined;
  const drive = syncState?.account ? describeSync(syncState, syncStatus) : null;
  const update = useUpdateState();

  function confirmReset() {
    showDialog(
      t('Reset everything?'),
      t('This deletes all accounts, transactions, categories, planned payments, splits, settings, and the app lock PIN on this phone. It can’t be undone.'),
      [
        { text: t('Cancel'), style: 'cancel' },
        { text: t('Export backup'), onPress: () => exportWithPrompt(db, 'backup') },
        {
          text: t('Reset'),
          style: 'destructive',
          onPress: () =>
            showDialog(t('Delete everything now?'), t('You’ll go back to the first-run setup.'), [
              { text: t('Cancel'), style: 'cancel' },
              { text: t('Delete everything'), style: 'destructive', onPress: resetEverything },
            ]),
        },
      ]
    );
  }

  function confirmOpenWeb() {
    showDialog(
      t('SpendTrak on the web'),
      t(
        'Use SpendTrak in any browser at {host}, on your computer or phone. To see the same data there, turn on Google Drive sync here and on the web with the same Google account.',
        { host: WEB_APP_HOST }
      ),
      [
        { text: t('Cancel'), style: 'cancel' },
        {
          text: t('Open website'),
          onPress: () =>
            Linking.openURL(WEB_APP_URL).catch(() =>
              showDialog(t('Couldn’t open the browser'), t('Visit {host} in your browser.', { host: WEB_APP_HOST }))
            ),
        },
      ],
      { icon: 'globe' }
    );
  }

  async function resetEverything() {
    try {
      await clearPin();
      await disconnectDrive(db);
      setHistoryFilters(EMPTY_HISTORY_FILTERS);
      deleteProfilePhoto(settings?.profilePhotoUri ?? null);
      await resetAllData(db);
    } catch (error) {
      showDialog(t('Reset failed'), error instanceof Error ? error.message : String(error));
    }
  }

  return (
    <Screen variant="stack">
      <SectionHeader title={t('Preferences')} />
      <Card flush>
        <ListRow
          leading={<ProfileAvatar size={28} photoUri={settings?.profilePhotoUri} avatarId={settings?.avatarId} fallbackUri={syncState?.account?.photo} />}
          title={t('Name')}
          subtitle={settings?.profileName ?? t('Not set')}
          onPress={() => router.push('/profile')}
        />
        <ListRow
          divider
          leading={<Icon name="currency" color={colors.primary} />}
          title={t('Currency')}
          subtitle={currency ? `${currency.flag}  ${currency.name} (${currency.symbol})` : undefined}
          onPress={() => router.push('/currency')}
        />
        <ListRow
          divider
          leading={<Icon name="globe" color={colors.primary} />}
          title={t('Language')}
          subtitle={settings?.language === 'system' || !settings ? t('System default') : LANGUAGES.find((l) => l.code === settings.language)?.native}
          onPress={() => router.push('/language')}
        />
        <ListRow
          divider
          leading={<Icon name="palette" color={colors.primary} />}
          title={t('Customize')}
          subtitle={
            settings ? `${t('{theme} theme', { theme: t(THEME_LABELS[settings.theme]) })} · ${t('Home, balances, defaults')}` : undefined
          }
          onPress={() => router.push('/customize')}
        />
        <ListRow
          divider
          leading={<Icon name="category" color={colors.primary} />}
          title={t('Categories')}
          subtitle={t('Add, edit, and reorder')}
          onPress={() => router.push('/categories')}
        />
      </Card>

      <SectionHeader title={t('Tools')} />
      <Card flush>
        <ListRow
          leading={<Icon name="target" color={colors.primary} />}
          title={t('Budgets')}
          subtitle={t('Monthly limits for all spending or a category')}
          onPress={() => router.push('/budgets')}
        />
        <ListRow
          divider
          leading={<Icon name="repeat" color={colors.primary} />}
          title={t('Planned payments')}
          subtitle={t('Subscriptions, EMIs, and bills')}
          onPress={() => router.push('/planned')}
        />
        <ListRow
          divider
          leading={<Icon name="people" color={colors.primary} />}
          title={t('Split money')}
          subtitle={t('Who owes whom')}
          onPress={() => router.push('/splits')}
        />
        {smsImportAvailable ? (
          <ListRow
            divider
            leading={<Icon name="sms" color={colors.primary} />}
            title={t('Bank SMS import')}
            subtitle={
              settings?.smsImportEnabled
                ? smsPending
                  ? t('On · {count} to review', { count: smsPending })
                  : t('On')
                : t('Add transactions from bank messages')
            }
            trailing={<BetaBadge />}
            onPress={() => router.push(settings?.smsImportEnabled ? '/sms' : '/sms/settings')}
          />
        ) : null}
      </Card>

      <SectionHeader title={t('Security & reminders')} />
      <Card flush>
        <ListRow
          leading={<Icon name="lock" color={colors.primary} />}
          title={t('App lock')}
          subtitle={settings?.lockEnabled ? `${t('On')} · ${settings.lockType === 'password' ? t('Password') : 'PIN'}` : t('Off')}
          onPress={() => router.push('/security')}
        />
        <ListRow
          divider
          leading={<Icon name="bell" color={colors.primary} />}
          title={t('Reminders')}
          subtitle={
            [
              settings?.reminders.some((r) => r.enabled)
                ? t('{count} custom', { count: settings.reminders.filter((r) => r.enabled).length })
                : null,
              settings?.dueReminders ? t('Payment due') : null,
              settings?.backupReminder ? t('Backup') : null,
              settings?.monthlySummary ? t('Monthly summary') : null,
            ]
              .filter(Boolean)
              .join(' · ') || t('Off')
          }
          onPress={() => router.push('/reminders')}
        />
        {analyticsAvailable ? (
          <SwitchRow
            divider
            leading={<Icon name="chart" color={colors.primary} />}
            title={t('Share usage and crash reports')}
            subtitle={`${t('Which features are used, rough counts, and what went wrong if the app crashes. Never amounts, names, notes or messages.')}${
              analytics === 'granted' ? `\n${t('Anonymous ID: {id}', { id: analyticsIdentity().id })}` : ''
            }`}
            value={analytics === 'granted'}
            onValueChange={(on) => setAnalyticsConsent(on, 'settings')}
          />
        ) : null}
      </Card>

      <SectionHeader title={t('Backup')} />
      <Card flush>
        <ListRow
          leading={<Icon name={drive ? drive.icon : 'cloud'} color={colors.primary} />}
          title="Google Drive"
          subtitle={drive ? `${drive.title} · ${syncState?.account?.email}` : t('Back up and sync with the web app')}
          onPress={() => router.push('/drive')}
        />
        <ListRow
          divider
          leading={<Icon name="upload" color={colors.primary} />}
          title={t('Export')}
          subtitle={`${t('Data backup, Excel, PDF, or CSV')} · ${lastBackupText(settings?.lastBackupAt ?? null)}`}
          onPress={() => router.push('/export')}
        />
        <ListRow
          divider
          leading={<Icon name="download" color={colors.primary} />}
          title={t('Import')}
          subtitle={t('Restore from a data backup (.json) file')}
          onPress={() => importBackupWithPrompt(db)}
        />
      </Card>

      <SectionHeader title={t('Data')} />
      <Card flush>
        <ListRow
          leading={<Icon name="science" color={colors.primary} />}
          title={t('Experimental features')}
          subtitle={sampleLoaded ? t('Sample data loaded · features in testing') : t('Sample data and features in testing')}
          onPress={() => router.push('/experimental')}
        />
        <ListRow
          divider
          leading={<Icon name="delete" color={colors.danger} />}
          title={t('Reset everything')}
          subtitle={t('Delete all data on this phone and start over')}
          onPress={confirmReset}
        />
      </Card>

      <SectionHeader title={t('About')} />
      <Card style={styles.appCard}>
        <Image source={APP_ICON} style={styles.appIcon} accessibilityIgnoresInvertColors />
        <View style={styles.flex}>
          <Text variant="heading">SpendTrak</Text>
          <Text variant="caption" tone="secondary">
            {t('Version {version} · Private, offline expense tracker', { version: APP_VERSION })}
          </Text>
        </View>
      </Card>
      {update.phase === 'available' ? (
        <Card style={[styles.updateCard, { borderColor: colors.primary }]}>
          <View style={styles.updateHeader}>
            <View style={[styles.updateIcon, { backgroundColor: `${colors.primary}1F` }]}>
              <Icon name="systemUpdate" color={colors.primary} />
            </View>
            <View style={styles.flex}>
              <Text variant="bodyStrong">{t('Version {version} is available', { version: update.update.version })}</Text>
              {update.update.note ? (
                <Text variant="caption" tone="secondary" numberOfLines={3}>
                  {update.update.note}
                </Text>
              ) : null}
            </View>
          </View>
          <View style={styles.updateButtons}>
            <View style={styles.flex}>
              <Button
                label={update.update.apk ? t('Download · {size} MB', { size: update.update.apk.sizeMb }) : t('Download')}
                icon="download"
                onPress={() => downloadUpdate(update.update)}
              />
            </View>
            <Button label={t("What's new")} variant="secondary" onPress={() => void Linking.openURL(update.update.pageUrl)} />
          </View>
        </Card>
      ) : null}
      <Card flush>
        {PLAY_BUILD ? (
          <ListRow
            leading={<Icon name="systemUpdate" color={colors.primary} />}
            title={t('SpendTrak on Google Play')}
            subtitle={t('Version {version} · updates, ratings and reviews', { version: APP_VERSION })}
            trailing={<Icon name="openInNew" size={20} color={colors.textMuted} />}
            onPress={() => void Linking.openURL(PLAY_STORE_URL)}
          />
        ) : (
          <ListRow
            leading={<Icon name="systemUpdate" color={colors.primary} />}
            title={t('Check for updates')}
            subtitle={updateSubtitle(update)}
            trailing={update.phase === 'checking' ? <ActivityIndicator color={colors.primary} /> : undefined}
            onPress={update.phase === 'checking' ? undefined : checkForUpdatesWithDialog}
          />
        )}
        <ListRow
          divider
          leading={<Icon name="share" color={colors.primary} />}
          title={t('Share SpendTrak')}
          subtitle={t('Tell a friend about it')}
          onPress={shareApp}
        />
        <ListRow
          divider
          leading={<Image source={DEVELOPER.photo} style={styles.devPhoto} accessibilityIgnoresInvertColors />}
          title={t('Meet the developer')}
          subtitle={`${DEVELOPER.name} · ${t('other apps and links')}`}
          onPress={() => router.push('/developer')}
        />
        {PLAY_BUILD ? null : (
          <ListRow
            divider
            leading={<Icon name="coffee" color="#F59E0B" />}
            title={t('Contribute')}
            subtitle={t('Help keep SpendTrak free and ad-free')}
            trailing={<Icon name="openInNew" size={20} color={colors.textMuted} />}
            onPress={() => void Linking.openURL(CONTRIBUTE_URL)}
          />
        )}
        <ListRow
          divider
          leading={<Icon name="globe" color={colors.primary} />}
          title={t('Use on the web')}
          subtitle={WEB_APP_HOST}
          trailing={<Icon name="openInNew" size={20} color={colors.textMuted} />}
          onPress={confirmOpenWeb}
        />
        <ListRow
          divider
          leading={<Icon name="lock" color={colors.primary} />}
          title={t('Privacy policy')}
          subtitle={t("What stays on your phone and what's sent")}
          trailing={<Icon name="openInNew" size={20} color={colors.textMuted} />}
          onPress={() => void Linking.openURL(PRIVACY_URL)}
        />
        <ListRow
          divider
          leading={<Icon name="feedback" color={colors.primary} />}
          title={t('Send feedback')}
          subtitle={t('Report a bug or suggest a feature')}
          onPress={() => router.push('/feedback')}
        />
      </Card>
    </Screen>
  );
}

async function shareApp() {
  const pitch = t('I track my spending with SpendTrak: no login, no ads, and my data stays on my phone.');
  const message = `${pitch}\n\nAndroid: ${PLAY_BUILD ? PLAY_STORE_URL : RELEASES_PAGE}\nWeb: ${WEB_APP_URL}`;
  const result = await Share.share({ message }, { dialogTitle: t('Share SpendTrak') });
  if (result.action === Share.sharedAction) track('app_shared');
}

function updateSubtitle(update: UpdateState): string {
  switch (update.phase) {
    case 'checking':
      return t('Checking…');
    case 'current':
      return t("You're on the latest version · checked {time}", { time: formatSyncTime(new Date(update.checkedAt).toISOString()) });
    case 'available':
      return t('Version {version} is ready to download', { version: update.update.version });
    case 'error':
      return update.message;
    case 'idle':
      return t('You have version {version}', { version: APP_VERSION });
  }
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  appCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  appIcon: {
    width: 52,
    height: 52,
    borderRadius: 14,
  },
  updateCard: {
    borderWidth: 1.5,
    gap: Spacing.md,
  },
  updateHeader: {
    flexDirection: 'row',
    gap: Spacing.md,
  },
  updateIcon: {
    width: 40,
    height: 40,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  updateButtons: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  devPhoto: {
    width: 28,
    height: 28,
    borderRadius: 14,
  },
});
