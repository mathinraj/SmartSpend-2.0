import { File, Paths } from 'expo-file-system';
import type { SQLiteDatabase } from 'expo-sqlite';

import { budgetUsed, listBudgets } from '@/db/budgets';
import { getSettings } from '@/db/settings';
import { t, translateBuiltIn } from '@/i18n';
import { formatCurrency, monthKeyLabel, monthKeyOf } from '@/lib/format';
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
  const name = b.name ? translateBuiltIn(b.name) : t('Category');
  const spent = formatCurrency(b.spent, currency);
  const limit = formatCurrency(b.amount, currency);
  if (b.spent >= b.amount) {
    return {
      title: b.categoryId ? t('{name} budget used up', { name }) : t('Monthly budget used up'),
      body: t('{spent} of {limit} spent in {month}.', { spent, limit, month: monthKeyLabel(monthKeyOf(now)) }),
    };
  }
  const percent = Math.round(budgetUsed(b) * 100);
  return {
    title: b.categoryId ? t('{name} budget at {percent}%', { name, percent }) : t('Monthly budget at {percent}%', { percent }),
    body: t('{spent} of {limit} spent · {left} left.', { spent, limit, left: formatCurrency(b.amount - b.spent, currency) }),
  };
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
  const state = readState(monthKeyOf(now));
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
