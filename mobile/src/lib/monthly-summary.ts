import type { SQLiteDatabase } from 'expo-sqlite';

import { getSettings } from '@/db/settings';
import { localeTag } from '@/i18n';
import { getCategoryTotals, getPeriodSummary } from '@/db/transactions';
import { addDays, getMonthStartDay, monthKeyLabel, monthRange, parseDateKey } from '@/lib/format';
import { cancelScheduled, scheduleAt } from '@/lib/notifications';
import { summaryText } from '@/lib/summary-text';

const SUMMARY_ID = 'monthly-summary';
const SEND_AT = { hour: 9, minute: 30 };

/** "January", or "25 Jan – 24 Feb" when months start later than the 1st. `from` is the month's first day. */
const monthName = (from: string) =>
  getMonthStartDay() === 1 ? parseDateKey(from).toLocaleDateString(localeTag(), { month: 'long' }) : monthKeyLabel(from.slice(0, 7));

/**
 * Schedules this month's recap for 9:30 on the first day of next month, with the month's numbers so far.
 * Re-run whenever transactions change, so the notification carries the final numbers.
 */
export async function scheduleMonthlySummary(db: SQLiteDatabase, now = new Date()) {
  await cancelScheduled(SUMMARY_ID);
  const settings = await getSettings(db);
  if (!settings.monthlySummary || !settings.onboarded) return;

  const record = settings.splitExpenseRecord;
  const month = monthRange(now);
  const previous = monthRange(addDays(parseDateKey(month.from), -1));
  const [current, before, categories] = await Promise.all([
    getPeriodSummary(db, month.from, month.to, record),
    getPeriodSummary(db, previous.from, previous.to, record),
    getCategoryTotals(db, 'expense', month.from, month.to, record),
  ]);
  if (current.expense <= 0) return;

  const top = [...categories].sort((a, b) => b.total - a.total)[0];
  const { title, body } = summaryText(
    {
      month: monthName(month.from),
      previousMonth: monthName(previous.from),
      spent: current.expense,
      previousSpent: before.expense,
      top: top ? { name: top.name, total: top.total } : null,
    },
    settings.currency
  );
  const end = parseDateKey(month.to);
  const at = new Date(end.getFullYear(), end.getMonth(), end.getDate(), SEND_AT.hour, SEND_AT.minute);
  await scheduleAt(SUMMARY_ID, at, title, body, '/analytics');
}
