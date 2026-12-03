import { Stack, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { budgetLabel } from '@/components/budget-row';
import { Button } from '@/components/ui/button';
import { Chip, ChipGroup } from '@/components/ui/chip';
import { FormScreen } from '@/components/ui/form-screen';
import { Text } from '@/components/ui/text';
import { Field, TextField } from '@/components/ui/text-field';
import { Spacing } from '@/constants/theme';
import { deleteBudget, listBudgets, setBudget } from '@/db/budgets';
import { listCategories } from '@/db/categories';
import { useDbQuery } from '@/hooks/use-db-query';
import { useSettings } from '@/hooks/use-settings';
import { translateBuiltIn, useT } from '@/i18n';
import { track } from '@/lib/analytics';
import { checkBudgetAlerts } from '@/lib/budget-alerts';
import { showDialog } from '@/lib/dialog';
import { formatCurrency, parseAmount, sanitizeAmountInput } from '@/lib/format';
import { ensureNotificationPermission } from '@/lib/notifications';
import type { BudgetProgress, Category } from '@/types/models';
import { router } from '@/lib/router';

/** `?category=<id>` or `?overall=1` edits that budget (or creates it); no params lets the user choose. */
export default function BudgetEditScreen() {
  const params = useLocalSearchParams<{ category?: string; overall?: string }>();
  const budgets = useDbQuery(listBudgets, ['budgets', 'transactions', 'categories', 'settings']);
  const categories = useDbQuery(listCategories, ['categories'], 'expense');
  if (!budgets || !categories) return null;
  const fixed = params.overall ? null : (params.category ?? undefined);
  return <BudgetForm key={String(fixed)} fixed={fixed} budgets={budgets} categories={categories} />;
}

function BudgetForm({
  fixed,
  budgets,
  categories,
}: {
  /** The budget's category (null for overall), or undefined when the user picks one. */
  fixed: string | null | undefined;
  budgets: BudgetProgress[];
  categories: Category[];
}) {
  const t = useT();
  const db = useSQLiteContext();
  const settings = useSettings();
  const currency = settings?.currency ?? 'INR';
  const taken = new Set(budgets.map((b) => b.categoryId));
  const choices: (string | null)[] = [...(taken.has(null) ? [] : [null]), ...categories.filter((c) => !taken.has(c.id)).map((c) => c.id)];

  const [target, setTarget] = useState<string | null | undefined>(fixed !== undefined ? fixed : choices[0]);
  const existing = target === undefined ? undefined : budgets.find((b) => b.categoryId === target);
  const [amount, setAmount] = useState(existing ? String(existing.amount) : '');
  const [saving, setSaving] = useState(false);

  const category = (id: string | null) => categories.find((c) => c.id === id);
  const name = (id: string | null) => translateBuiltIn(budgetLabel({ categoryId: id, name: category(id)?.name ?? null }));
  const value = parseAmount(amount);
  const problem = target === undefined ? t('Every category has a budget') : value <= 0 ? t('Enter an amount') : null;

  async function save() {
    if (problem || saving || target === undefined) return;
    setSaving(true);
    try {
      await setBudget(db, target, value);
      await checkBudgetAlerts(db, { notify: false });
      track('budget_set', { kind: target ? 'category' : 'overall', new: !existing });
      router.back();
      if (!existing && settings?.budgetAlerts) ensureNotificationPermission();
    } catch (error) {
      setSaving(false);
      showDialog(t('Could not save'), error instanceof Error ? error.message : String(error));
    }
  }

  function confirmDelete() {
    if (!existing) return;
    showDialog(t('Delete the {name} budget?', { name: name(existing.categoryId) }), t('Your transactions stay as they are.'), [
      { text: t('Cancel'), style: 'cancel' },
      {
        text: t('Delete'),
        style: 'destructive',
        onPress: () => {
          router.back();
          deleteBudget(db, existing.id);
          track('budget_deleted', { kind: existing.categoryId ? 'category' : 'overall' });
        },
      },
    ]);
  }

  return (
    <>
      <Stack.Screen options={{ title: existing ? t('{name} budget', { name: name(existing.categoryId) }) : t('Add budget') }} />
      <FormScreen
        footer={
          <Button
            label={problem ?? (existing ? t('Save changes') : t('Add budget'))}
            icon={problem ? undefined : 'check'}
            disabled={!!problem || saving}
            onPress={save}
          />
        }>
        {fixed === undefined ? (
          <Field label={t('Budget for')}>
            <ChipGroup>
              {choices.map((id) => (
                <Chip
                  key={id ?? 'overall'}
                  label={name(id)}
                  emoji={id ? (category(id)?.icon ?? undefined) : '🎯'}
                  selected={id === target}
                  onPress={() => setTarget(id)}
                />
              ))}
            </ChipGroup>
          </Field>
        ) : null}

        <TextField
          label={t('Monthly limit')}
          value={amount}
          onChangeText={(text) => setAmount(sanitizeAmountInput(text))}
          placeholder="0"
          keyboardType="decimal-pad"
          autoFocus={!!existing || fixed !== undefined}
          hint={target === null ? t('All expenses in a month, across categories.') : undefined}
        />

        {existing ? (
          <View style={styles.actions}>
            <Text tone="secondary">
              {t('Spent this month: {amount}', { amount: formatCurrency(existing.spent, currency) })}
            </Text>
            <Button label={t('Delete budget')} icon="delete" variant="destructive" onPress={confirmDelete} />
          </View>
        ) : null}
      </FormScreen>
    </>
  );
}

const styles = StyleSheet.create({
  actions: {
    gap: Spacing.md,
  },
});
