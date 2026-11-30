// Run with `npm test`. A backup file made by either app must restore in the other with nothing lost:
// the web side uses its real reducer, the phone side its real import and export on a migrated SQLite database.
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { buildBackup, importBackup } from '../../mobile/src/db/backup.ts';
import { migratedTestDb } from '../../mobile/src/db/test-db.ts';
import { appReducer } from '../context/appReducer.js';
import { DEFAULT_CATEGORIES, INCOME_CATEGORIES } from './categories.js';
import { EPOCH } from './syncFormat.js';

const FOOD = DEFAULT_CATEGORIES[0];
const SALARY = INCOME_CATEGORIES[0];

/** Web data built the way the web app builds it: through its reducer. */
function webData() {
  const start = {
    settings: { currency: 'INR', onboardStep: 3, profileName: 'Mathi', splitBankDeduction: 'my_share', splitPeople: ['Asha'] },
    accounts: [
      { id: 'bank', name: 'HDFC Savings', type: 'bank', subType: 'savings', balance: 50000 },
      { id: 'cc', name: 'ICICI Card', type: 'card', subType: 'credit', balance: -1000, billingDate: 15, dueDate: 5, creditLimit: 100000 },
    ],
    transactions: [],
    categories: { expense: DEFAULT_CATEGORIES, income: INCOME_CATEGORIES },
    plannedPayments: [],
    splitLedger: [],
    budgets: [],
    syncMeta: { deleted: [], settingsUpdatedAt: EPOCH },
  };
  return [
    { type: 'ADD_SUBCATEGORY', payload: { categoryId: FOOD.id, subcategory: { name: 'Street food' } } },
    { type: 'ADD_TRANSACTION', payload: { type: 'expense', amount: 900, accountId: 'bank', categoryId: FOOD.id, date: '2026-11-20', note: 'dinner', isSplit: true, splitAmount: 600 } },
    { type: 'ADD_TRANSACTION', payload: { type: 'expense', amount: 2500, accountId: 'cc', categoryId: FOOD.id, date: '2026-11-21', note: 'groceries', paymentApp: 'GPay' } },
    { type: 'ADD_TRANSACTION', payload: { type: 'income', amount: 80000, accountId: 'bank', categoryId: SALARY.id, date: '2026-11-01', note: 'salary' } },
    { type: 'ADD_TRANSACTION', payload: { type: 'transfer', amount: 3500, fromAccountId: 'bank', toAccountId: 'cc', date: '2026-11-25', note: 'card bill' } },
    { type: 'ADD_PLANNED_PAYMENT', payload: { name: 'Rent', amount: 15000, frequency: 'monthly', nextDate: '2026-12-01', accountId: 'bank', categoryId: FOOD.id, enabled: true } },
    { type: 'ADD_SPLIT_ENTRIES', payload: [{ type: 'split_paid', person: 'Asha', amount: 600, date: '2026-11-20', note: 'dinner' }] },
    { type: 'SET_BUDGET', payload: { amount: 30000 } },
    { type: 'SET_BUDGET', payload: { categoryId: FOOD.id, amount: 5000 } },
  ].reduce(appReducer, start);
}

/** What the web app's "Export data" writes (Preferences → buildExportData), as read back from the file. */
function webBackup(state) {
  const file = {
    _app: 'SpendTrak',
    _version: 'test',
    _exportedAt: new Date().toISOString(),
    settings: { ...state.settings, onboardStep: undefined },
    accounts: state.accounts,
    transactions: state.transactions,
    categories: state.categories,
    plannedPayments: state.plannedPayments,
    splitLedger: state.splitLedger,
    budgets: state.budgets,
  };
  return JSON.parse(JSON.stringify(file));
}

async function phoneBackup(db) {
  return JSON.parse(JSON.stringify(await buildBackup(db, 'test')));
}

/** The fields both apps must agree on, in a stable order. */
function essentials(state) {
  const byId = (a, b) => a.id.localeCompare(b.id);
  return {
    accounts: state.accounts.map((a) => ({
      id: a.id, name: a.name, type: a.type, subType: a.subType ?? null, balance: a.balance,
      creditLimit: a.creditLimit ?? null, billingDate: a.billingDate ?? null, dueDate: a.dueDate ?? null,
    })).sort(byId),
    transactions: state.transactions.map((t) => ({
      id: t.id, type: t.type, amount: t.amount, date: t.date, note: t.note ?? null,
      accountId: t.accountId ?? null, fromAccountId: t.fromAccountId ?? null, toAccountId: t.toAccountId ?? null,
      categoryId: t.type === 'transfer' ? null : (t.categoryId ?? null),
      isSplit: !!t.isSplit, splitAmount: t.isSplit ? t.splitAmount : null, deductMyShare: !!t.deductMyShare,
      paymentApp: t.paymentApp ?? null,
    })).sort(byId),
    budgets: state.budgets.map((b) => ({ id: b.id, categoryId: b.categoryId ?? null, amount: b.amount })).sort(byId),
    plannedPayments: state.plannedPayments.map((p) => ({ id: p.id, name: p.name, amount: p.amount, frequency: p.frequency, nextDate: p.nextDate, accountId: p.accountId })).sort(byId),
    splitLedger: state.splitLedger.map((e) => ({ id: e.id, type: e.type, person: e.person, amount: e.amount })).sort(byId),
    subcategories: Object.fromEntries(state.categories.expense.map((c) => [c.id, (c.subcategories || []).map((s) => s.name)])),
  };
}

const emptyWeb = () => ({
  settings: { currency: 'INR', onboardStep: 3 },
  accounts: [],
  transactions: [],
  categories: { expense: DEFAULT_CATEGORIES, income: INCOME_CATEGORIES },
  plannedPayments: [],
  splitLedger: [],
  budgets: [],
  syncMeta: { deleted: [], settingsUpdatedAt: EPOCH },
});

describe('backups between the web app and the phone', () => {
  test('a web backup restored on the phone, and backed up again, comes back to the web unchanged', async () => {
    const web = webData();
    // The split dinner took only my share (300) from the bank.
    assert.equal(web.accounts.find((a) => a.id === 'bank').balance, 50000 - 300 + 80000 - 3500);

    const phone = await migratedTestDb();
    const summary = await importBackup(phone, webBackup(web), 'replace');
    assert.deepEqual(summary, { accounts: 2, transactions: 4, plannedPayments: 1, splitEntries: 1 });

    const restored = appReducer(emptyWeb(), { type: 'IMPORT_DATA', payload: await phoneBackup(phone) });
    assert.deepEqual(essentials(restored), essentials(web));
    const dinner = restored.transactions.find((t) => t.note === 'dinner');
    assert.equal(dinner.deductMyShare, true);
    assert.equal(dinner.splitAmount, 600);
    assert.ok(restored.categories.expense.find((c) => c.id === FOOD.id).subcategories.some((s) => s.name === 'Street food'));
    assert.equal(restored.accounts.find((a) => a.id === 'cc').billingDate, 15);
    assert.equal(restored.settings.splitBankDeduction, 'my_share');
    assert.equal(restored.settings.profileName, 'Mathi');
  });

  test('merging the same backup again adds nothing and moves no balance, on either app', async () => {
    const web = webData();
    const phone = await migratedTestDb();
    await importBackup(phone, webBackup(web), 'replace');
    const once = await phoneBackup(phone);

    const again = await importBackup(phone, webBackup(web), 'merge');
    assert.deepEqual(again, { accounts: 0, transactions: 0, plannedPayments: 0, splitEntries: 0 });
    assert.deepEqual(essentials(await phoneBackup(phone)), essentials(once));

    const merged = appReducer(web, { type: 'MERGE_IMPORT_DATA', payload: await phoneBackup(phone) });
    assert.deepEqual(essentials(merged), essentials(web));
  });

  test("a phone's new spending merges into the web with the right balances", async () => {
    const web = webData();
    const phone = await migratedTestDb();
    await importBackup(phone, webBackup(web), 'replace');
    const fromPhone = await phoneBackup(phone);
    fromPhone.transactions.push({ id: 'phone-coffee', type: 'expense', amount: 150, accountId: 'bank', categoryId: FOOD.id, date: '2026-11-28', note: 'coffee' });
    fromPhone.accounts.find((a) => a.id === 'bank').balance -= 150;

    const merged = appReducer(web, { type: 'MERGE_IMPORT_DATA', payload: fromPhone });
    assert.equal(merged.transactions.length, web.transactions.length + 1);
    assert.equal(merged.accounts.find((a) => a.id === 'bank').balance, web.accounts.find((a) => a.id === 'bank').balance - 150);
  });
});
