import assert from 'node:assert/strict';
import { test } from 'node:test';

import { createAccount } from '@/db/accounts';
import { ensureUncategorized, UNCATEGORIZED_IDS } from '@/db/categories';
import { updateSettings } from '@/db/settings';
import { addSmsTransaction, listSmsReview, setMerchantCategory, setSmsPicks, undoSmsAdd } from '@/db/sms';
import { migratedTestDb } from '@/db/test-db';
import { listTransactions } from '@/db/transactions';
import { merchantKey } from '@/lib/sms/categorize';
import { autoAddReady, buildChoice, ingestMessages, suggestFor } from '@/lib/sms/ingest';
import { addSelected, bulkCategoryKind, loadSmsReview } from '@/lib/sms/review';

const options = { ignoredSenders: [], autoAdd: false };
const at = (h: number, m = 0) => new Date(2026, 10, 18, h, m).getTime();

// Synthetic alerts from two banks the phone has no accounts for yet, so nothing can be added on its own.
const SWIGGY = 'INR 450.00 debited A/c no. XX4821 18-11-26, 14:07:51 UPI/P2M/600000000303/SWIGGY Not you? SMS BLOCKUPI Cust ID to 919951860002 Axis Bank';
const ZOMATO = 'INR 320.00 debited A/c no. XX4821 18-11-26, 20:11:02 UPI/P2M/600000000404/ZOMATO Not you? SMS BLOCKUPI Cust ID to 919951860002 Axis Bank';
const SALARY = 'INR 50,000.00 credited to A/c no. XX4821 on 18-11-26 by NEFT from ACME PVT LTD. Axis Bank';

test('picking an account and a category for several messages at once adds them together', async () => {
  const db = await migratedTestDb();
  await ingestMessages(
    db,
    [
      { id: 1, address: 'JD-AXISBK-S', body: SWIGGY, date: at(14, 8) },
      { id: 2, address: 'JD-AXISBK-S', body: ZOMATO, date: at(20, 12) },
      { id: 3, address: 'JD-AXISBK-S', body: SALARY, date: at(9, 30) },
    ],
    options
  );
  const items = await loadSmsReview(db);
  const spending = items.filter((i) => i.message.parsed?.kind === 'expense');
  assert.equal(spending.length, 2);
  assert.equal(bulkCategoryKind(spending), 'expense');
  assert.equal(bulkCategoryKind(items), null, 'spending and income together take no single category');

  // With no accounts yet, nothing is complete.
  assert.deepEqual(await addSelected(db, spending), { added: 0, incomplete: 2 });

  const bank = await createAccount(db, {
    name: 'Axis Savings', type: 'bank', subType: null, balance: 10000, icon: null, color: null, creditLimit: null, billingDay: null, dueDay: null, customTypeId: null, logoUrl: null,
  });
  // Picks are saved with the messages, so they're still there when the list is loaded again later.
  await setSmsPicks(db, spending.map((i) => i.message.id), { accountId: bank, categoryId: 'food', subcategoryId: null });
  const reloaded = (await loadSmsReview(db)).filter((i) => i.message.parsed?.kind === 'expense');
  assert.deepEqual(reloaded.map((i) => [i.suggestion.accountId, i.suggestion.categoryId]), [[bank, 'food'], [bank, 'food']]);

  const result = await addSelected(db, reloaded);
  assert.equal(result.added, 2);
  assert.equal(result.incomplete, 0);
  const added = await listTransactions(db, {});
  assert.deepEqual(added.map((t) => t.categoryId).sort(), ['food', 'food']);
  assert.equal((await listSmsReview(db)).filter((m) => m.status === 'pending').length, 1, 'the salary is still waiting');
});

test('your own rule beats a learned merchant, and with auto-categorize off nothing is suggested', async () => {
  const db = await migratedTestDb();
  await ingestMessages(db, [{ id: 1, address: 'JD-AXISBK-S', body: SWIGGY, date: at(14, 8) }], options);
  const [message] = await listSmsReview(db);
  const on = { enabled: true, rules: [], overrides: {} };

  assert.equal((await suggestFor(db, message, [], on)).categoryId, 'food', 'the built-in group');
  await setMerchantCategory(db, merchantKey('Swiggy'), 'shopping', null);
  assert.equal((await suggestFor(db, message, [], on)).categoryId, 'shopping', 'what you picked before');
  const rules = [{ id: 'r1', keyword: 'swiggy', categoryId: 'bills', subcategoryId: null }];
  assert.equal((await suggestFor(db, message, [], { ...on, rules })).categoryId, 'bills', 'your rule');
  assert.equal((await suggestFor(db, message, [], { ...on, rules, enabled: false })).categoryId, null);
});

test('with the Uncategorized fallback on, a message with no known category goes there and teaches nothing', async () => {
  const db = await migratedTestDb();
  await ingestMessages(db, [{ id: 1, address: 'JD-AXISBK-S', body: SALARY.replace('ACME PVT LTD', 'JOHN'), date: at(9, 30) }], options);
  const [message] = await listSmsReview(db);
  const fallback = { enabled: true, fallback: true, rules: [], overrides: {} };

  assert.equal((await suggestFor(db, message, [], fallback)).categoryId, null, 'nothing until the category exists');
  await ensureUncategorized(db);
  await ensureUncategorized(db);
  const suggestion = await suggestFor(db, message, [], fallback);
  assert.equal(suggestion.categoryId, UNCATEGORIZED_IDS.income);
  assert.equal((await suggestFor(db, message, [], { ...fallback, fallback: false })).categoryId, null);
  assert.equal(buildChoice(message, { ...suggestion, accountId: 'a1' })?.merchant, null);
});

test('a bank SMS can be added as a split expense straight from the review list', async () => {
  const db = await migratedTestDb();
  await ingestMessages(db, [{ id: 1, address: 'JD-AXISBK-S', body: SWIGGY, date: at(14, 8) }], options);
  const bank = await createAccount(db, {
    name: 'Axis Savings', type: 'bank', subType: null, balance: 1000, icon: null, color: null, creditLimit: null, billingDay: null, dueDay: null, customTypeId: null, logoUrl: null,
  });
  const [message] = await listSmsReview(db);
  const choice = buildChoice(message, { accountId: bank, otherAccountId: null, categoryId: 'food', subcategoryId: null })!;
  const id = await addSmsTransaction(db, message.id, choice, false, { shares: [{ person: 'Asha', amount: 150 }, { person: 'Ravi', amount: 150 }], deductMyShare: false });

  const [txn] = await listTransactions(db, {});
  assert.equal(txn.id, id);
  assert.equal(txn.isSplit, true);
  assert.equal(txn.splitAmount, 300);
  const entries = await db.getAllAsync<{ person: string; amount: number }>('SELECT person, amount FROM split_entries WHERE transaction_id = ? ORDER BY person', id);
  assert.deepEqual(entries.map((e) => [e.person, e.amount]), [['Asha', 150], ['Ravi', 150]]);
});

test('an automatic addition that was undone is not added again automatically', async () => {
  const db = await migratedTestDb();
  await updateSettings(db, { smsAutoAdd: true });
  const bank = await createAccount(db, {
    name: 'Axis Savings', type: 'bank', subType: null, balance: 1000, icon: null, color: null, creditLimit: null, billingDay: null, dueDay: null, customTypeId: null, logoUrl: null,
  });
  await ingestMessages(db, [{ id: 1, address: 'JD-AXISBK-S', body: SWIGGY, date: at(14, 8) }], options);
  const [message] = await listSmsReview(db);
  await setSmsPicks(db, [message.id], { accountId: bank, categoryId: 'food' });
  assert.equal(await autoAddReady(db), 1);

  await undoSmsAdd(db, message.id);
  assert.equal(await autoAddReady(db), 0);
  const [after] = await listSmsReview(db);
  assert.equal(after.status, 'pending');
  assert.equal((await listTransactions(db, {})).length, 0);
});

test('adding the same message twice, or again after SMS data was cleared, records it once', async () => {
  const db = await migratedTestDb();
  await ingestMessages(db, [{ id: 1, address: 'JD-AXISBK-S', body: SWIGGY, date: at(14, 8) }], options);
  const bank = await createAccount(db, {
    name: 'Axis Savings', type: 'bank', subType: null, balance: 1000, icon: null, color: null, creditLimit: null, billingDay: null, dueDay: null, customTypeId: null, logoUrl: null,
  });
  const [message] = await listSmsReview(db);
  const choice = buildChoice(message, { accountId: bank, otherAccountId: null, categoryId: 'food', subcategoryId: null })!;
  // A double tap: both calls start while the message is still waiting.
  const [first, second] = await Promise.all([addSmsTransaction(db, message.id, choice), addSmsTransaction(db, message.id, choice)]);
  assert.equal(first, second);

  // The message is read again as new (SMS data cleared, or a backup restored) while its transaction stays.
  await db.runAsync('DELETE FROM sms_messages');
  await ingestMessages(db, [{ id: 1, address: 'JD-AXISBK-S', body: SWIGGY, date: at(14, 8) }], options);
  const [again] = await listSmsReview(db);
  assert.equal(await addSmsTransaction(db, again.id, buildChoice(again, { accountId: bank, otherAccountId: null, categoryId: 'food', subcategoryId: null })!), first);

  assert.equal((await listTransactions(db, {})).length, 1);
  const row = await db.getFirstAsync<{ balance: number }>('SELECT balance FROM accounts WHERE id = ?', bank);
  assert.equal(row?.balance, 550);
});
