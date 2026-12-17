import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { StatCard, StatRow } from '@/components/analytics/stat-card';
import { BarChart } from '@/components/charts/bar-chart';
import { TransactionRow } from '@/components/transaction-row';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { SectionHeader } from '@/components/ui/section-header';
import { Text } from '@/components/ui/text';
import { Spacing } from '@/constants/theme';
import { getDailyTotals, getWeekdayTotals } from '@/db/analytics';
import { getCategoryTotals, getMonthlyTotals, getPeriodSummary, getTopExpenses, listTransactions } from '@/db/transactions';
import { useDbQuery } from '@/hooks/use-db-query';
import { useTheme } from '@/hooks/use-theme';
import { localeTag, tKey, translateBuiltIn, useT } from '@/i18n';
import { buildInsights, percentChange } from '@/lib/analytics-insights';
import type { AnalyticsScope } from '@/lib/analytics-period';
import { addDays, formatCurrency, formatShortDate, parseDateKey, toDateKey } from '@/lib/format';

const WEEKDAYS = [tKey('Sun'), tKey('Mon'), tKey('Tue'), tKey('Wed'), tKey('Thu'), tKey('Fri'), tKey('Sat')];
const WEEKDAY_NAMES = [
  tKey('Sundays'),
  tKey('Mondays'),
  tKey('Tuesdays'),
  tKey('Wednesdays'),
  tKey('Thursdays'),
  tKey('Fridays'),
  tKey('Saturdays'),
];
/** Longer ranges chart spending per month instead of per day. */
const MAX_DAILY_BARS = 92;

export function OverviewSection({ scope }: { scope: AnalyticsScope }) {
  const { from, to, record, accountIds, currency, previous } = scope;
  const colors = useTheme();
  const t = useT();
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const summary = useDbQuery(getPeriodSummary, ['transactions'], from, to, record, accountIds);
  const before = useDbQuery(getPeriodSummary, ['transactions'], previous.from, previous.to, record, accountIds);
  const categories = useDbQuery(getCategoryTotals, ['transactions', 'categories'], 'expense', from, to, record, accountIds);
  const days = useDbQuery(getDailyTotals, ['transactions'], from, to, record, accountIds);
  const months = useDbQuery(
    getMonthlyTotals,
    ['transactions'],
    from.slice(0, 7),
    toDateKey(addDays(parseDateKey(to), -1)).slice(0, 7),
    record,
    accountIds
  );
  const weekdays = useDbQuery(getWeekdayTotals, ['transactions'], from, to, record, accountIds);
  const top = useDbQuery(
    getTopExpenses,
    ['transactions', 'accounts', 'categories', 'subcategories'],
    from,
    to,
    accountIds
  );

  if (!summary || !before || !categories || !days || !months || !weekdays || !top) return null;

  if (summary.count === 0) {
    return <EmptyState emoji="📊" title={t('No transactions')} message={t('Nothing recorded for {period}.', { period: scope.label })} />;
  }

  const format = (value: number) => formatCurrency(value, currency);
  const today = toDateKey(new Date());
  const elapsedDays = Math.max(1, days.filter((d) => d.date <= today).length);
  const savingsRate = summary.income > 0 ? Math.round(((summary.income - summary.expense) / summary.income) * 100) : null;
  const daily = days.length <= MAX_DAILY_BARS;
  const top1 = categories[0];
  const insights = buildInsights({
    expense: summary.expense,
    previousExpense: before.expense,
    topCategory: top1 ? { name: translateBuiltIn(top1.name), icon: top1.icon, total: top1.total } : null,
    days: days.filter((d) => d.date <= today),
    format,
  });
  // "▲ 12%" against the period before, coloured by whether the change is good news.
  const changeHint = (current: number, previousValue: number, upIsGood: boolean) => {
    const change = percentChange(current, previousValue);
    if (change === null || change === 0) return {};
    return {
      hint: `${change > 0 ? '▲' : '▼'} ${Math.abs(change)}%`,
      hintTone: (change > 0) === upIsGood ? ('success' as const) : ('danger' as const),
    };
  };

  return (
    <>
      <View style={styles.stats}>
        <StatRow>
          <StatCard label={t('Income')} value={format(summary.income)} tone="success" {...changeHint(summary.income, before.income, true)} />
          <StatCard label={t('Spent')} value={format(summary.expense)} tone="danger" {...changeHint(summary.expense, before.expense, false)} />
          <StatCard
            label={t('Saved')}
            value={savingsRate === null ? '—' : `${savingsRate}%`}
            tone={savingsRate !== null && savingsRate < 0 ? 'danger' : 'primary'}
          />
        </StatRow>
        <StatRow>
          <StatCard label={t('Avg spent / day')} value={format(summary.expense / elapsedDays)} />
          <StatCard label={t('Transactions')} value={String(summary.count)} />
        </StatRow>
      </View>

      {insights.length > 0 ? (
        <>
          <SectionHeader title={t('Insights')} />
          <Card style={styles.insights}>
            {insights.map((i) => (
              <View key={i.key} style={styles.insight}>
                <Text style={styles.insightEmoji}>{i.emoji}</Text>
                <Text style={styles.flex}>{i.text}</Text>
              </View>
            ))}
          </Card>
        </>
      ) : null}

      <SectionHeader title={daily ? t('Daily spending') : t('Monthly spending')} />
      <Card>
        {daily ? (
          <BarChart
            labels="ends"
            color={colors.danger}
            formatValue={format}
            onSelect={setSelectedDay}
            data={days.map((d) => ({
              key: d.date,
              value: d.expense,
              label: formatShortDate(d.date),
              title: parseDateKey(d.date).toLocaleDateString(localeTag(), { weekday: 'short', day: 'numeric', month: 'short' }),
            }))}
          />
        ) : (
          <BarChart
            color={colors.danger}
            formatValue={format}
            data={months.map((m) => {
              const date = parseDateKey(`${m.month}-01`);
              return {
                key: m.month,
                value: m.expense,
                label: date.toLocaleDateString(localeTag(), { month: 'narrow' }),
                title: date.toLocaleDateString(localeTag(), { month: 'long', year: 'numeric' }),
              };
            })}
          />
        )}
      </Card>

      {daily && selectedDay ? <DayTransactions day={selectedDay} accountIds={accountIds} currency={currency} /> : null}

      {weekdays.some((v) => v > 0) ? (
        <>
          <SectionHeader title={t('Spending by weekday')} />
          <Card>
            <BarChart
              color={colors.primary}
              formatValue={format}
              data={weekdays.map((value, i) => ({ key: WEEKDAYS[i], value, label: t(WEEKDAYS[i]), title: t(WEEKDAY_NAMES[i]) }))}
            />
          </Card>
        </>
      ) : null}

      {top.length > 0 ? (
        <>
          <SectionHeader title={t('Top expenses')} />
          <Card flush>
            {top.map((t, i) => (
              <TransactionRow key={t.id} transaction={t} currency={currency} divider={i > 0} />
            ))}
          </Card>
        </>
      ) : null}
    </>
  );
}

/** The transactions on the day tapped in the daily chart. */
function DayTransactions({ day, accountIds, currency }: { day: string; accountIds: string[]; currency: string }) {
  const t = useT();
  const next = toDateKey(addDays(parseDateKey(day), 1));
  const list = useDbQuery(listTransactions, ['transactions', 'accounts', 'categories', 'subcategories'], { from: day, to: next, accountIds });
  if (!list) return null;
  const title = parseDateKey(day).toLocaleDateString(localeTag(), { weekday: 'long', day: 'numeric', month: 'long' });
  return (
    <>
      <SectionHeader title={title} />
      <Card flush>
        {list.length === 0 ? (
          <Text tone="secondary" style={styles.empty}>
            {t('Nothing recorded that day.')}
          </Text>
        ) : (
          list.map((tx, i) => <TransactionRow key={tx.id} transaction={tx} currency={currency} divider={i > 0} />)
        )}
      </Card>
    </>
  );
}

const styles = StyleSheet.create({
  stats: {
    gap: Spacing.sm,
  },
  flex: {
    flex: 1,
  },
  insights: {
    gap: Spacing.md,
  },
  insight: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.md,
  },
  insightEmoji: {
    fontSize: 18,
    lineHeight: 24,
    width: 24,
    textAlign: 'center',
  },
  empty: {
    padding: Spacing.lg,
    textAlign: 'center',
  },
});
