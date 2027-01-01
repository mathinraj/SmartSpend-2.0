import type { Href } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useRef, useState } from 'react';
import { ActivityIndicator, Image, Linking, Pressable, StyleSheet, View } from 'react-native';

import { ProfileAvatar } from '@/components/profile-avatar';
import { BetaBadge } from '@/components/sms/beta-badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Icon } from '@/components/ui/icon';
import { ListRow } from '@/components/ui/list-row';
import { Chip, ChipRow } from '@/components/ui/chip';
import { SearchField } from '@/components/ui/search-field';
import { Screen } from '@/components/ui/screen';
import { SectionHeader } from '@/components/ui/section-header';
import { Text } from '@/components/ui/text';
import { getCurrency } from '@/constants/currencies';
import { CONTRIBUTE_URL } from '@/constants/projects';
import { Radius, Spacing } from '@/constants/theme';
import { resetAllData } from '@/db/reset';
import { updateSettings } from '@/db/settings';
import { hasSampleData } from '@/db/sample-data';
import { countPendingSms } from '@/db/sms';
import { getSyncState } from '@/db/sync';
import { useDbQuery } from '@/hooks/use-db-query';
import { useSettings } from '@/hooks/use-settings';
import { useTheme } from '@/hooks/use-theme';
import { LANGUAGES, t, tKey, useT } from '@/i18n';
import { exportWithPrompt } from '@/lib/backup-actions';
import { showDialog } from '@/lib/dialog';
import { disconnectDrive, useSyncStatus } from '@/lib/drive-sync';
import { addDays, formatShortDate, toDateKey } from '@/lib/format';
import { EMPTY_HISTORY_FILTERS, setHistoryFilters } from '@/lib/history-filters';
import { openHomeCustomizer } from '@/lib/home-customizer';
import { clearPin } from '@/lib/lock';
import { autoCaptureOn, smsImportAvailable } from '@/lib/sms/scan';
import { deleteProfilePhoto } from '@/lib/profile-photo';
import { SETTINGS_INDEX, pickSuggestions, rememberSearch, searchSettings, type SettingsEntry } from '@/lib/settings-index';
import { describeSync, formatSyncTime } from '@/lib/sync-status';
import { PLAY_BUILD, PLAY_STORE_URL } from '@/lib/distribution';
import { checkForUpdatesWithDialog, downloadUpdate } from '@/lib/update-prompts';
import { shareApp, WEB_APP_HOST, WEB_APP_URL } from '@/lib/share-app';
import { analyticsAvailable, useAnalyticsChoice } from '@/lib/analytics';
import { APP_VERSION, useUpdateState, type UpdateState } from '@/lib/updates';
import { router } from '@/lib/router';

const THEME_LABELS = { system: tKey('System'), light: tKey('Light'), dark: tKey('Dark') } as const;
const APP_ICON = require('@/assets/images/app-icon-small.png');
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
  const analytics = useAnalyticsChoice();
  const sampleLoaded = useDbQuery(hasSampleData, ['accounts']);
  const syncState = useDbQuery(getSyncState, ['sync_state']);
  const smsPending = useDbQuery(countPendingSms, ['sms_messages']);
  const syncStatus = useSyncStatus();
  const currency = settings ? getCurrency(settings.currency) : undefined;
  const drive = syncState?.account ? describeSync(syncState, syncStatus) : null;
  const update = useUpdateState();
  const [query, setQuery] = useState('');
  const entries = SETTINGS_INDEX.filter((e) => (e.key !== 'updates' || !PLAY_BUILD) && (!['sms', 'autocat'].includes(e.key) || smsImportAvailable));
  const results = searchSettings(entries, query, t);
  // Picked once per visit, so the chips change from visit to visit but not while you look at them.
  const [suggestions] = useState(() => pickSuggestions(entries, 6));

  // Like Android's build number: 7 quick taps on the version ask for the developer PIN.
  const versionTaps = useRef({ count: 0, at: 0 });
  function tapVersion() {
    if (settings?.developerMode) return;
    const now = Date.now();
    const count = now - versionTaps.current.at < 1500 ? versionTaps.current.count + 1 : 1;
    versionTaps.current = { count: count >= 7 ? 0 : count, at: now };
    if (count >= 7) router.push('/dev-unlock');
  }

  function forgetSearch(recent: string) {
    showDialog(t('Remove “{search}”?', { search: recent }), t('It won’t show in your recent searches.'), [
      { text: t('Cancel'), style: 'cancel' },
      {
        text: t('Remove'),
        style: 'destructive',
        onPress: () =>
          void updateSettings(db, { recentSettingsSearches: (settings?.recentSettingsSearches ?? []).filter((r) => r !== recent) }),
      },
    ]);
  }

  function openEntry(entry: SettingsEntry) {
    if (query.trim() && settings) {
      void updateSettings(db, { recentSettingsSearches: rememberSearch(settings.recentSettingsSearches, query) });
    }
    if (entry.href) {
      router.push(entry.href as Href);
      return;
    }
    switch (entry.action) {
      case 'home':
        openHomeCustomizer();
        router.navigate('/');
        break;
      case 'reset':
        confirmReset();
        break;
      case 'share':
        void shareApp('settings');
        break;
      case 'updates':
        void checkForUpdatesWithDialog();
        break;
      case 'privacy':
        void Linking.openURL(PRIVACY_URL);
        break;
      case 'web':
        confirmOpenWeb();
        break;
    }
  }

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
      <SearchField value={query} onChangeText={setQuery} placeholder={t('Search settings')} />
      {query.trim() ? (
        results.length > 0 ? (
          <Card flush>
            {results.map((entry, i) => (
              <ListRow
                key={entry.key}
                divider={i > 0}
                leading={<Icon name={entry.icon} color={entry.key === 'reset' ? colors.danger : colors.primary} />}
                title={t(entry.title)}
                subtitle={t(entry.section)}
                onPress={() => openEntry(entry)}
              />
            ))}
          </Card>
        ) : (
          <Text tone="secondary" style={styles.noResults}>
            {t('No settings match “{query}”', { query: query.trim() })}
          </Text>
        )
      ) : (
        <>
          <ChipRow>
            {(settings?.recentSettingsSearches ?? []).map((recent) => (
              <Chip
                key={`recent-${recent}`}
                size="small"
                icon="history"
                label={recent}
                onPress={() => setQuery(recent)}
                onLongPress={() => forgetSearch(recent)}
              />
            ))}
            {suggestions.map((entry) => (
              <Chip key={entry.key} size="small" icon={entry.icon} label={t(entry.title)} onPress={() => openEntry(entry)} />
            ))}
          </ChipRow>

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
              leading={<Icon name="category" color={colors.primary} />}
              title={t('Categories')}
              subtitle={t('Add, edit, and reorder')}
              onPress={() => router.push('/categories')}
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
                leading={<Icon name="traky" color={colors.primary} />}
                title={t('Traky · Auto-capture')}
                subtitle={
                  settings && autoCaptureOn(settings)
                    ? smsPending
                      ? t('On · {count} to review', { count: smsPending })
                      : t('On')
                    : t('Add transactions from bank SMS and app notifications')
                }
                trailing={<BetaBadge />}
                onPress={() => router.push('/sms/settings')}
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
              leading={<Icon name="verified" color={colors.primary} />}
              title={t('Privacy')}
              subtitle={analyticsAvailable ? (analytics === 'granted' ? t('Usage and crash reports: on') : t('Usage and crash reports: off')) : t('Privacy policy')}
              onPress={() => router.push('/privacy')}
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
              leading={<Icon name="backup" color={colors.primary} />}
              title={t('Backup & restore')}
              subtitle={`${settings?.autoBackup === false ? t('Daily backup off') : t('Daily backup on')} · ${lastBackupText(settings?.lastBackupAt ?? null)}`}
              onPress={() => router.push('/backup')}
            />
          </Card>

          <SectionHeader title={t('Data')} />
          <Card flush>
            <ListRow
              leading={<Icon name="science" color={colors.primary} />}
              title={t('Experimental features')}
              subtitle={sampleLoaded ? t('Sample data loaded · features in testing') : t('Sample data, usage reports and features in testing')}
              onPress={() => router.push('/experimental')}
            />
            {settings?.developerMode ? (
              <ListRow
                divider
                leading={<Icon name="science" color={colors.primary} />}
                title={t('Developer options')}
                subtitle={t('Exports for fixing SpendTrak')}
                onPress={() => router.push('/dev-options')}
              />
            ) : null}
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
            <View style={[styles.flex, styles.appInfo]}>
              <Text variant="heading">SpendTrak</Text>
              <Pressable onPress={tapVersion} accessible={false}>
                <Text variant="caption" tone="secondary">
                  {t('Version {version} · Private, offline expense tracker', { version: APP_VERSION })}
                </Text>
              </Pressable>
              {!PLAY_BUILD && update.phase !== 'idle' && update.phase !== 'available' ? (
                <Text variant="caption" tone="muted">
                  {updateSubtitle(update)}
                </Text>
              ) : null}
              <View style={styles.appActions}>
                {PLAY_BUILD ? (
                  <Button
                    label={t('SpendTrak on Google Play')}
                    icon="openInNew"
                    size="small"
                    variant="secondary"
                    onPress={() => void Linking.openURL(PLAY_STORE_URL)}
                  />
                ) : update.phase === 'checking' ? (
                  <ActivityIndicator color={colors.primary} />
                ) : (
                  <Button label={t('Check for updates')} icon="systemUpdate" size="small" variant="secondary" onPress={checkForUpdatesWithDialog} />
                )}
              </View>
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
            <ListRow
              leading={<Icon name="feedback" color={colors.primary} />}
              title={t('Send feedback')}
              subtitle={t('Report a bug or suggest a feature')}
              onPress={() => router.push('/feedback')}
            />
            <ListRow
              divider
              leading={<Icon name="share" color={colors.primary} />}
              title={t('Share SpendTrak')}
              subtitle={t('Free, private and ad-free. Send it to a friend.')}
              onPress={() => void shareApp('settings')}
            />
            <ListRow
              divider
              leading={<Icon name="apps" color={colors.primary} />}
              title={t('More apps')}
              subtitle={t('Other free, privacy-first tools')}
              onPress={() => router.push('/more-apps')}
            />
          </Card>
          <View style={styles.footerLinks}>
            <FooterLink label={t('Privacy policy')} onPress={() => void Linking.openURL(PRIVACY_URL)} />
            <Text variant="caption" tone="muted">·</Text>
            <FooterLink label={t('App tour')} onPress={() => router.push('/tour')} />
            <Text variant="caption" tone="muted">·</Text>
            <FooterLink label={t('Use on the web')} onPress={confirmOpenWeb} />
            {PLAY_BUILD ? null : (
              <>
                <Text variant="caption" tone="muted">·</Text>
                <FooterLink label={t('Contribute')} onPress={() => void Linking.openURL(CONTRIBUTE_URL)} />
              </>
            )}
          </View>
        </>
      )}
    </Screen>
  );
}

function FooterLink({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="link" onPress={onPress} hitSlop={8} style={({ pressed }) => pressed && styles.pressed}>
      <Text variant="caption" tone="primary">
        {label}
      </Text>
    </Pressable>
  );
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
  appInfo: {
    gap: 2,
  },
  appActions: {
    flexDirection: 'row',
    marginTop: Spacing.sm,
  },
  footerLinks: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingVertical: Spacing.xs,
  },
  pressed: {
    opacity: 0.6,
  },
  noResults: {
    textAlign: 'center',
    paddingVertical: Spacing.xl,
  },
});
