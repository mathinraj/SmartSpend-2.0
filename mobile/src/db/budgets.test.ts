/// <reference types="node" />
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { createAccount } from '@/db/accounts';
import { OVERALL_BUDGET_ID, budgetId, deleteBudget, listBudgets, setBudget } from '@/db/budgets';
import { deleteCategory } from '@/db/categories';
import { loadSampleData, removeSampleData } from '@/db/sample-data';
import { updateSettings } from '@/db/settings';
import { mergeIntoDb, readSnapshot } from '@/db/sync';
import { migratedTestDb } from '@/db/test-db';
import { addTransaction, type NewTransaction } from '@/db/transactions';
import { parseSyncFile, snapshotToFile } from '@/lib/sync-format';

const NOV = new Date(2026, 10, 17);

function expense(amount: number, extra: Partial<NewTransaction> = {}): NewTransaction {
  return {
    type: 'expense', amount, accountId: 'acc', fromAccountId: null, toAccountId: null, categoryId: 'food', subcategoryId: null,
    note: null, date: '2026-11-17', time: null, isSplit: false, splitAmount: null, deductMyShare: false, source: 'manual',
    sourceRef: null, paymentApp: null, ...extra,
  };
}

async function device() {
  const db = await migratedTestDb();
  await createAccount(db, { id: 'acc', name: 'HDFC', type: 'bank', subType: null, balance: 10000, icon: null, color: null, creditLimit: null, billingDay: null, dueDay: null, customTypeId: null, logoUrl: null });
  return db;
}

describe('budgets', () => {
  test("count this month's expenses, overall and per category", async () => {
    const db = await device();
    await setBudget(db, null, 5000);
    await setBudget(db, 'food', 1000);
    await addTransaction(db, expense(300));
    await addTransaction(db, expense(200, { categoryId: 'transport' }));
    await addTransaction(db, expense(999, { date: '2026-10-31' })); // last month
    await addTransaction(db, { ...expense(5000), type: 'income', categoryId: 'income_salary' });

    const [overall, food] = await listBudgets(db, NOV);
    assert.equal(overall.id, OVERALL_BUDGET_ID);
    assert.equal(overall.spent, 500);
    assert.equal(food.id, budgetId('food'));
    assert.equal(food.name, 'Food & Dining');
    assert.equal(food.spent, 300);
  });

  test('count split expenses the way Analytics does', async () => {
    const db = await device();
    await setBudget(db, 'food', 1000);
    await addTransaction(db, expense(900, { isSplit: true, splitAmount: 600 }));
    assert.equal((await listBudgets(db, NOV))[0].spent, 300);
    await updateSettings(db, { splitExpenseRecord: 'full' });
    assert.equal((await listBudgets(db, NOV))[0].spent, 900);
  });

  test('setting a budget again changes it, and deleting the category removes it', async () => {
    const db = await device();
    await setBudget(db, 'food', 1000);
    await setBudget(db, 'food', 1500);
    assert.deepEqual((await listBudgets(db, NOV)).map((b) => b.amount), [1500]);
    await deleteCategory(db, 'food');
    assert.equal((await listBudgets(db, NOV)).length, 0);
    const tombstone = await db.getFirstAsync<{ tbl: string }>('SELECT tbl FROM deleted_records WHERE id = ?', budgetId('food'));
    assert.equal(tombstone?.tbl, 'budgets');
  });

  test('sample budgets load, make way for your own, never sync, and go with the sample data', async () => {
    const db = await device();
    await setBudget(db, 'shopping', 999);
    await loadSampleData(db);
    const loaded = await listBudgets(db);
    assert.ok(loaded.some((b) => b.id === 'sample_budget_food'));
    assert.equal(loaded.find((b) => b.categoryId === 'shopping')?.amount, 999, 'your own budget stays');

    assert.deepEqual((await readSnapshot(db)).tables.budgets.map((b) => b.id), [budgetId('shopping')]);

    await setBudget(db, 'food', 2500);
    const food = (await listBudgets(db)).filter((b) => b.categoryId === 'food');
    assert.deepEqual(food.map((b) => [b.id, b.amount]), [[budgetId('food'), 2500]]);

    await removeSampleData(db);
    assert.deepEqual((await listBudgets(db)).map((b) => b.id).sort(), [budgetId('food'), budgetId('shopping')]);
  });

  test('sync between devices, including deletions', async () => {
    const phone = await device();
    const web = await device();
    await setBudget(phone, 'food', 1200);
    await setBudget(phone, null, 8000);

    const upload = async (from: typeof phone) =>
      parseSyncFile(JSON.parse(JSON.stringify(snapshotToFile(await readSnapshot(from), { appVersion: 't', exportedAt: '' }))));
    await mergeIntoDb(web, await upload(phone), false);
    assert.deepEqual((await listBudgets(web, NOV)).map((b) => [b.id, b.amount]), [
      [OVERALL_BUDGET_ID, 8000],
      [budgetId('food'), 1200],
    ]);

    await deleteBudget(web, budgetId('food'));
    await mergeIntoDb(phone, await upload(web), false);
    assert.deepEqual((await listBudgets(phone, NOV)).map((b) => b.id), [OVERALL_BUDGET_ID]);
  });
});
