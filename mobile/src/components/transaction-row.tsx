import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { Avatar, ListRow } from '@/components/ui/list-row';
import { Text } from '@/components/ui/text';
import { translateBuiltIn, useT } from '@/i18n';
import { formatCurrency } from '@/lib/format';
import type { TransactionListItem } from '@/types/models';
import { router } from '@/lib/router';

export interface TransactionRowProps {
  transaction: TransactionListItem;
  currency: string;
  divider?: boolean;
  /** Caption under the amount, e.g. the account's running balance. */
  balance?: string;
}

export function TransactionRow({ transaction: tx, currency, divider, balance }: TransactionRowProps) {
  const t = useT();
  const open = () => router.push(`/transaction/${tx.id}`);

  if (tx.type === 'transfer') {
    return (
      <ListRow
        divider={divider}
        onPress={open}
        leading={<Avatar emoji="🔁" color="#74B9FF" />}
        title={tx.note || t('Transfer')}
        subtitle={`${tx.fromAccountName ?? t('Deleted account')} → ${tx.toAccountName ?? t('Deleted account')}`}
        trailing={
          <Trailing balance={balance}>
            <Text variant="bodyStrong" tone="secondary" numeric>
              {formatCurrency(tx.amount, currency)}
            </Text>
          </Trailing>
        }
      />
    );
  }

  const isIncome = tx.type === 'income';
  const category = translateBuiltIn(tx.subcategoryName ?? tx.categoryName) || null;
  const account = tx.accountName ?? (tx.accountId ? t('Deleted account') : null);

  return (
    <ListRow
      divider={divider}
      onPress={open}
      leading={<Avatar emoji={tx.categoryIcon ?? '📦'} color={tx.categoryColor ?? '#B2BEC3'} />}
      title={tx.note || category || (isIncome ? t('Income') : t('Expense'))}
      subtitle={[tx.note ? category : null, account].filter(Boolean).join(' · ')}
      trailing={
        <Trailing balance={balance}>
          <Text variant="bodyStrong" tone={isIncome ? 'success' : 'default'} numeric>
            {isIncome ? '+' : '−'}
            {formatCurrency(tx.amount, currency)}
          </Text>
        </Trailing>
      }
    />
  );
}

function Trailing({ balance, children }: { balance?: string; children: ReactNode }) {
  if (!balance) return children;
  return (
    <View style={styles.trailing}>
      {children}
      <Text variant="caption" tone="secondary" numeric numberOfLines={1}>
        {balance}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  trailing: {
    alignItems: 'flex-end',
    gap: 2,
    maxWidth: '50%',
  },
});
