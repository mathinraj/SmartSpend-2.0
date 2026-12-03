import { useSQLiteContext } from 'expo-sqlite';
import { StyleSheet, View } from 'react-native';

import { BetaBadge } from '@/components/sms/beta-badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Icon } from '@/components/ui/icon';
import { ListRow } from '@/components/ui/list-row';
import { Screen } from '@/components/ui/screen';
import { SectionHeader } from '@/components/ui/section-header';
import { SwitchRow } from '@/components/ui/switch-row';
import { Text } from '@/components/ui/text';
import { Spacing } from '@/constants/theme';
import { hasSampleData, removeSampleData } from '@/db/sample-data';
import { useDbQuery } from '@/hooks/use-db-query';
import { useSettings } from '@/hooks/use-settings';
import { useTheme } from '@/hooks/use-theme';
import { useT } from '@/i18n';
import { analyticsAvailable, analyticsIdentity, loadSample, setAnalyticsConsent, track, useAnalyticsChoice } from '@/lib/analytics';
import { showDialog } from '@/lib/dialog';
import { smsImportAvailable } from '@/lib/sms/scan';
import { router } from '@/lib/router';

/** Optional extras and features still being tested, kept out of the main Settings list. */
export default function ExperimentalScreen() {
  const db = useSQLiteContext();
  const colors = useTheme();
  const t = useT();
  const settings = useSettings();
  const sampleLoaded = useDbQuery(hasSampleData, ['accounts']);
  const analytics = useAnalyticsChoice();

  function confirmRemoveSample() {
    showDialog(
      t('Remove sample data?'),
      t('The demo accounts, transactions, planned payments, and split entries will be deleted. Your own data stays.'),
      [
        { text: t('Cancel'), style: 'cancel' },
        {
          text: t('Remove'),
          style: 'destructive',
          onPress: () => {
            track('sample_data', { action: 'removed' });
            void removeSampleData(db);
          },
        },
      ]
    );
  }

  return (
    <Screen variant="stack">
      <SectionHeader title={t('Sample data')} />
      <Card style={styles.card}>
        <View style={styles.row}>
          <Icon name="sparkles" color={colors.primary} />
          <Text variant="bodyStrong" style={styles.flex}>
            {sampleLoaded ? t('Sample data is loaded') : t('Explore with sample data')}
          </Text>
        </View>
        <Text variant="caption" tone="secondary">
          {t(
            'Demo bank accounts, a credit card, transactions, planned payments, and split expenses, so you can try every screen. They sit alongside your own data, never sync to Google Drive, and can be removed in one tap.'
          )}
        </Text>
        {sampleLoaded ? (
          <Button label={t('Remove sample data')} icon="delete" variant="secondary" size="small" onPress={confirmRemoveSample} />
        ) : (
          <Button label={t('Load sample data')} icon="sparkles" size="small" onPress={() => loadSample(db, 'experimental')} />
        )}
      </Card>

      {smsImportAvailable ? (
        <>
          <SectionHeader title={t('In testing')} />
          <Card flush>
            <ListRow
              leading={<Icon name="sms" color={colors.primary} />}
              title={t('Bank SMS import')}
              subtitle={settings?.smsImportEnabled ? t('On') : t('Add transactions from bank messages')}
              trailing={<BetaBadge />}
              onPress={() => router.push(settings?.smsImportEnabled ? '/sms' : '/sms/settings')}
            />
          </Card>
        </>
      ) : null}

      {analyticsAvailable ? (
        <>
          <SectionHeader title={t('Help improve SpendTrak')} />
          <Card flush>
            <SwitchRow
              leading={<Icon name="chart" color={colors.primary} />}
              title={t('Share usage and crash reports')}
              subtitle={`${t('Which features are used, rough counts, and what went wrong if the app crashes. Never amounts, names, notes or messages.')}${
                analytics === 'granted' ? `\n${t('Anonymous ID: {id}', { id: analyticsIdentity().id })}` : ''
              }`}
              value={analytics === 'granted'}
              onValueChange={(on) => setAnalyticsConsent(on, 'settings')}
            />
          </Card>
        </>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: Spacing.sm,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  flex: {
    flex: 1,
  },
});
