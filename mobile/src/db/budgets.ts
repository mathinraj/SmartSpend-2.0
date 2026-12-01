import type { SQLiteDatabase } from 'expo-sqlite';

import { getSettings } from '@/db/settings';
import { spentSql } from '@/db/transactions';
import { monthRange } from '@/lib/format';
import type { BudgetProgress } from '@/types/models';

/**
 * Budget IDs come from what they limit, so the same budget set on the phone and the web (each before
 * the other synced) is one record that merges, not two. The web app uses the same IDs.
 */
export const OVERALL_BUDGET_ID = 'budget_overall';
export const budgetId = (categoryId: string | null) => (categoryId ? `budget_${categoryId}` : OVERALL_BUDGET_ID);

interface BudgetRow {
  id: string;
  category_id: string | null;
  amount: number;
  name: string | null;
  icon: string | null;
  color: string | null;
  spent: number;
}

/**
 * Every budget with what's been spent against it in the month of `date`, counted the way Analytics
 * counts it (split expenses per `settings.splitExpenseRecord`). The overall budget comes first, then
 * category budgets in category order; budgets for deleted categories are left out.
 */
export async function listBudgets(db: SQLiteDatabase, date: Date = new Date()): Promise<BudgetProgress[]> {
  const { splitExpenseRecord } = await getSettings(db);
  const { from, to } = monthRange(date);
  const rows = await db.getAllAsync<BudgetRow>(
    `SELECT b.id, b.category_id, b.amount, c.name, c.icon, c.color,
            COALESCE((SELECT SUM(${spentSql(splitExpenseRecord)})
                        FROM transactions t
                       WHERE t.type = 'expense' AND t.date >= ? AND t.date < ?
                         AND (b.category_id IS NULL OR t.category_id = b.category_id)), 0) AS spent
       FROM budgets b
       LEFT JOIN categories c ON c.id = b.category_id
      WHERE b.category_id IS NULL OR c.id IS NOT NULL
      ORDER BY b.category_id IS NOT NULL, c.sort_order`,
    from,
    to
  );
  // A sample budget and the user's own for the same category: the user's wins.
  const own = new Set(rows.filter((r) => !isSampleBudget(r.id)).map((r) => r.category_id));
  return rows.filter((r) => !isSampleBudget(r.id) || !own.has(r.category_id)).map((r) => ({
    id: r.id,
    categoryId: r.category_id,
    amount: r.amount,
    name: r.name,
    icon: r.icon,
    color: r.color,
    spent: Math.round(r.spent * 100) / 100,
  }));
}

/** Sample budgets (`sample_budget_*`) stay on this phone and make way for the user's own. */
const isSampleBudget = (id: string) => id.startsWith('sample_');

/** Creates or changes the budget for a category (null for overall), replacing a sample one. */
export async function setBudget(db: SQLiteDatabase, categoryId: string | null, amount: number) {
  await db.runAsync("DELETE FROM budgets WHERE id LIKE 'sample\\_%' ESCAPE '\\' AND category_id IS ?", categoryId);
  await db.runAsync(
    `INSERT INTO budgets (id, category_id, amount, created_at) VALUES (?, ?, ?, ?)
     ON CONFLICT (id) DO UPDATE SET amount = excluded.amount`,
    budgetId(categoryId),
    categoryId,
    amount,
    new Date().toISOString()
  );
}

export async function deleteBudget(db: SQLiteDatabase, id: string) {
  await db.runAsync('DELETE FROM budgets WHERE id = ?', id);
}

/** Share of the budget used, 0 when nothing is budgeted. */
export function budgetUsed(b: Pick<BudgetProgress, 'amount' | 'spent'>): number {
  return b.amount > 0 ? b.spent / b.amount : 0;
}
