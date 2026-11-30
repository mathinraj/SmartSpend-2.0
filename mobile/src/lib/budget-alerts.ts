import { File, Paths } from 'expo-file-system';
import type { SQLiteDatabase } from 'expo-sqlite';

import { budgetUsed, listBudgets } from '@/db/budgets';
import { getSettings } from '@/db/settings';
import { formatCurrency, formatMonth, toDateKey } from '@/lib/format';
import { notifyNow } from '@/lib/notifications';
import type { BudgetProgress } from '@/types/models';

/** Budget alerts fire once per budget and month at each of these shares. */
const STEPS = [0.8, 1];

/** Highest step already alerted per budget this month. A plain file: per phone, never synced or backed up. */
interface AlertState {
  month: string;
  sent: Record<string, number>;
}

const stateFile = () => new File(Paths.document, 'budget-alerts.json');

function readState(month: string): AlertState {
  try {
    const file = stateFile();
    const state = file.exists ? (JSON.parse(file.textSync()) as AlertState) : null;
    if (state?.month === month && state.sent) return state;
  } catch {
    // A broken file just starts the month over.
  }
  return { month, sent: {} };
}

function writeState(state: AlertState) {
  try {
    const file = stateFile();
    if (!file.exists) file.create();
    file.writeSync(JSON.stringify(state));
  } catch {
    // Worst case an alert repeats.
  }
}

const stepFor = (b: BudgetProgress) => STEPS.filter((s) => budgetUsed(b) >= s).pop() ?? 0;

function message(b: BudgetProgress, currency: string, now: Date) {
  const label = b.categoryId ? (b.name ?? 'Category') : 'Monthly';
  const spent = `${formatCurrency(b.spent, currency)} of ${formatCurrency(b.amount, currency)}`;
  return b.spent >= b.amount
    ? { title: `${label} budget used up`, body: `${spent} spent in ${formatMonth(now)}.` }
    : { title: `${label} budget at ${Math.round(budgetUsed(b) * 100)}%`, body: `${spent} spent · ${formatCurrency(b.amount - b.spent, currency)} left.` };
}

/**
 * Notifies for budgets that crossed 80% or 100% since the last check. With `notify: false` (after the
 * user sets a budget themselves) it only records where budgets stand, so setting one doesn't alert.
 */
export async function checkBudgetAlerts(db: SQLiteDatabase, { notify = true } = {}) {
  const settings = await getSettings(db);
  const now = new Date();
  // The first check on a phone only records where budgets stand.
  if (!stateFile().exists) notify = false;
  const state = readState(toDateKey(now).slice(0, 7));
  const budgets = await listBudgets(db, now);
  let changed = false;
  for (const b of budgets) {
    const step = stepFor(b);
    const before = state.sent[b.id] ?? 0;
    if (step === before) continue;
    // Dropping back (a bigger budget, a deleted expense) re-arms the alert.
    state.sent[b.id] = step;
    changed = true;
    if (notify && step > before && settings.budgetAlerts) {
      const { title, body } = message(b, settings.currency, now);
      await notifyNow(title, body, '/budgets');
    }
  }
  if (changed || !stateFile().exists) writeState(state);
}
