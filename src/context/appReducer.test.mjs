// Run with `npm test`. Checks the web app's state changes, above all that account balances stay right.
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { SAMPLE_ACCOUNT_IDS } from '../utils/sampleData.js';
import { EPOCH } from '../utils/syncFormat.js';
import { appReducer, initialSettings, trackedReducer } from './appReducer.js';

function webState(parts = {}) {
  return {
    settings: { currency: 'INR', onboardStep: 3, profileName: 'Mathi' },
    accounts: [
      { id: 'bank', name: 'Bank', type: 'bank', balance: 10000 },
      { id: 'card', name: 'Card', type: 'credit_card', balance: 0 },
    ],
    transactions: [],
    categories: {
      expense: [
        { id: 'food', name: 'Food', icon: '🍔', color: '#f00', subcategories: [{ id: 'cafe', name: 'Cafe' }, { id: 'lunch', name: 'Lunch' }] },
        { id: 'shopping', name: 'Shopping', icon: '🛍️', color: '#0f0', subcategories: [] },
      ],
      income: [{ id: 'salary', name: 'Salary', icon: '💰', color: '#00f', subcategories: [] }],
    },
    plannedPayments: [],
    splitLedger: [],
    budgets: [],
    syncMeta: { deleted: [], settingsUpdatedAt: EPOCH },
    ...parts,
  };
}

const run = (state, ...actions) => actions.reduce(appReducer, state);
const balance = (state, id) => state.accounts.find((a) => a.id === id).balance;
const byNote = (state, note) => state.transactions.find((t) => t.note === note);

function expense(amount, extra = {}) {
  return { type: 'ADD_TRANSACTION', payload: { type: 'expense', amount, accountId: 'bank', categoryId: 'food', date: '2026-11-20', note: 'lunch', ...extra } };
}

describe('transactions move account balances', () => {
  test('expenses, income and transfers', () => {
    const s = run(
      webState(),
      expense(500),
      { type: 'ADD_TRANSACTION', payload: { type: 'income', amount: 2000, accountId: 'bank', categoryId: 'salary', date: '2026-11-01', note: 'pay' } },
      { type: 'ADD_TRANSACTION', payload: { type: 'transfer', amount: 300, fromAccountId: 'bank', toAccountId: 'card', date: '2026-11-21', note: 'bill' } }
    );
    assert.equal(balance(s, 'bank'), 10000 - 500 + 2000 - 300);
    assert.equal(balance(s, 'card'), 300);
    assert.equal(s.transactions.length, 3);
    assert.ok(s.transactions.every((t) => t.id && t.createdAt));
  });

  test('editing reverses the old amount and account, then applies the new ones', () => {
    let s = run(webState(), expense(500));
    const id = byNote(s, 'lunch').id;
    s = run(s, { type: 'UPDATE_TRANSACTION', payload: { id, amount: 800, accountId: 'card' } });
    assert.equal(balance(s, 'bank'), 10000);
    assert.equal(balance(s, 'card'), -800);
    assert.equal(s.transactions.length, 1);
  });

  test('deleting gives the money back', () => {
    let s = run(webState(), expense(500));
    s = run(s, { type: 'DELETE_TRANSACTION', payload: byNote(s, 'lunch').id });
    assert.equal(balance(s, 'bank'), 10000);
    assert.deepEqual(s.transactions, []);
  });

  test('a split expense takes only my share when the bank deduction setting says so, also on edit and delete', () => {
    const shared = { isSplit: true, splitAmount: 600 };
    let mine = run(webState({ settings: { ...webState().settings, splitBankDeduction: 'my_share' } }), expense(900, shared));
    assert.equal(balance(mine, 'bank'), 10000 - 300);
    const id = byNote(mine, 'lunch').id;
    // Switching the setting later doesn't change how an existing expense was recorded.
    mine = run(mine, { type: 'UPDATE_SETTINGS', payload: { splitBankDeduction: 'full' } }, { type: 'UPDATE_TRANSACTION', payload: { id, amount: 1200 } });
    assert.equal(balance(mine, 'bank'), 10000 - 600);
    mine = run(mine, { type: 'DELETE_TRANSACTION', payload: id });
    assert.equal(balance(mine, 'bank'), 10000);

    const full = run(webState({ settings: { ...webState().settings, splitBankDeduction: 'full' } }), expense(900, shared));
    assert.equal(balance(full, 'bank'), 10000 - 900);
  });

  test('editing or deleting a transaction that is gone changes nothing', () => {
    const s = webState();
    assert.equal(run(s, { type: 'UPDATE_TRANSACTION', payload: { id: 'missing', amount: 1 } }), s);
    assert.equal(run(s, { type: 'DELETE_TRANSACTION', payload: 'missing' }), s);
  });
});

describe('budgets', () => {
  test('one budget per category (or overall); setting it again changes the amount', () => {
    const s = run(
      webState(),
      { type: 'SET_BUDGET', payload: { amount: 30000 } },
      { type: 'SET_BUDGET', payload: { categoryId: 'food', amount: 4000 } },
      { type: 'SET_BUDGET', payload: { categoryId: 'food', amount: 5000 } }
    );
    assert.deepEqual(
      s.budgets.map((b) => [b.id, b.categoryId, b.amount]),
      [['budget_overall', null, 30000], ['budget_food', 'food', 5000]]
    );
  });

  test("the user's own budget replaces a sample one, and deleting a category deletes its budget", () => {
    let s = run(webState({ budgets: [{ id: 'sample_budget_food', categoryId: 'food', amount: 6000 }] }), { type: 'SET_BUDGET', payload: { categoryId: 'food', amount: 4000 } });
    assert.deepEqual(s.budgets.map((b) => b.id), ['budget_food']);
    s = run(s, { type: 'SET_BUDGET', payload: { categoryId: 'shopping', amount: 2000 } }, { type: 'DELETE_CATEGORY', payload: 'food' });
    assert.deepEqual(s.budgets.map((b) => b.id), ['budget_shopping']);
    s = run(s, { type: 'DELETE_BUDGET', payload: 'budget_shopping' });
    assert.deepEqual(s.budgets, []);
  });
});

describe('sample data', () => {
  test("loading and removing it leaves the user's own data and balances as they were", () => {
    const before = run(webState(), expense(500), { type: 'SET_BUDGET', payload: { categoryId: 'food', amount: 4000 } });
    const loaded = run(before, { type: 'LOAD_SAMPLE_DATA' });
    assert.ok(loaded.accounts.some((a) => SAMPLE_ACCOUNT_IDS.includes(a.id)));
    assert.ok(loaded.transactions.length > before.transactions.length);
    // Food already has the user's budget, so the sample one for food isn't added.
    assert.deepEqual(loaded.budgets.filter((b) => b.categoryId === 'food').map((b) => b.id), ['budget_food']);
    assert.ok(loaded.budgets.some((b) => b.id.startsWith('sample_')));

    const removed = run(loaded, { type: 'REMOVE_SAMPLE_DATA' });
    assert.deepEqual(removed.accounts, before.accounts);
    assert.deepEqual(removed.transactions, before.transactions);
    assert.deepEqual(removed.budgets, before.budgets);
    assert.deepEqual(removed.plannedPayments, before.plannedPayments);
    assert.deepEqual(removed.splitLedger, before.splitLedger);
  });
});

describe('split money', () => {
  test('money a friend pays back into an account is recorded as income there', () => {
    const s = run(webState(), { type: 'ADD_SPLIT_OWE', payload: { person: 'Asha', amount: 250, date: '2026-11-20', accountId: 'bank' } });
    assert.equal(s.splitLedger[0].type, 'split_owed');
    assert.equal(s.splitLedger[0].person, 'Asha');
    assert.equal('accountId' in s.splitLedger[0], false);
    assert.equal(s.transactions[0].type, 'income');
    assert.equal(balance(s, 'bank'), 10250);
  });

  test('settling up moves the account in the right direction, or only the ledger without one', () => {
    const settle = (direction, accountId) => ({ type: 'RECORD_SETTLEMENT', payload: { person: 'Ravi', amount: 400, direction, accountId } });
    assert.equal(balance(run(webState(), settle('received', 'bank')), 'bank'), 10400);
    assert.equal(balance(run(webState(), settle('paid', 'bank')), 'bank'), 9600);

    const ledgerOnly = run(webState(), settle('paid', null));
    assert.equal(balance(ledgerOnly, 'bank'), 10000);
    assert.deepEqual(ledgerOnly.transactions, []);
    assert.equal(ledgerOnly.splitLedger[0].type, 'settlement');
  });
});

describe('restoring a backup', () => {
  test('replace takes the backup as it is but keeps this browser\'s onboarding and sync state', () => {
    const local = webState({ syncMeta: { deleted: [{ table: 'transactions', id: 'x', deletedAt: '2026-11-01T00:00:00.000Z' }], settingsUpdatedAt: EPOCH } });
    const backup = { settings: { currency: 'USD', onboardStep: undefined }, accounts: [{ id: 'other', name: 'Other', type: 'bank', balance: 5 }], transactions: [] };
    const s = run(local, { type: 'IMPORT_DATA', payload: backup });
    assert.equal(s.settings.currency, 'USD');
    assert.equal(s.settings.onboardStep, 3);
    assert.deepEqual(s.accounts, backup.accounts);
    assert.deepEqual(s.categories, local.categories);
    assert.equal(s.syncMeta, local.syncMeta);
  });

  test("merge adds only what's new, without counting the backup's spending twice", () => {
    const local = run(webState(), expense(500, { note: 'already here' }));
    const existing = byNote(local, 'already here');
    const backup = {
      accounts: [
        { id: 'bank', name: 'Bank (renamed)', type: 'bank', balance: 999999 },
        { id: 'wallet', name: 'Wallet', type: 'wallet', balance: 700 },
      ],
      transactions: [
        existing,
        { id: 'new-bank', type: 'expense', amount: 200, accountId: 'bank', categoryId: 'food', date: '2026-11-22', note: 'new on bank' },
        // The wallet's backed-up balance (700) already includes this one.
        { id: 'new-wallet', type: 'expense', amount: 100, accountId: 'wallet', categoryId: 'food', date: '2026-11-22', note: 'new on wallet' },
      ],
      categories: { expense: [{ id: 'food', subcategories: [{ id: 'cafe', name: 'Cafe' }, { id: 'snacks', name: 'Snacks' }] }], income: [] },
      budgets: [{ id: 'budget_overall', categoryId: null, amount: 25000 }],
    };
    const s = run(local, { type: 'MERGE_IMPORT_DATA', payload: backup });

    assert.equal(balance(s, 'bank'), 10000 - 500 - 200);
    assert.equal(s.accounts.find((a) => a.id === 'bank').name, 'Bank (renamed)');
    assert.equal(balance(s, 'wallet'), 700);
    assert.equal(s.transactions.length, 3);
    assert.deepEqual(s.categories.expense.find((c) => c.id === 'food').subcategories.map((x) => x.id), ['cafe', 'lunch', 'snacks']);
    assert.deepEqual(s.budgets.map((b) => b.id), ['budget_overall']);
  });
});

describe('change tracking for sync', () => {
  test('edits are stamped and deletions are remembered; sync merges and resets are not stamped', () => {
    let s = [expense(500)].reduce(trackedReducer, webState());
    const added = byNote(s, 'lunch');
    assert.ok(added.updatedAt);

    s = trackedReducer(s, { type: 'DELETE_TRANSACTION', payload: added.id });
    assert.deepEqual(
      s.syncMeta.deleted.map((d) => [d.table, d.id]),
      [['transactions', added.id]]
    );

    const reset = trackedReducer(s, { type: 'RESET_DATA' });
    assert.equal(reset.settings, initialSettings);
    assert.deepEqual(reset.syncMeta.deleted, []);
  });

  test('an action that changes nothing returns the same state', () => {
    const s = webState();
    assert.equal(trackedReducer(s, { type: 'UNKNOWN' }), s);
  });
});

describe('categories', () => {
  test('subcategories reorder within their category', () => {
    const s = run(webState(), { type: 'REORDER_SUBCATEGORIES', payload: { categoryId: 'food', fromIndex: 1, toIndex: 0 } });
    assert.deepEqual(s.categories.expense[0].subcategories.map((x) => x.id), ['lunch', 'cafe']);
  });
});
