import type { SQLiteDatabase } from 'expo-sqlite';

import { getSettings } from '@/db/settings';
import { localeTag } from '@/i18n';
import { getCategoryTotals, getPeriodSummary } from '@/db/transactions';
import { monthRange } from '@/lib/format';
import { cancelScheduled, scheduleAt } from '@/lib/notifications';
import { summaryText } from '@/lib/summary-text';

const SUMMARY_ID = 'monthly-summary';
const SEND_AT = { hour: 9, minute: 30 };

const monthName = (d: Date) => d.toLocaleDateString(localeTag(), { month: 'long' });

/**
 * Schedules this month's recap for 9:30 on the 1st of next month, with the month's numbers so far.
 * Re-run whenever transactions change, so the notification carries the final numbers.
 */
export async function scheduleMonthlySummary(db: SQLiteDatabase, now = new Date()) {
  await cancelScheduled(SUMMARY_ID);
  const settings = await getSettings(db);
  if (!settings.monthlySummary || !settings.onboarded) return;

  const record = settings.splitExpenseRecord;
  const month = monthRange(now);
  const previousDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const previous = monthRange(previousDate);
  const [current, before, categories] = await Promise.all([
    getPeriodSummary(db, month.from, month.to, record),
    getPeriodSummary(db, previous.from, previous.to, record),
    getCategoryTotals(db, 'expense', month.from, month.to, record),
  ]);
  if (current.expense <= 0) return;

  const top = [...categories].sort((a, b) => b.total - a.total)[0];
  const { title, body } = summaryText(
    {
      month: monthName(now),
      previousMonth: monthName(previousDate),
      spent: current.expense,
      previousSpent: before.expense,
      top: top ? { name: top.name, total: top.total } : null,
    },
    settings.currency
  );
  const at = new Date(now.getFullYear(), now.getMonth() + 1, 1, SEND_AT.hour, SEND_AT.minute);
  await scheduleAt(SUMMARY_ID, at, title, body, '/analytics');
}
