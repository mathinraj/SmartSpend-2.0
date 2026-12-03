import { Stack } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { BetaBadge } from '@/components/sms/beta-badge';
import { SmsReviewCard } from '@/components/sms/sms-review-card';
import { Button, IconButton } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Screen } from '@/components/ui/screen';
import { Text } from '@/components/ui/text';
import { Spacing } from '@/constants/theme';
import { listAccounts } from '@/db/accounts';
import { listCategories } from '@/db/categories';
import { useDbQuery } from '@/hooks/use-db-query';
import { useSettings } from '@/hooks/use-settings';
import { useT } from '@/i18n';
import { showDialog } from '@/lib/dialog';
import { track } from '@/lib/analytics';
import { bucket } from '@/lib/analytics-core';
import { addAllReady, loadSmsReview } from '@/lib/sms/review';
import { scanSmsInbox } from '@/lib/sms/scan';
import { router } from '@/lib/router';

/** Bank messages waiting to become transactions. Opened from Home, Settings, and the "new bank transaction" notification. */
export default function SmsReviewScreen() {
  const t = useT();
  const db = useSQLiteContext();
  const settings = useSettings();
  const items = useDbQuery(loadSmsReview, ['sms_messages', 'accounts', 'categories', 'subcategories', 'sms_account_hints', 'merchant_categories', 'transactions']);
  const accounts = useDbQuery(listAccounts, ['accounts']);
  const expenseCategories = useDbQuery(listCategories, ['categories', 'subcategories'], 'expense');
  const incomeCategories = useDbQuery(listCategories, ['categories', 'subcategories'], 'income');
  const [adding, setAdding] = useState(false);
  const [scanning, setScanning] = useState(false);

  if (!settings || !items || !accounts || !expenseCategories || !incomeCategories) return null;

  if (!settings.smsImportEnabled) {
    return (
      <Screen variant="stack">
        <EmptyState
          emoji="✉️"
          title={t('SMS import is off')}
          message={t('Turn it on to add transactions from your bank messages.')}
          actions={<Button label={t('Set up SMS import')} onPress={() => router.replace('/sms/settings')} />}
        />
      </Screen>
    );
  }

  const ready = items.filter((i) => i.message.status === 'pending' && i.suggestion.ready);
  const waiting = items.filter((i) => i.message.status === 'pending').length;

  async function addAll() {
    setAdding(true);
    try {
      await addAllReady(db, items!);
      track('sms_review_action', { action: 'added_all', count: bucket(ready.length) });
    } catch (error) {
      showDialog(t('Some items could not be added'), error instanceof Error ? error.message : String(error));
    } finally {
      setAdding(false);
    }
  }

  async function checkNow() {
    setScanning(true);
    try {
      await scanSmsInbox(db);
    } finally {
      setScanning(false);
    }
  }

  return (
    <Screen variant="stack">
      <Stack.Screen
        options={{
          headerRight: () => <IconButton icon="settings" accessibilityLabel={t('SMS import settings')} onPress={() => router.push('/sms/settings')} />,
        }}
      />
      <View style={styles.heading}>
        <Text variant="caption" tone="secondary" style={styles.flex}>
          {waiting === 0 ? t('Nothing waiting') : t('{count} waiting for you', { count: waiting })}
        </Text>
        <BetaBadge />
      </View>

      {ready.length > 1 ? (
        <Button label={adding ? t('Adding…') : t('Add all ready ({count})', { count: ready.length })} icon="check" disabled={adding} onPress={addAll} />
      ) : null}

      {items.length === 0 ? (
        <EmptyState
          emoji="✅"
          title={t('All caught up')}
          message={t("New bank messages show up here. You'll get a notification when one arrives.")}
          actions={<Button label={scanning ? t('Checking…') : t('Check messages now')} variant="secondary" disabled={scanning} onPress={checkNow} />}
        />
      ) : (
        items.map((item) => (
          <SmsReviewCard
            key={item.message.id}
            item={item}
            accounts={accounts}
            expenseCategories={expenseCategories}
            incomeCategories={incomeCategories}
            settings={settings}
          />
        ))
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  heading: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  flex: {
    flex: 1,
  },
});
