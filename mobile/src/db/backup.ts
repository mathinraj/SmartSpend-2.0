/**
 * JSON backups in the web app's format, so a backup from either app restores into the other.
 * Web field names are kept (`billingDate`, `splitLedger`, ...) and missing values are written as null.
 */
import type { SQLiteDatabase } from 'expo-sqlite';

import { AVATARS } from '@/constants/avatars';
import { CURRENCIES } from '@/constants/currencies';
import { createAccount } from '@/db/accounts';
import { announceCommit } from '@/db/commits';
import { getSettings, writeSettings } from '@/db/settings';
import { readSnapshot } from '@/db/sync';
import { applyBalance, insertTransaction, listTransactions, type NewTransaction } from '@/db/transactions';
import { toDateKey } from '@/lib/format';
import {
  ACCOUNT_TYPES,
  FREQUENCIES,
  HOME_VIEWS,
  InvalidBackupError,
  SOURCES,
  SPLIT_MODES,
  SPLIT_TYPES,
  THEMES,
  TXN_TYPES,
  bool,
  dateKey,
  day,
  isObject,
  list,
  num,
  oneOf,
  snapshotToFile,
  text,
} from '@/lib/sync-format';

export { InvalidBackupError };

/** The whole database as a backup file (sample data included, as the user sees it). */
export async function buildBackup(db: SQLiteDatabase, appVersion: string) {
  const snapshot = await readSnapshot(db, { includeSample: true });
  return snapshotToFile(snapshot, { appVersion, exportedAt: new Date().toISOString() });
}

function csvCell(value: string | number | null | undefined): string {
  if (value == null) return '';
  const s = String(value);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** Transactions as CSV for spreadsheets, oldest last. */
export async function buildTransactionsCsv(db: SQLiteDatabase): Promise<string> {
  const rows = await listTransactions(db);
  const header = ['Date', 'Time', 'Type', 'Amount', 'Category', 'Subcategory', 'Account', 'From Account', 'To Account', 'Note', 'Payment App'];
  const lines = rows.map((t) =>
    [t.date, t.time, t.type, t.amount, t.categoryName, t.subcategoryName, t.accountName, t.fromAccountName, t.toAccountName, t.note, t.paymentApp]
      .map(csvCell)
      .join(',')
  );
  return [header.join(','), ...lines].join('\n');
}

// ---- Import --------------------------------------------------------------------------------------

const TIME_RE = /^\d{2}:\d{2}$/;

export interface ImportSummary {
  accounts: number;
  transactions: number;
  plannedPayments: number;
  splitEntries: number;
}

/**
 * Restores a backup. `replace` wipes accounts, transactions, planned payments, and splits first (and
 * categories, if the backup has them). `merge` only adds records whose IDs are new; new transactions
 * update balances of accounts that already existed, while new accounts keep their backed-up balance.
 */
export async function importBackup(db: SQLiteDatabase, data: unknown, mode: 'replace' | 'merge'): Promise<ImportSummary> {
  if (!isObject(data) || (!data._app && !Array.isArray(data.accounts) && !Array.isArray(data.transactions))) {
    throw new InvalidBackupError("This file isn't a SpendTrak backup.");
  }

  const summary: ImportSummary = { accounts: 0, transactions: 0, plannedPayments: 0, splitEntries: 0 };
  const categories = isObject(data.categories) ? data.categories : null;
  const expenseCats = list(categories?.expense);
  const incomeCats = list(categories?.income);
  const settingsData = isObject(data.settings) ? data.settings : {};

  // Exclusive for the same reason as `loadSampleData`: a restore onto an empty phone makes screens write
  // settings while it runs, which would roll a shared-connection transaction back half-way.
  await db.withExclusiveTransactionAsync(async (txn) => {
    await txn.execAsync('PRAGMA busy_timeout = 5000');
    const existing = async (table: string) =>
      new Set((await txn.getAllAsync<{ id: string }>(`SELECT id FROM ${table}`)).map((r) => r.id));

    if (mode === 'replace') {
      // `WHERE 1` avoids SQLite's truncate shortcut, which skips the change events screens refresh on.
      await txn.execAsync(
        'DELETE FROM transactions WHERE 1; DELETE FROM accounts WHERE 1; DELETE FROM planned_payments WHERE 1; DELETE FROM split_entries WHERE 1; DELETE FROM budgets WHERE 1;'
      );
      if (expenseCats.length > 0 && incomeCats.length > 0) {
        await txn.execAsync('DELETE FROM subcategories WHERE 1; DELETE FROM categories WHERE 1;');
      }
    }

    // Categories
    const catIds = await existing('categories');
    const subIds = await existing('subcategories');
    for (const [kind, cats] of [['expense', expenseCats], ['income', incomeCats]] as const) {
      for (const [i, c] of cats.entries()) {
        const id = text(c.id);
        const name = text(c.name);
        if (!id || !name) continue;
        if (!catIds.has(id)) {
          await txn.runAsync(
            'INSERT INTO categories (id, kind, name, icon, color, sort_order) VALUES (?, ?, ?, ?, ?, ?)',
            id,
            kind,
            name,
            text(c.icon) ?? '📦',
            text(c.color) ?? '#B2BEC3',
            i
          );
          catIds.add(id);
        }
        for (const [j, s] of list(c.subcategories).entries()) {
          const subId = text(s.id);
          const subName = text(s.name);
          if (!subId || !subName || subIds.has(subId)) continue;
          await txn.runAsync(
            'INSERT INTO subcategories (id, category_id, name, sort_order) VALUES (?, ?, ?, ?)',
            subId,
            id,
            subName,
            j
          );
          subIds.add(subId);
        }
      }
    }

    // Custom account types are needed by the accounts below, so they merge in either mode.
    const current = await getSettings(txn);
    const customTypes = [...current.customAccountTypes];
    for (const t of list(settingsData.customAccountTypes)) {
      const id = text(t.id);
      const label = text(t.label);
      if (id && label && !customTypes.some((c) => c.id === id)) customTypes.push({ id, label, icon: text(t.icon) ?? '🪙' });
    }

    // Accounts
    const localAccounts = await existing('accounts');
    const accountIds = new Set(localAccounts);
    for (const a of list(data.accounts)) {
      const id = text(a.id);
      const name = text(a.name);
      if (!id || !name || accountIds.has(id)) continue;
      const type = oneOf(a.type, ACCOUNT_TYPES) ?? 'custom';
      const isCredit = type === 'card' && a.subType === 'credit';
      const customType = type === 'custom' ? customTypes.find((t) => t.id === a.customTypeId) : undefined;
      await createAccount(txn, {
        id,
        name,
        type,
        subType: text(a.subType),
        balance: num(a.balance) ?? 0,
        icon: text(a.icon) ?? customType?.icon ?? null,
        customTypeId: customType?.id ?? null,
        logoUrl: text(a.logoUrl),
        color: text(a.color),
        creditLimit: isCredit ? num(a.creditLimit) : null,
        billingDay: isCredit ? day(a.billingDate ?? a.billingDay) : null,
        dueDay: isCredit ? day(a.dueDate ?? a.dueDay) : null,
      });
      accountIds.add(id);
      summary.accounts += 1;
    }

    // Transactions
    const txnIds = await existing('transactions');
    for (const t of list(data.transactions)) {
      const id = text(t.id);
      const type = oneOf(t.type, TXN_TYPES);
      const amount = num(t.amount);
      const date = dateKey(t.date);
      if (!id || !type || !amount || amount <= 0 || !date || txnIds.has(id)) continue;
      const input: NewTransaction = {
        id,
        type,
        amount,
        accountId: type === 'transfer' ? null : text(t.accountId),
        fromAccountId: type === 'transfer' ? text(t.fromAccountId) : null,
        toAccountId: type === 'transfer' ? text(t.toAccountId) : null,
        categoryId: type === 'transfer' ? null : text(t.categoryId),
        subcategoryId: type === 'expense' ? text(t.subcategoryId) : null,
        note: text(t.note),
        date,
        time: typeof t.time === 'string' && TIME_RE.test(t.time) ? t.time : null,
        isSplit: t.isSplit === true,
        splitAmount: num(t.splitAmount) || null,
        deductMyShare: t.isSplit === true && t.deductMyShare === true,
        source: oneOf(t.source, SOURCES) ?? 'import',
        sourceRef: text(t.sourceRef),
        paymentApp: text(t.paymentApp),
      };
      await insertTransaction(txn, input);
      txnIds.add(id);
      summary.transactions += 1;

      if (mode === 'merge') {
        // Backed-up balances of newly imported accounts already include this transaction.
        const local = (accountId: string | null) => (accountId && localAccounts.has(accountId) ? accountId : null);
        await applyBalance(
          txn,
          { ...input, accountId: local(input.accountId), fromAccountId: local(input.fromAccountId), toAccountId: local(input.toAccountId) },
          1
        );
      }
    }

    // Planned payments
    const plannedIds = await existing('planned_payments');
    for (const p of list(data.plannedPayments)) {
      const id = text(p.id);
      const name = text(p.name);
      const amount = num(p.amount);
      const nextDate = dateKey(p.nextDate);
      if (!id || !name || !amount || amount <= 0 || !nextDate || plannedIds.has(id)) continue;
      await txn.runAsync(
        `INSERT INTO planned_payments
           (id, name, amount, account_id, category_id, frequency, next_date, note, enabled, last_paid_date, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        id,
        name,
        amount,
        text(p.accountId),
        text(p.categoryId),
        oneOf(p.frequency, FREQUENCIES) ?? 'monthly',
        nextDate,
        text(p.note),
        p.enabled === false ? 0 : 1,
        dateKey(p.lastPaidDate),
        text(p.createdAt) ?? new Date().toISOString()
      );
      plannedIds.add(id);
      summary.plannedPayments += 1;
    }

    // Split ledger
    const splitIds = await existing('split_entries');
    const people = new Set<string>();
    for (const e of list(data.splitLedger)) {
      const id = text(e.id);
      const type = oneOf(e.type, SPLIT_TYPES);
      const person = text(e.person);
      const amount = num(e.amount);
      if (!id || !type || !person || !amount || amount <= 0 || splitIds.has(id)) continue;
      const direction = type === 'settlement' ? (oneOf(e.direction, ['received', 'paid']) ?? 'received') : null;
      await txn.runAsync(
        `INSERT INTO split_entries (id, type, person, amount, direction, note, date, transaction_id, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        id,
        type,
        person,
        amount,
        direction,
        text(e.note),
        dateKey(e.date) ?? dateKey(e.createdAt) ?? toDateKey(new Date()),
        text(e.transactionId),
        text(e.createdAt) ?? new Date().toISOString()
      );
      splitIds.add(id);
      people.add(person);
      summary.splitEntries += 1;
    }

    // Budgets
    const budgetIds = await existing('budgets');
    for (const b of list(data.budgets)) {
      const id = text(b.id);
      const amount = num(b.amount);
      if (!id || !amount || amount <= 0 || budgetIds.has(id)) continue;
      await txn.runAsync(
        'INSERT INTO budgets (id, category_id, amount, created_at) VALUES (?, ?, ?, ?)',
        id,
        text(b.categoryId),
        amount,
        text(b.createdAt) ?? new Date().toISOString()
      );
      budgetIds.add(id);
    }

    // Settings: data and display ones; onboarding, lock, and reminders stay as they are on this phone.
    const importedPeople = Array.isArray(settingsData.splitPeople)
      ? settingsData.splitPeople.filter((p): p is string => typeof p === 'string' && p.trim() !== '')
      : [];
    const splitPeople = [...new Set([...current.splitPeople, ...importedPeople, ...people])];
    if (mode === 'replace') {
      const currency = CURRENCIES.some((c) => c.code === settingsData.currency)
        ? (settingsData.currency as string)
        : current.currency;
      await writeSettings(txn, {
        currency,
        profileName: text(settingsData.profileName) ?? current.profileName,
        avatarId: AVATARS.some((av) => av.id === settingsData.avatarId) ? (settingsData.avatarId as string) : current.avatarId,
        splitPeople,
        splitBankDeduction: oneOf(settingsData.splitBankDeduction, SPLIT_MODES) ?? current.splitBankDeduction,
        splitExpenseRecord: oneOf(settingsData.splitExpenseRecord, SPLIT_MODES) ?? current.splitExpenseRecord,
        theme: oneOf(settingsData.theme, THEMES) ?? current.theme,
        homeView: oneOf(settingsData.homeView, HOME_VIEWS) ?? current.homeView,
        showBalanceStats: bool(settingsData.showBalanceStats) ?? current.showBalanceStats,
        showAccountsOnHome: bool(settingsData.showAccountsOnHome) ?? current.showAccountsOnHome,
        showSplitOnHome: bool(settingsData.showSplitOnHome) ?? current.showSplitOnHome,
        excludeCCFromBalance: bool(settingsData.excludeCCFromBalance) ?? current.excludeCCFromBalance,
        hideBalances: bool(settingsData.hideBalances) ?? current.hideBalances,
        defaultTxnType: oneOf(settingsData.defaultTxnType, TXN_TYPES) ?? current.defaultTxnType,
        customAccountTypes: customTypes,
        paymentApps: Array.isArray(settingsData.paymentApps)
          ? settingsData.paymentApps.filter((a): a is string => typeof a === 'string' && a.trim() !== '')
          : current.paymentApps,
        trackPaymentApp: bool(settingsData.trackPaymentApp) ?? current.trackPaymentApp,
      });
    } else {
      await writeSettings(txn, { splitPeople, customAccountTypes: customTypes });
    }
  });
  announceCommit();

  return summary;
}
