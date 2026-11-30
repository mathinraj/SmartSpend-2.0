import { router, Stack, useLocalSearchParams } from 'expo-router';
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
import { track } from '@/lib/analytics';
import { checkBudgetAlerts } from '@/lib/budget-alerts';
import { showDialog } from '@/lib/dialog';
import { formatCurrency, parseAmount, sanitizeAmountInput } from '@/lib/format';
import { ensureNotificationPermission } from '@/lib/notifications';
import type { BudgetProgress, Category } from '@/types/models';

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
  const name = (id: string | null) => budgetLabel({ categoryId: id, name: category(id)?.name ?? null });
  const value = parseAmount(amount);
  const problem = target === undefined ? 'Every category has a budget' : value <= 0 ? 'Enter an amount' : null;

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
      showDialog('Could not save', error instanceof Error ? error.message : String(error));
    }
  }

  function confirmDelete() {
    if (!existing) return;
    showDialog(`Delete the ${name(existing.categoryId)} budget?`, 'Your transactions stay as they are.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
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
      <Stack.Screen options={{ title: existing ? `${name(existing.categoryId)} budget` : 'Add budget' }} />
      <FormScreen
        footer={
          <Button
            label={problem ?? (existing ? 'Save changes' : 'Add budget')}
            icon={problem ? undefined : 'check'}
            disabled={!!problem || saving}
            onPress={save}
          />
        }>
        {fixed === undefined ? (
          <Field label="Budget for">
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
          label="Monthly limit"
          value={amount}
          onChangeText={(text) => setAmount(sanitizeAmountInput(text))}
          placeholder="0"
          keyboardType="decimal-pad"
          autoFocus={!!existing || fixed !== undefined}
          hint={target === null ? 'All expenses in a month, across categories.' : undefined}
        />

        {existing ? (
          <View style={styles.actions}>
            <Text tone="secondary">
              Spent this month: {formatCurrency(existing.spent, currency)}
            </Text>
            <Button label="Delete budget" icon="delete" variant="destructive" onPress={confirmDelete} />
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
