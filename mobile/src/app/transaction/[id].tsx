import { useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Screen } from '@/components/ui/screen';
import { Text } from '@/components/ui/text';
import { Radius, Spacing } from '@/constants/theme';
import { deleteTransaction, getTransaction } from '@/db/transactions';
import { useDbQuery } from '@/hooks/use-db-query';
import { useSettings } from '@/hooks/use-settings';
import { useTheme } from '@/hooks/use-theme';
import { translateBuiltIn, tKey, useT } from '@/i18n';
import { showDialog } from '@/lib/dialog';
import { formatCurrency, formatLongDate, formatTime } from '@/lib/format';
import { router } from '@/lib/router';

const TYPE_LABELS = { expense: tKey('Expense'), income: tKey('Income'), transfer: tKey('Transfer') } as const;
const SOURCE_LABELS = { manual: null, sms: tKey('Captured from SMS'), import: tKey('Imported') } as const;

export default function TransactionDetailScreen() {
  const t = useT();
  const { id } = useLocalSearchParams<{ id: string }>();
  const db = useSQLiteContext();
  const colors = useTheme();
  const settings = useSettings();
  const transaction = useDbQuery(getTransaction, ['transactions', 'accounts', 'categories', 'subcategories'], id);

  if (transaction === undefined) return null;
  if (transaction === null) {
    return (
      <Screen variant="stack">
        <EmptyState emoji="🔍" title={t('Transaction not found')} message={t('It may have been deleted.')} />
      </Screen>
    );
  }

  const currency = settings?.currency ?? 'INR';
  const isTransfer = transaction.type === 'transfer';
  const emoji = isTransfer ? '🔁' : (transaction.categoryIcon ?? '📦');
  const tint = isTransfer ? colors.info : (transaction.categoryColor ?? colors.textMuted);
  const sign = transaction.type === 'income' ? '+' : transaction.type === 'expense' ? '−' : '';
  const categoryName = transaction.categoryName && translateBuiltIn(transaction.categoryName);
  const category = transaction.subcategoryName ? `${categoryName} › ${translateBuiltIn(transaction.subcategoryName)}` : categoryName;

  function confirmDelete() {
    showDialog(t('Delete transaction?'), t('The account balance will be adjusted back.'), [
      { text: t('Cancel'), style: 'cancel' },
      {
        text: t('Delete'),
        style: 'destructive',
        onPress: () => {
          router.back();
          deleteTransaction(db, id);
        },
      },
    ]);
  }

  return (
    <Screen variant="stack">
      <Card style={styles.hero}>
        <View style={[styles.emojiBadge, { backgroundColor: `${tint}26` }]}>
          <Text style={styles.emoji}>{emoji}</Text>
        </View>
        <Text
          variant="display"
          tone={transaction.type === 'income' ? 'success' : 'default'}
          numeric
          numberOfLines={1}
          adjustsFontSizeToFit>
          {sign}
          {formatCurrency(transaction.amount, currency)}
        </Text>
        <Text variant="bodyStrong" tone="secondary">
          {transaction.note || category || t(TYPE_LABELS[transaction.type])}
        </Text>
      </Card>

      <Card flush>
        <DetailRow label={t('Type')} value={t(TYPE_LABELS[transaction.type])} first />
        {isTransfer ? (
          <>
            <DetailRow label={t('From')} value={transaction.fromAccountName ?? t('Deleted account')} />
            <DetailRow label={t('To')} value={transaction.toAccountName ?? t('Deleted account')} />
          </>
        ) : (
          <>
            <DetailRow label={t('Category')} value={category ?? t('Uncategorized')} />
            <DetailRow label={t('Account')} value={transaction.accountName ?? t('Deleted account')} />
          </>
        )}
        {transaction.isSplit && transaction.splitAmount ? (
          <>
            <DetailRow label={t('Others owe')} value={formatCurrency(transaction.splitAmount, currency)} />
            <DetailRow label={t('Your share')} value={formatCurrency(transaction.amount - transaction.splitAmount, currency)} />
            <DetailRow
              label={t('Taken from account')}
              value={formatCurrency(transaction.deductMyShare ? transaction.amount - transaction.splitAmount : transaction.amount, currency)}
            />
          </>
        ) : null}
        <DetailRow label={t('Date')} value={formatLongDate(transaction.date)} />
        {transaction.time ? <DetailRow label={t('Time')} value={formatTime(transaction.time)} /> : null}
        {transaction.note ? <DetailRow label={t('Note')} value={transaction.note} /> : null}
        {transaction.paymentApp ? <DetailRow label={t('Paid with')} value={transaction.paymentApp} /> : null}
        {SOURCE_LABELS[transaction.source] ? <DetailRow label={t('Source')} value={t(SOURCE_LABELS[transaction.source]!)} /> : null}
      </Card>

      <View style={styles.actions}>
        <Button label={t('Edit')} icon="edit" onPress={() => router.push(`/transaction/edit/${transaction.id}`)} />
        <Button label={t('Delete')} icon="delete" variant="destructive" onPress={confirmDelete} />
      </View>
    </Screen>
  );
}

function DetailRow({ label, value, first }: { label: string; value: string; first?: boolean }) {
  const colors = useTheme();
  return (
    <View
      style={[
        styles.detailRow,
        !first && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
      ]}>
      <Text tone="secondary">{label}</Text>
      <Text variant="bodyStrong" style={styles.detailValue}>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: {
    alignItems: 'center',
    gap: Spacing.sm,
    paddingVertical: Spacing.xl,
  },
  emojiBadge: {
    width: 64,
    height: 64,
    borderRadius: Radius.lg,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
  },
  emoji: {
    fontSize: 32,
    lineHeight: 40,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: Spacing.lg,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
  },
  detailValue: {
    flex: 1,
    textAlign: 'right',
  },
  actions: {
    gap: Spacing.sm,
  },
});
