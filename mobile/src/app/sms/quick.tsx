import { useIsFocused, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { SmsReviewCard } from '@/components/sms/sms-review-card';
import { TrakyAvatar } from '@/components/sms/traky';
import { Button, IconButton } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { Radius, Spacing, contentWidth } from '@/constants/theme';
import { listAccounts } from '@/db/accounts';
import { listCategories } from '@/db/categories';
import { useDbQuery } from '@/hooks/use-db-query';
import { useSettings } from '@/hooks/use-settings';
import { useTheme } from '@/hooks/use-theme';
import { useT } from '@/i18n';
import { router } from '@/lib/router';
import { loadQuickItem } from '@/lib/sms/review';
import { scanSmsInbox } from '@/lib/sms/scan';

/**
 * Tapping a bank SMS notification opens this sheet over whatever is on screen: the one transaction, ready
 * to add with its account and category, or Edit for the full form. It closes once the item is handled.
 */
export default function QuickAddSheet() {
  const t = useT();
  const db = useSQLiteContext();
  const colors = useTheme();
  const insets = useSafeAreaInsets();
  const { sender = '', body = '' } = useLocalSearchParams<{ sender?: string; body?: string }>();
  const settings = useSettings();
  const accounts = useDbQuery(listAccounts, ['accounts']);
  const expense = useDbQuery(listCategories, ['categories', 'subcategories'], 'expense');
  const income = useDbQuery(listCategories, ['categories', 'subcategories'], 'income');
  const item = useDbQuery(loadQuickItem, ['sms_messages', 'accounts', 'categories', 'subcategories', 'sms_account_hints', 'merchant_categories', 'transactions'], sender, body);
  const [scanned, setScanned] = useState(false);
  const [shown, setShown] = useState(false);

  // The app may have been closed when the SMS arrived, so read the inbox before looking for it.
  useEffect(() => {
    scanSmsInbox(db)
      .catch((error) => console.warn('SMS scan failed', error))
      .finally(() => setScanned(true));
  }, [db]);

  const close = () => (router.canGoBack() ? router.back() : router.replace('/'));
  if (item && !shown) setShown(true);
  // Added, ignored or merged: the sheet has done its job. Only while in front, so a full form opened from
  // Edit closes itself first.
  const focused = useIsFocused();
  useEffect(() => {
    if (focused && shown && item === null) close();
  }, [focused, shown, item]);

  const ready = item && accounts && expense && income && settings;
  return (
    <View style={styles.root}>
      <Pressable accessibilityRole="button" accessibilityLabel={t('Close')} style={[StyleSheet.absoluteFill, styles.backdrop]} onPress={close} />
      <View style={[styles.sheet, contentWidth, { backgroundColor: colors.background, paddingBottom: insets.bottom + Spacing.lg }]}>
        <View style={styles.header}>
          <TrakyAvatar />
          <Text variant="bodyStrong" style={styles.flex}>
            {t('New payment')}
          </Text>
          <IconButton icon="close" accessibilityLabel={t('Close')} onPress={close} />
        </View>
        {ready ? (
          <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
            <SmsReviewCard item={item} accounts={accounts} expenseCategories={expense} incomeCategories={income} settings={settings} onAdded={close} />
          </ScrollView>
        ) : scanned && item === null ? (
          <Text tone="secondary" style={styles.body}>
            {t('This payment isn’t waiting any more. It may already be added or ignored.')}
          </Text>
        ) : (
          <ActivityIndicator color={colors.primary} style={styles.body} />
        )}
        <Button label={t('Open Traky')} variant="secondary" size="small" onPress={() => router.replace('/bank')} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  // Dims the screen behind; an overlay, not a theme colour.
  backdrop: {
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
  },
  sheet: {
    maxHeight: '88%',
    borderTopLeftRadius: Radius.xl,
    borderTopRightRadius: Radius.xl,
    paddingTop: Spacing.lg,
    paddingHorizontal: Spacing.lg,
    gap: Spacing.md,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  flex: {
    flex: 1,
  },
  body: {
    paddingVertical: Spacing.sm,
  },
});
