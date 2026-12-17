/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { createAccount } from '@/db/accounts';
import { getCategoryMonthlyTotals, getSubcategoryTotals } from '@/db/analytics';
import { migratedTestDb } from '@/db/test-db';
import { addTransaction, type NewTransaction } from '@/db/transactions';

function expense(amount: number, date: string, extra: Partial<NewTransaction> = {}): NewTransaction {
  return {
    type: 'expense', amount, accountId: 'acc', fromAccountId: null, toAccountId: null, categoryId: 'food', subcategoryId: null,
    note: null, date, time: null, isSplit: false, splitAmount: null, deductMyShare: false, source: 'manual', sourceRef: null,
    paymentApp: null, ...extra,
  };
}

test('a category splits into its subcategories, and its months include empty ones', async () => {
  const db = await migratedTestDb();
  await createAccount(db, { id: 'acc', name: 'Bank', type: 'bank', subType: null, balance: 10000, icon: null, color: null, creditLimit: null, billingDay: null, dueDay: null, customTypeId: null, logoUrl: null });
  await addTransaction(db, expense(300, '2026-11-05', { subcategoryId: 'food_groceries' }));
  await addTransaction(db, expense(200, '2026-11-09', { subcategoryId: 'food_groceries' }));
  await addTransaction(db, expense(120, '2026-11-10'));
  await addTransaction(db, expense(80, '2026-09-02', { subcategoryId: 'food_delivery' }));
  await addTransaction(db, expense(999, '2026-11-11', { categoryId: 'shopping' }));

  const subs = await getSubcategoryTotals(db, 'expense', 'food', '2026-11-01', '2026-12-01', 'my_share');
  assert.deepEqual(subs.map((s) => [s.subcategoryId, s.total]), [['food_groceries', 500], [null, 120]]);
  assert.equal(subs[1].name, '');

  const months = await getCategoryMonthlyTotals(db, 'expense', 'food', '2026-09', '2026-12', 'my_share');
  assert.deepEqual(months, [
    { month: '2026-09', total: 80 },
    { month: '2026-10', total: 0 },
    { month: '2026-11', total: 620 },
    { month: '2026-12', total: 0 },
  ]);
});
