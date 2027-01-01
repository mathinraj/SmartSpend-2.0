import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { StatCard, StatRow } from '@/components/analytics/stat-card';
import { BarChart } from '@/components/charts/bar-chart';
import { ChartLegend, MonthBars } from '@/components/charts/month-bars';
import { Chip, ChipRow } from '@/components/ui/chip';
import { Card } from '@/components/ui/card';
import { SectionHeader } from '@/components/ui/section-header';
import { Text } from '@/components/ui/text';
import { Spacing } from '@/constants/theme';
import { getCategoryMonthlyTotals } from '@/db/analytics';
import { getCategoryTotals, getMonthlyTotals } from '@/db/transactions';
import { useDbQuery } from '@/hooks/use-db-query';
import { useTheme } from '@/hooks/use-theme';
import { localeTag, translateBuiltIn, useT } from '@/i18n';
import { calendarMonthRange, formatCurrency, formatMonth, parseDateKey, shiftMonth, toMonthKey } from '@/lib/format';
import type { SplitAmountMode } from '@/types/models';

export interface TrendsSectionProps {
  record: SplitAmountMode;
  accountIds: string[];
  currency: string;
  onSelectMonth: (month: string) => void;
}

/** The last 12 months, independent of the selected period. */
export function TrendsSection({ record, accountIds, currency, onSelectMonth }: TrendsSectionProps) {
  const colors = useTheme();
  const t = useT();
  const thisMonth = toMonthKey(new Date());
  const months = useDbQuery(
    getMonthlyTotals,
    ['transactions'],
    toMonthKey(shiftMonth(new Date(), -11)),
    thisMonth,
    record,
    accountIds
  );
  if (!months) return null;

  const format = (value: number) => formatCurrency(value, currency);
  const active = months.filter((m) => m.income > 0 || m.expense > 0);
  const avgIncome = active.length ? active.reduce((s, m) => s + m.income, 0) / active.length : 0;
  const avgExpense = active.length ? active.reduce((s, m) => s + m.expense, 0) / active.length : 0;

  return (
    <>
      <SectionHeader title={t('Last 12 months')} />
      <Card style={styles.chart}>
        <MonthBars data={months} selected="" onSelect={onSelectMonth} />
        <ChartLegend
          items={[
            { label: t('Income'), color: colors.success },
            { label: t('Expenses'), color: colors.danger },
          ]}
        />
        <Text variant="caption" tone="muted">
          {t('Tap a month to open it in Overview.')}
        </Text>
      </Card>

      <StatRow>
        <StatCard label={t('Avg income / month')} value={format(avgIncome)} tone="success" />
        <StatCard label={t('Avg spent / month')} value={format(avgExpense)} tone="danger" />
      </StatRow>

      <CategoryTrend record={record} accountIds={accountIds} currency={currency} />

      <SectionHeader title={t('Month by month')} />
      {active.length === 0 ? <Text tone="secondary">{t('No income or spending in the last 12 months.')}</Text> : null}
      <Card flush>
        {[...active].reverse().map((m, i) => {
          const net = m.income - m.expense;
          return (
            <View
              key={m.month}
              style={[styles.row, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border }]}>
              <View style={styles.flex}>
                <Text variant="bodyStrong">{formatMonth(parseDateKey(`${m.month}-01`))}</Text>
                <Text variant="caption" tone="secondary" numeric>
                  +{format(m.income)} · −{format(m.expense)}
                </Text>
              </View>
              <Text variant="bodyStrong" tone={net > 0 ? 'success' : net < 0 ? 'danger' : 'muted'} numeric>
                {net > 0 ? '+' : net < 0 ? '−' : ''}
                {format(Math.abs(net))}
              </Text>
            </View>
          );
        })}
      </Card>
    </>
  );
}

/** One expense category's last 12 months, picked from chips. */
function CategoryTrend({ record, accountIds, currency }: { record: SplitAmountMode; accountIds: string[]; currency: string }) {
  const colors = useTheme();
  const t = useT();
  const first = toMonthKey(shiftMonth(new Date(), -11));
  const last = toMonthKey(new Date());
  const categories = useDbQuery(
    getCategoryTotals,
    ['transactions', 'categories'],
    'expense',
    `${first}-01`,
    calendarMonthRange(parseDateKey(`${last}-01`)).to,
    record,
    accountIds
  );
  const [picked, setPicked] = useState<string | null>(null);
  const chosen = categories?.find((c) => c.categoryId === picked) ?? categories?.find((c) => c.categoryId !== null);
  const months = useDbQuery(getCategoryMonthlyTotals, ['transactions'], 'expense', chosen?.categoryId ?? '', first, last, record, accountIds);
  if (!categories || !months || !chosen) return null;

  const active = months.filter((m) => m.total > 0);
  const average = active.length ? active.reduce((sum, m) => sum + m.total, 0) / active.length : 0;
  const peak = active.length ? active.reduce((a, b) => (b.total > a.total ? b : a)) : null;
  const format = (value: number) => formatCurrency(value, currency);

  return (
    <>
      <SectionHeader title={t('Category over time')} />
      <ChipRow>
        {categories
          .filter((c) => c.categoryId !== null)
          .map((c) => (
            <Chip key={c.categoryId} size="small" emoji={c.icon} label={translateBuiltIn(c.name)} selected={c.categoryId === chosen.categoryId} onPress={() => setPicked(c.categoryId)} />
          ))}
      </ChipRow>
      <Card style={styles.chart}>
        <BarChart
          color={chosen.color || colors.primary}
          formatValue={format}
          data={months.map((m) => {
            const date = parseDateKey(`${m.month}-01`);
            return {
              key: m.month,
              value: m.total,
              label: date.toLocaleDateString(localeTag(), { month: 'narrow' }),
              title: date.toLocaleDateString(localeTag(), { month: 'long', year: 'numeric' }),
            };
          })}
        />
        <Text variant="caption" tone="secondary">
          {peak
            ? t('Average {average} a month. Most in {month}: {amount}.', {
                average: format(average),
                month: formatMonth(parseDateKey(`${peak.month}-01`)),
                amount: format(peak.total),
              })
            : t('No spending here in the last 12 months.')}
        </Text>
      </Card>
    </>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  chart: {
    gap: Spacing.md,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
  },
});
