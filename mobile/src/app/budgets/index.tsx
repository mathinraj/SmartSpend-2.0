import { useSQLiteContext } from 'expo-sqlite';
import { StyleSheet, View } from 'react-native';

import { BudgetRow } from '@/components/budget-row';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Screen } from '@/components/ui/screen';
import { SectionHeader } from '@/components/ui/section-header';
import { SwitchRow } from '@/components/ui/switch-row';
import { Text } from '@/components/ui/text';
import { Spacing } from '@/constants/theme';
import { listBudgets } from '@/db/budgets';
import { updateSettings } from '@/db/settings';
import { useDbQuery } from '@/hooks/use-db-query';
import { useSettings } from '@/hooks/use-settings';
import { useT } from '@/i18n';
import { formatMonth, getMonthStartDay, monthKeyLabel, monthKeyOf } from '@/lib/format';
import { ensureNotificationPermission } from '@/lib/notifications';
import { router } from '@/lib/router';

export default function BudgetsScreen() {
  const t = useT();
  const db = useSQLiteContext();
  const settings = useSettings();
  const budgets = useDbQuery(listBudgets, ['budgets', 'transactions', 'categories', 'settings']);
  const currency = settings?.currency ?? 'INR';

  if (!budgets || !settings) return null;

  const overall = budgets.find((b) => b.categoryId === null);
  const byCategory = budgets.filter((b) => b.categoryId !== null);
  const edit = (categoryId: string | null) =>
    router.push({ pathname: '/budgets/edit', params: categoryId ? { category: categoryId } : { overall: '1' } });

  return (
    <Screen variant="stack">
      <Text tone="secondary">
        {getMonthStartDay() === 1
          ? t('{month} · budgets reset on the 1st. Expenses count the way Analytics counts them.', { month: formatMonth(new Date()) })
          : t('{month} · budgets reset on day {day}. Expenses count the way Analytics counts them.', { month: monthKeyLabel(monthKeyOf(new Date())), day: getMonthStartDay() })}
      </Text>

      {budgets.length === 0 ? (
        <EmptyState
          emoji="🎯"
          title={t('No budgets yet')}
          message={t('Set a monthly limit for all your spending, or for categories like Food or Shopping, and see how much is left.')}
        />
      ) : null}

      {overall ? (
        <Card flush>
          <BudgetRow budget={overall} currency={currency} onPress={() => edit(null)} />
        </Card>
      ) : budgets.length > 0 ? (
        <Button label={t('Set a limit for all spending')} icon="add" variant="secondary" onPress={() => edit(null)} />
      ) : null}

      {byCategory.length > 0 ? (
        <View style={styles.section}>
          <SectionHeader title={t('Categories')} />
          <Card flush>
            {byCategory.map((b, i) => (
              <BudgetRow key={b.id} budget={b} currency={currency} divider={i > 0} onPress={() => edit(b.categoryId)} />
            ))}
          </Card>
        </View>
      ) : null}

      <Button label={t('Add budget')} icon="add" onPress={() => router.push('/budgets/edit')} />

      {budgets.length > 0 ? (
        <Card flush>
          <SwitchRow
            title={t('Budget alerts')}
            subtitle={t('A notification at 80% and when a budget runs out')}
            value={settings.budgetAlerts}
            onValueChange={(on) => {
              updateSettings(db, { budgetAlerts: on });
              if (on) ensureNotificationPermission();
            }}
          />
        </Card>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: Spacing.lg,
  },
});
