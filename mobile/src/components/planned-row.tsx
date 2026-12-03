import type { SQLiteDatabase } from 'expo-sqlite';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Avatar, ListRow } from '@/components/ui/list-row';
import { Text } from '@/components/ui/text';
import { Spacing } from '@/constants/theme';
import { markPlannedPaid } from '@/db/planned';
import { t, useT } from '@/i18n';
import { track } from '@/lib/analytics';
import { showDialog } from '@/lib/dialog';
import { formatCurrency } from '@/lib/format';
import { daysUntil, dueLabel, frequencyLabel } from '@/lib/planned';
import type { PlannedPaymentListItem } from '@/types/models';
import { router } from '@/lib/router';

export function confirmMarkPaid(db: SQLiteDatabase, payment: PlannedPaymentListItem, currency: string) {
  const amount = formatCurrency(payment.amount, currency);
  const message = payment.accountName
    ? t('{amount} will be logged as an expense from {account}.', { amount, account: payment.accountName })
    : t('No account is linked, so no expense will be logged.');
  showDialog(t('Mark {name} as paid?', { name: payment.name }), message, [
    { text: t('Cancel'), style: 'cancel' },
    {
      text: t('Mark paid'),
      onPress: () => {
        track('planned_payment_paid');
        void markPlannedPaid(db, payment.id);
      },
    },
  ]);
}

export interface PlannedRowProps {
  payment: PlannedPaymentListItem;
  currency: string;
  db: SQLiteDatabase;
  divider?: boolean;
}

export function PlannedRow({ payment: p, currency, db, divider }: PlannedRowProps) {
  const t = useT();
  const days = daysUntil(p.nextDate);
  const tone = !p.enabled ? 'muted' : days < 0 ? 'danger' : days === 0 ? 'primary' : 'secondary';
  const status = p.enabled ? dueLabel(p.nextDate) : t('Paused');

  return (
    <ListRow
      divider={divider}
      onPress={() => router.push(`/planned/${p.id}`)}
      leading={<Avatar emoji={p.categoryIcon ?? '🗓️'} color={p.categoryColor ?? '#A29BFE'} />}
      title={p.name}
      subtitle={`${frequencyLabel(p.frequency)}${p.accountName ? ` · ${p.accountName}` : ''}`}
      trailing={
        <View style={styles.trailing}>
          <Text variant="bodyStrong" numeric>
            {formatCurrency(p.amount, currency)}
          </Text>
          <Text variant="caption" tone={tone}>
            {status}
          </Text>
          {p.enabled && days <= 3 ? (
            <Button label={t('Pay')} size="small" variant="secondary" onPress={() => confirmMarkPaid(db, p, currency)} />
          ) : null}
        </View>
      }
    />
  );
}

const styles = StyleSheet.create({
  trailing: {
    alignItems: 'flex-end',
    gap: Spacing.xs,
  },
});
