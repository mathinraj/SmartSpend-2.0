import { Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/text';
import { Radius, Spacing } from '@/constants/theme';
import { budgetUsed } from '@/db/budgets';
import { useTheme } from '@/hooks/use-theme';
import { t, translateBuiltIn, useT } from '@/i18n';
import { formatCurrency } from '@/lib/format';
import type { BudgetProgress } from '@/types/models';

/** At this share of a budget, the bar turns amber; past 100% it turns red. */
export const BUDGET_WARN_AT = 0.8;

export function budgetLabel(b: Pick<BudgetProgress, 'categoryId' | 'name'>): string {
  return b.categoryId ? (b.name ? translateBuiltIn(b.name) : t('Category')) : t('All spending');
}

/** One budget: name, spent of limit, a bar, and what's left (or over). */
export function BudgetRow({
  budget,
  currency,
  divider,
  onPress,
}: {
  budget: BudgetProgress;
  currency: string;
  divider?: boolean;
  onPress?: () => void;
}) {
  const colors = useTheme();
  const t = useT();
  const used = budgetUsed(budget);
  const over = budget.spent > budget.amount;
  const barColor = over ? colors.danger : used >= BUDGET_WARN_AT ? colors.warning : colors.success;
  const left = budget.amount - budget.spent;

  return (
    <Pressable
      accessibilityRole={onPress ? 'button' : undefined}
      onPress={onPress}
      disabled={!onPress}
      android_ripple={onPress ? { color: colors.border } : undefined}
      style={[styles.row, divider && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border }]}>
      <View style={styles.header}>
        <Text style={styles.icon}>{budget.categoryId ? (budget.icon ?? '📦') : '🎯'}</Text>
        <Text variant="bodyStrong" style={styles.flex} numberOfLines={2}>
          {budgetLabel(budget)}
        </Text>
        <Text variant="caption" tone="secondary" numeric>
          {t('{spent} of {limit}', { spent: formatCurrency(budget.spent, currency), limit: formatCurrency(budget.amount, currency) })}
        </Text>
      </View>
      <View
        style={[styles.track, { backgroundColor: colors.cardMuted }]}
        accessible
        accessibilityRole="progressbar"
        accessibilityValue={{ min: 0, max: 100, now: Math.min(100, Math.round(used * 100)) }}>
        <View style={[styles.fill, { width: `${Math.min(100, used * 100)}%`, backgroundColor: barColor }]} />
      </View>
      <Text variant="caption" tone={over ? 'danger' : 'secondary'}>
        {over
          ? t('{amount} over', { amount: formatCurrency(-left, currency) })
          : t('{amount} left', { amount: formatCurrency(left, currency) })}{' '}
        · {Math.round(used * 100)}%
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    gap: Spacing.sm,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  icon: {
    fontSize: 18,
    lineHeight: 24,
  },
  flex: {
    flex: 1,
  },
  track: {
    height: 8,
    borderRadius: Radius.pill,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: Radius.pill,
  },
});
