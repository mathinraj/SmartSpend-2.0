import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { CategoryBreakdown } from '@/components/charts/category-breakdown';
import { TransactionRow } from '@/components/transaction-row';
import { MonthPicker } from '@/components/month-picker';
import { Button, IconButton } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Icon } from '@/components/ui/icon';
import { SectionHeader } from '@/components/ui/section-header';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { Text } from '@/components/ui/text';
import { Radius, Spacing } from '@/constants/theme';
import { getSubcategoryTotals } from '@/db/analytics';
import { getCategoryTotals, listTransactions, type CategoryTotal } from '@/db/transactions';
import { useDbQuery } from '@/hooks/use-db-query';
import { useTheme } from '@/hooks/use-theme';
import { localeTag, tKey, translateBuiltIn, useT } from '@/i18n';
import type { AnalyticsScope } from '@/lib/analytics-period';
import { addDays, formatCurrency, formatMonth, monthKeyOf, monthKeyRange, parseDateKey, shiftMonth, toDateKey, toMonthKey } from '@/lib/format';
import { EMPTY_HISTORY_FILTERS, setHistoryFilters } from '@/lib/history-filters';
import { router } from '@/lib/router';

type Kind = 'expense' | 'income';

const KIND_OPTIONS: { value: Kind; label: string }[] = [
  { value: 'expense', label: tKey('Expenses') },
  { value: 'income', label: tKey('Income') },
];

export function CategoriesSection({ scope }: { scope: AnalyticsScope }) {
  const { from, to, record, accountIds, currency } = scope;
  const t = useT();
  const [kind, setKind] = useState<Kind>('expense');
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const categories = useDbQuery(getCategoryTotals, ['transactions', 'categories'], kind, from, to, record, accountIds);
  const selected = categories?.find((c) => (c.categoryId ?? 'none') === selectedKey);

  return (
    <>
      <SegmentedControl
        options={KIND_OPTIONS.map((o) => ({ ...o, label: t(o.label) }))}
        value={kind}
        onChange={(value) => {
          setKind(value);
          setSelectedKey(null);
        }}
      />
      {categories?.length === 0 ? (
        <EmptyState
          emoji="📊"
          title={kind === 'expense' ? t('No expenses') : t('No income')}
          message={t('Nothing recorded for {period}.', { period: scope.label })}
        />
      ) : categories ? (
        <>
          <CategoryBreakdown
            categories={categories}
            currency={currency}
            centerLabel={kind === 'expense' ? t('Spent') : t('Earned')}
            selectedKey={selectedKey}
            onSelect={setSelectedKey}
          />
          {selected ? (
            <CategoryDetail category={selected} kind={kind} scope={scope} />
          ) : (
            <Text variant="caption" tone="muted" style={styles.center}>
              {t('Tap a category to see what’s inside it.')}
            </Text>
          )}
        </>
      ) : null}

      <SectionHeader title={t('Compare months')} />
      <MonthComparison scope={scope} />
    </>
  );
}

/** What's inside the tapped category: its subcategories and biggest transactions. */
function CategoryDetail({ category, kind, scope }: { category: CategoryTotal; kind: Kind; scope: AnalyticsScope }) {
  const { from, to, record, accountIds, currency } = scope;
  const colors = useTheme();
  const t = useT();
  const subs = useDbQuery(getSubcategoryTotals, ['transactions', 'subcategories'], kind, category.categoryId, from, to, record, accountIds);
  const list = useDbQuery(
    listTransactions,
    ['transactions', 'accounts', 'categories', 'subcategories'],
    { from, to, type: kind, categoryIds: category.categoryId ? [category.categoryId] : [], accountIds }
  );
  if (!subs || !list) return null;
  const biggest = category.categoryId ? [...list].sort((a, b) => b.amount - a.amount).slice(0, 5) : [];
  const largest = subs[0]?.total ?? 0;
  const name = translateBuiltIn(category.name);

  function seeAll() {
    if (!category.categoryId) return;
    setHistoryFilters({
      ...EMPTY_HISTORY_FILTERS,
      categoryIds: [category.categoryId],
      from,
      to: toDateKey(addDays(parseDateKey(to), -1)),
    });
    router.navigate('/history');
  }

  return (
    <>
      <SectionHeader title={`${category.icon} ${name}`} />
      {subs.length > 1 || (subs.length === 1 && subs[0].subcategoryId) ? (
        <Card style={styles.detail}>
          {subs.map((s) => (
            <View key={s.subcategoryId ?? 'none'} style={styles.subRow}>
              <View style={styles.subLabel}>
                <Text style={styles.flex} numberOfLines={1}>
                  {s.name ? translateBuiltIn(s.name) : t('No subcategory')}
                </Text>
                <Text variant="caption" tone="secondary" numeric>
                  {category.total > 0 ? `${Math.round((s.total / category.total) * 100)}%` : ''}
                </Text>
                <Text variant="bodyStrong" numeric>
                  {formatCurrency(s.total, currency)}
                </Text>
              </View>
              <View style={[styles.track, { backgroundColor: colors.cardMuted }]}>
                <View style={[styles.fill, { backgroundColor: category.color, width: `${largest > 0 ? (s.total / largest) * 100 : 0}%` }]} />
              </View>
            </View>
          ))}
        </Card>
      ) : null}
      {biggest.length > 0 ? (
        <>
          <Text variant="label" tone="secondary">
            {kind === 'expense' ? t('Biggest expenses') : t('Biggest income')}
          </Text>
          <Card flush>
            {biggest.map((tx, i) => (
              <TransactionRow key={tx.id} transaction={tx} currency={currency} divider={i > 0} />
            ))}
          </Card>
          <Button
            label={t('See all {count} in History', { count: list.length })}
            icon="history"
            variant="secondary"
            onPress={seeAll}
          />
        </>
      ) : null}
    </>
  );
}

interface ComparisonRow {
  key: string;
  icon: string;
  name: string;
  a: number;
  b: number;
}

function compare(a: CategoryTotal[], b: CategoryTotal[]): ComparisonRow[] {
  const rows = new Map<string, ComparisonRow>();
  for (const c of a) rows.set(c.categoryId ?? 'none', { key: c.categoryId ?? 'none', icon: c.icon, name: c.name, a: c.total, b: 0 });
  for (const c of b) {
    const key = c.categoryId ?? 'none';
    const row = rows.get(key);
    if (row) row.b = c.total;
    else rows.set(key, { key, icon: c.icon, name: c.name, a: 0, b: c.total });
  }
  return [...rows.values()].sort((x, y) => y.a - x.a || y.b - x.b);
}

/** Expense categories in one month against another, with the change between them. */
function MonthComparison({ scope }: { scope: AnalyticsScope }) {
  const { record, accountIds, currency } = scope;
  const colors = useTheme();
  const t = useT();
  const now = new Date();
  const [monthA, setMonthA] = useState(monthKeyOf(now));
  const [monthB, setMonthB] = useState(toMonthKey(shiftMonth(parseDateKey(`${monthKeyOf(now)}-01`), -1)));
  const rangeA = monthKeyRange(monthA);
  const rangeB = monthKeyRange(monthB);
  const totalsA = useDbQuery(getCategoryTotals, ['transactions', 'categories'], 'expense', rangeA.from, rangeA.to, record, accountIds);
  const totalsB = useDbQuery(getCategoryTotals, ['transactions', 'categories'], 'expense', rangeB.from, rangeB.to, record, accountIds);

  if (!totalsA || !totalsB) return null;

  const rows = compare(totalsA, totalsB);
  const shortA = parseDateKey(`${monthA}-01`).toLocaleDateString(localeTag(), { month: 'short', year: '2-digit' });
  const shortB = parseDateKey(`${monthB}-01`).toLocaleDateString(localeTag(), { month: 'short', year: '2-digit' });
  const sumA = rows.reduce((s, r) => s + r.a, 0);
  const sumB = rows.reduce((s, r) => s + r.b, 0);

  return (
    <Card style={styles.compare}>
      <MonthStepper label={t('Month')} pickerTitle={t('Choose a month')} month={monthA} onChange={setMonthA} />
      <MonthStepper label={t('Against')} pickerTitle={t('Compare against')} month={monthB} onChange={setMonthB} />
      <View style={[styles.divider, { backgroundColor: colors.border }]} />
      {rows.length === 0 ? (
        <Text tone="secondary" style={styles.center}>
          {t('No expenses in either month.')}
        </Text>
      ) : (
        <>
          <ComparisonLine icon="🧾" name={t('All expenses')} a={sumA} b={sumB} shortA={shortA} shortB={shortB} currency={currency} bold />
          {rows.map((r) => (
            <ComparisonLine
              key={r.key}
              icon={r.icon}
              name={translateBuiltIn(r.name)}
              a={r.a}
              b={r.b}
              shortA={shortA}
              shortB={shortB}
              currency={currency}
            />
          ))}
        </>
      )}
    </Card>
  );
}

function MonthStepper({
  label,
  pickerTitle,
  month,
  onChange,
}: {
  label: string;
  pickerTitle: string;
  month: string;
  onChange: (month: string) => void;
}) {
  const colors = useTheme();
  const t = useT();
  const [picking, setPicking] = useState(false);
  const date = parseDateKey(`${month}-01`);
  const isCurrent = month >= toMonthKey(new Date());
  return (
    <View style={styles.stepper}>
      <Text variant="caption" tone="secondary" style={styles.stepperLabel}>
        {label}
      </Text>
      <IconButton
        icon="chevronLeft"
        accessibilityLabel={t('{label}: previous month', { label })}
        onPress={() => onChange(toMonthKey(shiftMonth(date, -1)))}
      />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('{label}: {month}. Choose a month', { label, month: formatMonth(date) })}
        onPress={() => setPicking(true)}
        style={({ pressed }) => [styles.monthButton, { backgroundColor: colors.cardMuted }, pressed && styles.pressed]}>
        <Text variant="bodyStrong" numberOfLines={1}>
          {formatMonth(date)}
        </Text>
        <Icon name="dropdown" size={20} color={colors.textSecondary} />
      </Pressable>
      {picking ? <MonthPicker title={pickerTitle} month={month} onSelect={onChange} onClose={() => setPicking(false)} /> : null}
      {isCurrent ? (
        <View style={styles.iconPlaceholder} />
      ) : (
        <IconButton
          icon="chevronRight"
          accessibilityLabel={t('{label}: next month', { label })}
          onPress={() => onChange(toMonthKey(shiftMonth(date, 1)))}
        />
      )}
    </View>
  );
}

function ComparisonLine({
  icon,
  name,
  a,
  b,
  shortA,
  shortB,
  currency,
  bold,
}: {
  icon: string;
  name: string;
  a: number;
  b: number;
  shortA: string;
  shortB: string;
  currency: string;
  bold?: boolean;
}) {
  const t = useT();
  const change = b > 0 ? Math.round(((a - b) / b) * 100) : null;
  const changeText = change === null ? (a > 0 ? t('New') : '—') : change === 0 ? '0%' : `${change > 0 ? '▲' : '▼'} ${Math.abs(change)}%`;
  return (
    <View style={styles.line}>
      <View style={styles.lineTop}>
        <Text>{icon}</Text>
        <Text variant="bodyStrong" style={styles.flex} numberOfLines={1}>
          {name}
        </Text>
        <Text variant="bodyStrong" tone={change === null ? 'secondary' : change > 0 ? 'danger' : change < 0 ? 'success' : 'secondary'} numeric>
          {changeText}
        </Text>
      </View>
      <Text variant="caption" tone={bold ? 'default' : 'secondary'} numeric>
        {shortA} {formatCurrency(a, currency)} · {shortB} {formatCurrency(b, currency)}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  center: {
    textAlign: 'center',
  },
  compare: {
    gap: Spacing.md,
  },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
  },
  stepperLabel: {
    width: 52,
  },
  monthButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    minHeight: 44,
    paddingLeft: Spacing.sm,
    paddingRight: Spacing.xs,
    borderRadius: Radius.md,
    borderCurve: 'continuous',
  },
  pressed: {
    opacity: 0.7,
  },
  iconPlaceholder: {
    width: 44,
  },
  line: {
    gap: 2,
  },
  lineTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  detail: {
    gap: Spacing.md,
  },
  subRow: {
    gap: Spacing.xs,
  },
  subLabel: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  track: {
    height: 6,
    borderRadius: Radius.pill,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: Radius.pill,
  },
});
