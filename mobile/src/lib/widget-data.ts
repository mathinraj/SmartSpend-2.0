import { File, Paths } from 'expo-file-system';
import type { SQLiteDatabase } from 'expo-sqlite';

import { listBudgets } from '@/db/budgets';
import { listPlanned } from '@/db/planned';
import { getSettings } from '@/db/settings';
import { getPeriodSummary } from '@/db/transactions';
import { monthRange, toDateKey } from '@/lib/format';

/**
 * What the home-screen widgets show, written by the app whenever the numbers change. Android redraws
 * widgets from this file when the app isn't running (see `src/widgets/task-handler.tsx`).
 */
export interface WidgetData {
  /** `YYYY-MM` the numbers are for. */
  monthKey: string;
  currency: string;
  spent: number;
  /** The overall budget, if one is set. */
  budget: { amount: number } | null;
  /** App lock or "hide balances" is on: show no amounts on the home screen. */
  hidden: boolean;
  /** The next few enabled planned payments, soonest (or most overdue) first. Missing in older files. */
  due?: WidgetDue[];
  /** Category budgets for this month, most used first. Missing in older files. */
  budgets?: WidgetBudget[];
}

export interface WidgetDue {
  name: string;
  amount: number;
  /** `YYYY-MM-DD`. */
  date: string;
  icon: string | null;
}

export interface WidgetBudget {
  name: string;
  icon: string | null;
  amount: number;
  spent: number;
}

/** The most rows any widget shows. */
const MAX_ROWS = 4;

const dataFile = () => new File(Paths.document, 'widget-data.json');

export const currentMonthKey = (date = new Date()) => toDateKey(date).slice(0, 7);

export async function computeWidgetData(db: SQLiteDatabase, now = new Date()): Promise<WidgetData> {
  const settings = await getSettings(db);
  const { from, to } = monthRange(now);
  const [summary, budgets, planned] = await Promise.all([
    getPeriodSummary(db, from, to, settings.splitExpenseRecord),
    listBudgets(db, now),
    listPlanned(db),
  ]);
  const overall = budgets.find((b) => b.categoryId === null);
  return {
    monthKey: currentMonthKey(now),
    currency: settings.currency,
    spent: Math.round(summary.expense * 100) / 100,
    budget: overall ? { amount: overall.amount } : null,
    hidden: settings.lockEnabled || settings.hideBalances,
    due: planned
      .filter((p) => p.enabled)
      .slice(0, MAX_ROWS)
      .map((p) => ({ name: p.name, amount: p.amount, date: p.nextDate, icon: p.categoryIcon })),
    budgets: budgets
      .filter((b) => b.categoryId !== null && b.amount > 0)
      .sort((a, b) => b.spent / b.amount - a.spent / a.amount)
      .slice(0, MAX_ROWS)
      .map((b) => ({ name: b.name ?? '', icon: b.icon, amount: b.amount, spent: b.spent })),
  };
}

export function readWidgetData(): WidgetData | null {
  try {
    const file = dataFile();
    return file.exists ? (JSON.parse(file.textSync()) as WidgetData) : null;
  } catch {
    return null;
  }
}

export function writeWidgetData(data: WidgetData) {
  try {
    const file = dataFile();
    if (!file.exists) file.create();
    file.writeSync(JSON.stringify(data));
  } catch {
    // The widget keeps its last picture.
  }
}

/** The cached numbers, or zero spending if they're from an earlier month (nothing logged since). */
export function widgetDataForNow(data: WidgetData | null, now = new Date()): WidgetData | null {
  if (!data || data.monthKey === currentMonthKey(now)) return data;
  return { ...data, monthKey: currentMonthKey(now), spent: 0 };
}
