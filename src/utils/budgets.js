// Monthly budgets, overall (categoryId null) or per expense category. IDs come from what the budget
// limits, so the same budget set here and on the phone merges as one record (see mobile/src/db/budgets.ts).

export const OVERALL_BUDGET_ID = 'budget_overall';
export const budgetId = (categoryId) => (categoryId ? `budget_${categoryId}` : OVERALL_BUDGET_ID);

/** Sample budgets (`sample_budget_*`) stay in this browser and make way for the user's own. */
export const isSampleBudget = (b) => typeof b.id === 'string' && b.id.startsWith('sample_');

/** At this share of a budget the bar turns amber; past 100% it turns red. */
export const BUDGET_WARN_AT = 0.8;

const pad = (n) => String(n).padStart(2, '0');
const dateKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/** How much of an expense counts as your spending (same rule as Analytics and the phone). */
export function spentAmount(t, splitExpenseRecord = 'my_share') {
  if (!t.isSplit || !t.splitAmount) return t.amount;
  return splitExpenseRecord === 'full' ? t.amount : t.amount - (t.splitAmount || 0);
}

/**
 * Every budget with this month's spending against it: the overall budget first, then category budgets
 * in category order. Budgets for deleted categories are left out.
 */
export function budgetProgress(state, date = new Date()) {
  const from = dateKey(new Date(date.getFullYear(), date.getMonth(), 1));
  const to = dateKey(new Date(date.getFullYear(), date.getMonth() + 1, 1));
  const record = state.settings.splitExpenseRecord || 'my_share';
  const categories = state.categories?.expense || [];
  const spentByCategory = new Map();
  let total = 0;
  for (const t of state.transactions) {
    if (t.type !== 'expense' || !t.date || t.date < from || t.date >= to) continue;
    const amount = spentAmount(t, record);
    total += amount;
    spentByCategory.set(t.categoryId, (spentByCategory.get(t.categoryId) || 0) + amount);
  }
  const round2 = (n) => Math.round(n * 100) / 100;
  const order = new Map(categories.map((c, i) => [c.id, i]));
  const all = state.budgets || [];
  const own = new Set(all.filter((b) => !isSampleBudget(b)).map((b) => b.categoryId || null));
  return all
    .filter((b) => !b.categoryId || order.has(b.categoryId))
    .filter((b) => !isSampleBudget(b) || !own.has(b.categoryId || null))
    .map((b) => {
      const category = b.categoryId ? categories[order.get(b.categoryId)] : null;
      return {
        ...b,
        categoryId: b.categoryId || null,
        name: category ? category.name : 'All spending',
        icon: category ? category.icon : '🎯',
        spent: round2(b.categoryId ? spentByCategory.get(b.categoryId) || 0 : total),
      };
    })
    .sort((a, b) => (a.categoryId ? 1 : 0) - (b.categoryId ? 1 : 0) || (order.get(a.categoryId) ?? 0) - (order.get(b.categoryId) ?? 0));
}

export const budgetUsed = (b) => (b.amount > 0 ? b.spent / b.amount : 0);
