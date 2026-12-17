import type { SQLiteDatabase } from 'expo-sqlite';

import { createAccount, type NewAccount } from '@/db/accounts';
import { budgetId } from '@/db/budgets';
import { announceCommit } from '@/db/commits';
import { createPlanned, type PlannedInput } from '@/db/planned';
import { getSettings, writeSettings } from '@/db/settings';
import { insertSplitEntry, type NewSplitEntry } from '@/db/splits';
import { insertTransaction, type NewTransaction } from '@/db/transactions';
import { addDays, toDateKey } from '@/lib/format';

/** IDs of sample rows start with this; sync leaves them out so demo data stays on this phone. */
export const SAMPLE_PREFIX = 'sample_';

function account(a: Pick<NewAccount, 'id' | 'name' | 'type' | 'balance'> & Partial<NewAccount>): NewAccount {
  return { subType: null, icon: null, color: null, creditLimit: null, billingDay: null, dueDay: null, customTypeId: null, logoUrl: null, ...a };
}

const ACCOUNTS: NewAccount[] = [
  account({ id: 'sample_hdfc', name: 'HDFC Savings', type: 'bank', subType: 'savings', balance: 52780.5 }),
  account({ id: 'sample_sbi', name: 'SBI Salary', type: 'bank', subType: 'salary', balance: 134200 }),
  account({
    id: 'sample_icici_cc',
    name: 'ICICI Amazon Pay Card',
    type: 'card',
    subType: 'credit',
    balance: -22450,
    creditLimit: 150000,
    billingDay: 15,
    dueDay: 5,
  }),
  account({ id: 'sample_cash', name: 'Cash in Hand', type: 'cash', balance: 2850 }),
  account({ id: 'sample_paytm', name: 'Paytm Wallet', type: 'wallet', balance: 1420 }),
];

type SampleTxn = Pick<NewTransaction, 'type' | 'amount' | 'note'> &
  Partial<Pick<NewTransaction, 'accountId' | 'fromAccountId' | 'toAccountId' | 'categoryId' | 'subcategoryId' | 'time' | 'paymentApp'>> & {
    daysAgo: number;
  };

const TRANSACTIONS: SampleTxn[] = [
  { daysAgo: 0, type: 'expense', amount: 389, accountId: 'sample_paytm', categoryId: 'food', subcategoryId: 'food_delivery', note: 'Swiggy dinner', time: '21:15', paymentApp: 'Paytm' },
  { daysAgo: 0, type: 'expense', amount: 85, accountId: 'sample_cash', categoryId: 'transport', subcategoryId: 'transport_taxi', note: 'Auto to office', time: '09:10', paymentApp: 'Cash' },
  { daysAgo: 1, type: 'income', amount: 75000, accountId: 'sample_sbi', categoryId: 'income_salary', note: 'Salary', time: '10:00' },
  { daysAgo: 1, type: 'transfer', amount: 5000, fromAccountId: 'sample_sbi', toAccountId: 'sample_paytm', note: 'Top up wallet', time: '10:30' },
  { daysAgo: 2, type: 'expense', amount: 1199, accountId: 'sample_hdfc', categoryId: 'bills', subcategoryId: 'bills_internet', note: 'Jio fiber bill', time: '18:20', paymentApp: 'PhonePe' },
  { daysAgo: 3, type: 'expense', amount: 3499, accountId: 'sample_icici_cc', categoryId: 'shopping', subcategoryId: 'shopping_electronics', note: 'Amazon - earbuds', time: '22:10', paymentApp: 'Amazon Pay' },
  { daysAgo: 4, type: 'expense', amount: 620, accountId: 'sample_hdfc', categoryId: 'food', subcategoryId: 'food_restaurant', note: 'Lunch with team', time: '13:30', paymentApp: 'GPay' },
  { daysAgo: 6, type: 'expense', amount: 4500, accountId: 'sample_hdfc', categoryId: 'health', subcategoryId: 'health_gym', note: 'Gym membership', time: '07:00', paymentApp: 'Card Swipe' },
  { daysAgo: 7, type: 'income', amount: 12000, accountId: 'sample_hdfc', categoryId: 'income_freelance', note: 'Logo design project', time: '16:00' },
  { daysAgo: 8, type: 'expense', amount: 8500, accountId: 'sample_icici_cc', categoryId: 'bills', subcategoryId: 'bills_rent', note: 'Room rent share', time: '10:00', paymentApp: 'CRED' },
  { daysAgo: 9, type: 'expense', amount: 199, accountId: 'sample_icici_cc', categoryId: 'entertainment', subcategoryId: 'ent_subscriptions', note: 'Netflix', time: '20:00', paymentApp: 'Card Swipe' },
  { daysAgo: 10, type: 'expense', amount: 1800, accountId: 'sample_hdfc', categoryId: 'food', subcategoryId: 'food_groceries', note: 'BigBasket groceries', time: '19:30', paymentApp: 'GPay' },
  { daysAgo: 14, type: 'expense', amount: 350, accountId: 'sample_cash', categoryId: 'transport', subcategoryId: 'transport_fuel', note: 'Petrol', time: '08:15', paymentApp: 'Cash' },
  { daysAgo: 18, type: 'expense', amount: 2100, accountId: 'sample_hdfc', categoryId: 'bills', subcategoryId: 'bills_electricity', note: 'Electricity bill', time: '11:00', paymentApp: 'Net Banking' },
  { daysAgo: 22, type: 'expense', amount: 1280, accountId: 'sample_icici_cc', categoryId: 'entertainment', subcategoryId: 'ent_movies', note: 'Movie night', time: '19:00' },
  { daysAgo: 31, type: 'income', amount: 75000, accountId: 'sample_sbi', categoryId: 'income_salary', note: 'Salary', time: '10:00' },
  { daysAgo: 33, type: 'expense', amount: 6800, accountId: 'sample_icici_cc', categoryId: 'travel', subcategoryId: 'travel_flights', note: 'Flight to Goa', time: '12:00' },
  { daysAgo: 36, type: 'expense', amount: 4500, accountId: 'sample_hdfc', categoryId: 'health', subcategoryId: 'health_gym', note: 'Gym membership', time: '07:00' },
  { daysAgo: 40, type: 'expense', amount: 1950, accountId: 'sample_paytm', categoryId: 'food', subcategoryId: 'food_groceries', note: 'Zepto groceries', time: '10:15', paymentApp: 'Paytm' },
];

/** A shared dinner: you paid ₹2,400 from HDFC, Asha and Ravi each owe ₹800. */
const SPLIT_DINNER_ID = `${SAMPLE_PREFIX}txn_split_dinner`;

type SampleSplit = Omit<NewSplitEntry, 'date' | 'id'> & { key: string; daysAgo: number };
type SamplePlanned = Omit<PlannedInput, 'nextDate'> & { key: string; inDays: number };

interface SampleSet {
  accounts: NewAccount[];
  transactions: SampleTxn[];
  /** An expense shared with friends, linked to the split entries that owe part of it. */
  dinner: { daysAgo: number; amount: number; othersShare: number; accountId: string; note: string; paymentApp: string | null };
  splits: SampleSplit[];
  people: string[];
  planned: SamplePlanned[];
  /** Monthly budgets for the demo: one over, one close, one comfortable. */
  budgets: { categoryId: string | null; amount: number }[];
}

const INDIA: SampleSet = {
  accounts: ACCOUNTS,
  transactions: TRANSACTIONS,
  dinner: { daysAgo: 5, amount: 2400, othersShare: 1600, accountId: 'sample_hdfc', note: 'Dinner at Toit', paymentApp: 'GPay' },
  people: ['Asha', 'Ravi', 'Priya'],
  splits: [
    { key: 'asha_dinner', type: 'split_paid', person: 'Asha', amount: 800, direction: null, note: 'Dinner at Toit', daysAgo: 5, transactionId: SPLIT_DINNER_ID },
    { key: 'ravi_dinner', type: 'split_paid', person: 'Ravi', amount: 800, direction: null, note: 'Dinner at Toit', daysAgo: 5, transactionId: SPLIT_DINNER_ID },
    { key: 'ravi_paid_back', type: 'settlement', person: 'Ravi', amount: 800, direction: 'received', note: 'UPI', daysAgo: 3, transactionId: null },
    { key: 'priya_cab', type: 'split_owed', person: 'Priya', amount: 350, direction: null, note: 'Airport cab', daysAgo: 9, transactionId: null },
  ],
  planned: [
    { key: 'netflix', name: 'Netflix', amount: 199, accountId: 'sample_icici_cc', categoryId: 'entertainment', frequency: 'monthly', inDays: 2, note: 'Standard plan', enabled: true },
    { key: 'rent', name: 'Room rent share', amount: 8500, accountId: 'sample_icici_cc', categoryId: 'bills', frequency: 'monthly', inDays: 22, note: null, enabled: true },
    { key: 'gym', name: 'Gym membership', amount: 4500, accountId: 'sample_hdfc', categoryId: 'health', frequency: 'monthly', inDays: -1, note: null, enabled: true },
    { key: 'insurance', name: 'Health insurance', amount: 12400, accountId: 'sample_hdfc', categoryId: 'bills', frequency: 'yearly', inDays: 45, note: 'Family floater', enabled: true },
    { key: 'magazine', name: 'Magazine subscription', amount: 299, accountId: 'sample_paytm', categoryId: 'entertainment', frequency: 'monthly', inDays: 10, note: 'Paused for now', enabled: false },
  ],
  budgets: [
    { categoryId: null, amount: 30000 },
    { categoryId: 'food', amount: 4000 },
    { categoryId: 'shopping', amount: 3000 },
    { categoryId: 'entertainment', amount: 2500 },
  ],
};

/** Local names for the light sample used outside India. */
interface Region {
  bank: string;
  card: string;
  grocer: string;
  delivery: string;
  ride: string;
  isp: string;
  restaurant: string;
  people: [string, string, string];
}

const GENERIC: Region = {
  bank: 'Main Bank Account',
  card: 'Credit Card',
  grocer: 'Weekly',
  delivery: 'Takeaway',
  ride: 'Taxi',
  isp: 'Home',
  restaurant: 'the bistro',
  people: ['Alex', 'Sam', 'Maria'],
};

const REGIONS: Record<string, Region> = {
  USD: { bank: 'Chase Checking', card: 'Amex Gold Card', grocer: "Trader Joe's", delivery: 'DoorDash', ride: 'Uber', isp: 'Xfinity', restaurant: 'Olive Garden', people: ['Emma', 'Liam', 'Olivia'] },
  GBP: { bank: 'Barclays Current Account', card: 'Barclaycard', grocer: 'Tesco', delivery: 'Deliveroo', ride: 'Uber', isp: 'BT', restaurant: 'Dishoom', people: ['Oliver', 'Amelia', 'Harry'] },
  EUR: { bank: 'ING Current Account', card: 'N26 Card', grocer: 'Lidl', delivery: 'Uber Eats', ride: 'Bolt', isp: 'Vodafone', restaurant: 'Trattoria Roma', people: ['Lukas', 'Sofia', 'Mateo'] },
  JPY: { bank: 'MUFG Savings', card: 'Rakuten Card', grocer: 'Aeon', delivery: 'Uber Eats', ride: 'Taxi', isp: 'NTT Hikari', restaurant: 'Torikizoku', people: ['Haruto', 'Yui', 'Sota'] },
  AUD: { bank: 'CommBank Everyday', card: 'NAB Credit Card', grocer: 'Woolworths', delivery: 'Menulog', ride: 'Uber', isp: 'Telstra', restaurant: "Grill'd", people: ['Jack', 'Charlotte', 'Noah'] },
  CAD: { bank: 'RBC Chequing', card: 'TD Visa', grocer: 'Loblaws', delivery: 'SkipTheDishes', ride: 'Uber', isp: 'Rogers', restaurant: 'The Keg', people: ['Liam', 'Chloe', 'Ethan'] },
  SGD: { bank: 'DBS Savings', card: 'OCBC Card', grocer: 'FairPrice', delivery: 'GrabFood', ride: 'Grab', isp: 'Singtel', restaurant: 'Jumbo Seafood', people: ['Wei Ling', 'Arjun', 'Mei'] },
  AED: { bank: 'Emirates NBD Account', card: 'ADCB Card', grocer: 'Carrefour', delivery: 'Talabat', ride: 'Careem', isp: 'Etisalat', restaurant: 'Al Mallah', people: ['Omar', 'Fatima', 'Rahul'] },
};

/** Roughly how many units of each currency a US dollar buys, to size the sample's amounts. */
const PER_DOLLAR: Record<string, number> = {
  USD: 1, EUR: 0.92, GBP: 0.79, JPY: 150, CNY: 7.2, AUD: 1.5, CAD: 1.36, CHF: 0.88, KRW: 1350, SGD: 1.35, AED: 3.67, SAR: 3.75,
  BRL: 5, MXN: 17, ZAR: 18, THB: 35, MYR: 4.7, IDR: 15500, PHP: 56, TRY: 32, RUB: 90, NGN: 1500, EGP: 48,
};

/** `dollars` in the currency, rounded the way prices look there. */
export function sampleAmount(dollars: number, perDollar: number): number {
  const value = dollars * perDollar;
  if (value >= 10_000) return Math.round(value / 100) * 100;
  if (perDollar >= 50) return Math.round(value / 10) * 10;
  if (perDollar >= 5) return Math.round(value);
  return Math.round(value * 100) / 100;
}

/** A light, local-looking sample: three accounts, a month of everyday spending, a shared dinner and two bills. */
function localSample(currency: string): SampleSet {
  const r = REGIONS[currency] ?? GENERIC;
  const m = (dollars: number) => sampleAmount(dollars, PER_DOLLAR[currency] ?? 1);
  const [p1, p2, p3] = r.people;
  const dinner = `Dinner at ${r.restaurant}`;
  return {
    accounts: [
      account({ id: 'sample_bank', name: r.bank, type: 'bank', subType: 'savings', balance: m(3240.5) }),
      account({ id: 'sample_card', name: r.card, type: 'card', subType: 'credit', balance: -m(640), creditLimit: m(5000), billingDay: 15, dueDay: 5 }),
      account({ id: 'sample_cash', name: 'Cash', type: 'cash', balance: m(85) }),
    ],
    transactions: [
      { daysAgo: 0, type: 'expense', amount: m(4.5), accountId: 'sample_cash', categoryId: 'food', subcategoryId: 'food_restaurant', note: 'Coffee', time: '08:45', paymentApp: 'Cash' },
      { daysAgo: 0, type: 'expense', amount: m(24), accountId: 'sample_card', categoryId: 'food', subcategoryId: 'food_delivery', note: `${r.delivery} dinner`, time: '20:30' },
      { daysAgo: 1, type: 'income', amount: m(4200), accountId: 'sample_bank', categoryId: 'income_salary', note: 'Salary', time: '10:00' },
      { daysAgo: 2, type: 'expense', amount: m(60), accountId: 'sample_bank', categoryId: 'bills', subcategoryId: 'bills_internet', note: `${r.isp} internet`, time: '18:20' },
      { daysAgo: 3, type: 'expense', amount: m(86), accountId: 'sample_card', categoryId: 'food', subcategoryId: 'food_groceries', note: `${r.grocer} groceries`, time: '19:10' },
      { daysAgo: 4, type: 'expense', amount: m(18), accountId: 'sample_card', categoryId: 'food', subcategoryId: 'food_restaurant', note: 'Lunch with team', time: '13:30' },
      { daysAgo: 6, type: 'expense', amount: m(14), accountId: 'sample_card', categoryId: 'transport', subcategoryId: 'transport_taxi', note: `${r.ride} ride`, time: '23:05' },
      { daysAgo: 8, type: 'expense', amount: m(1400), accountId: 'sample_bank', categoryId: 'bills', subcategoryId: 'bills_rent', note: 'Rent', time: '09:00' },
      { daysAgo: 9, type: 'expense', amount: m(15.49), accountId: 'sample_card', categoryId: 'entertainment', subcategoryId: 'ent_subscriptions', note: 'Netflix', time: '20:00' },
      { daysAgo: 12, type: 'expense', amount: m(45), accountId: 'sample_card', categoryId: 'transport', subcategoryId: 'transport_fuel', note: 'Fuel', time: '08:15' },
      { daysAgo: 15, type: 'income', amount: m(350), accountId: 'sample_bank', categoryId: 'income_freelance', note: 'Freelance project', time: '16:00' },
      { daysAgo: 18, type: 'expense', amount: m(95), accountId: 'sample_bank', categoryId: 'bills', subcategoryId: 'bills_electricity', note: 'Electricity bill', time: '11:00' },
      { daysAgo: 31, type: 'income', amount: m(4200), accountId: 'sample_bank', categoryId: 'income_salary', note: 'Salary', time: '10:00' },
      { daysAgo: 35, type: 'expense', amount: m(92), accountId: 'sample_card', categoryId: 'food', subcategoryId: 'food_groceries', note: `${r.grocer} groceries`, time: '18:40' },
    ],
    dinner: { daysAgo: 5, amount: m(90), othersShare: m(60), accountId: 'sample_card', note: dinner, paymentApp: null },
    people: [p1, p2, p3],
    splits: [
      { key: 'p1_dinner', type: 'split_paid', person: p1, amount: m(30), direction: null, note: dinner, daysAgo: 5, transactionId: SPLIT_DINNER_ID },
      { key: 'p2_dinner', type: 'split_paid', person: p2, amount: m(30), direction: null, note: dinner, daysAgo: 5, transactionId: SPLIT_DINNER_ID },
      { key: 'p2_paid_back', type: 'settlement', person: p2, amount: m(30), direction: 'received', note: null, daysAgo: 3, transactionId: null },
      { key: 'p3_taxi', type: 'split_owed', person: p3, amount: m(12), direction: null, note: 'Taxi home', daysAgo: 9, transactionId: null },
    ],
    planned: [
      { key: 'netflix', name: 'Netflix', amount: m(15.49), accountId: 'sample_card', categoryId: 'entertainment', frequency: 'monthly', inDays: 2, note: null, enabled: true },
      { key: 'rent', name: 'Rent', amount: m(1400), accountId: 'sample_bank', categoryId: 'bills', frequency: 'monthly', inDays: 22, note: null, enabled: true },
      { key: 'gym', name: 'Gym membership', amount: m(40), accountId: 'sample_bank', categoryId: 'health', frequency: 'monthly', inDays: -1, note: null, enabled: true },
    ],
    budgets: [
      { categoryId: null, amount: m(3000) },
      { categoryId: 'food', amount: m(300) },
    ],
  };
}

/** The sample for the user's currency: the full Indian one for rupees, a light local one elsewhere. */
export function sampleFor(currency: string): SampleSet {
  return currency === 'INR' ? INDIA : localSample(currency);
}

export async function hasSampleData(db: SQLiteDatabase): Promise<boolean> {
  const row = await db.getFirstAsync<{ n: number }>(
    'SELECT COUNT(*) AS n FROM accounts WHERE id LIKE ?',
    `${SAMPLE_PREFIX}%`
  );
  return (row?.n ?? 0) > 0;
}

/** Sample account balances are already final, so transactions are inserted without touching them. */
export async function loadSampleData(db: SQLiteDatabase) {
  if (await hasSampleData(db)) return;
  const today = new Date();
  const sample = sampleFor((await getSettings(db)).currency);
  // Exclusive (own connection): on the shared one, a write that starts its own transaction meanwhile, such
  // as the settings update screens make when the first accounts appear, rolls this one back half-way.
  await db.withExclusiveTransactionAsync(async (txn) => {
    await txn.execAsync('PRAGMA busy_timeout = 5000');
    for (const a of sample.accounts) await createAccount(txn, a);
    for (const [i, t] of sample.transactions.entries()) {
      await insertTransaction(txn, {
        id: `${SAMPLE_PREFIX}txn_${i}`,
        type: t.type,
        amount: t.amount,
        accountId: t.accountId ?? null,
        fromAccountId: t.fromAccountId ?? null,
        toAccountId: t.toAccountId ?? null,
        categoryId: t.categoryId ?? null,
        subcategoryId: t.subcategoryId ?? null,
        note: t.note,
        date: toDateKey(addDays(today, -t.daysAgo)),
        time: t.time ?? null,
        isSplit: false,
        splitAmount: null,
        deductMyShare: false,
        source: 'manual',
        sourceRef: null,
        paymentApp: t.paymentApp ?? null,
      });
    }

    const { dinner } = sample;
    await insertTransaction(txn, {
      id: SPLIT_DINNER_ID,
      type: 'expense',
      amount: dinner.amount,
      accountId: dinner.accountId,
      fromAccountId: null,
      toAccountId: null,
      categoryId: 'food',
      subcategoryId: 'food_restaurant',
      note: dinner.note,
      date: toDateKey(addDays(today, -dinner.daysAgo)),
      time: '21:30',
      isSplit: true,
      splitAmount: dinner.othersShare,
      deductMyShare: false,
      source: 'manual',
      sourceRef: null,
      paymentApp: dinner.paymentApp,
    });
    for (const { key, daysAgo, ...entry } of sample.splits) {
      await insertSplitEntry(txn, { ...entry, id: `${SAMPLE_PREFIX}split_${key}`, date: toDateKey(addDays(today, -daysAgo)) });
    }
    for (const { key, inDays, ...payment } of sample.planned) {
      await createPlanned(txn, { ...payment, id: `${SAMPLE_PREFIX}planned_${key}`, nextDate: toDateKey(addDays(today, inDays)) });
    }
    // Categories that already have the user's own budget keep it.
    const budgeted = new Set((await txn.getAllAsync<{ category_id: string | null }>('SELECT category_id FROM budgets')).map((r) => r.category_id));
    for (const b of sample.budgets) {
      if (budgeted.has(b.categoryId)) continue;
      await txn.runAsync(
        'INSERT INTO budgets (id, category_id, amount, created_at) VALUES (?, ?, ?, ?)',
        `${SAMPLE_PREFIX}${budgetId(b.categoryId)}`,
        b.categoryId,
        b.amount,
        new Date().toISOString()
      );
    }
    const settings = await getSettings(txn);
    await writeSettings(txn, { splitPeople: [...new Set([...settings.splitPeople, ...sample.people])] });
  });
  announceCommit();
}

export async function removeSampleData(db: SQLiteDatabase) {
  const pattern = `${SAMPLE_PREFIX}%`;
  await db.withExclusiveTransactionAsync(async (txn) => {
    await txn.execAsync('PRAGMA busy_timeout = 5000');
    const samplePeople = new Set(
      (await txn.getAllAsync<{ person: string }>('SELECT DISTINCT person FROM split_entries WHERE id LIKE ?', pattern)).map((r) => r.person)
    );
    await txn.runAsync('DELETE FROM budgets WHERE id LIKE ?', pattern);
    await txn.runAsync('DELETE FROM split_entries WHERE id LIKE ?', pattern);
    await txn.runAsync('DELETE FROM planned_payments WHERE id LIKE ?', pattern);
    await txn.runAsync('DELETE FROM transactions WHERE id LIKE ?', pattern);
    await txn.runAsync('DELETE FROM accounts WHERE id LIKE ?', pattern);
    // Sample people go too, unless the user has since recorded their own entries with them.
    const stillUsed = new Set(
      (await txn.getAllAsync<{ person: string }>('SELECT DISTINCT person FROM split_entries')).map((r) => r.person)
    );
    const settings = await getSettings(txn);
    await writeSettings(txn, {
      splitPeople: settings.splitPeople.filter((p) => !samplePeople.has(p) || stillUsed.has(p)),
    });
  });
  announceCommit();
}
