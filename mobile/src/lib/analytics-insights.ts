import { t } from '@/i18n';
import { formatShortDate, parseDateKey } from '@/lib/format';

export interface Insight {
  key: string;
  emoji: string;
  text: string;
}

export interface InsightInput {
  expense: number;
  previousExpense: number;
  /** The biggest expense category: its display name, icon and total. */
  topCategory: { name: string; icon: string; total: number } | null;
  /** Spending per day in the period, oldest first, up to today. */
  days: { date: string; expense: number }[];
  format: (amount: number) => string;
}

/** "3" or "3.3": one decimal at most. */
const oneDecimal = (n: number) => String(Math.round(n * 10) / 10);

/** Whole-percent change from `previous` to `current`; null when there's nothing to compare with. */
export function percentChange(current: number, previous: number): number | null {
  if (previous <= 0) return null;
  return Math.round(((current - previous) / previous) * 100);
}

/** A few plain-language observations about the period's spending, most useful first. */
export function buildInsights({ expense, previousExpense, topCategory, days, format }: InsightInput): Insight[] {
  const insights: Insight[] = [];

  const change = percentChange(expense, previousExpense);
  if (change !== null && Math.abs(change) >= 5) {
    insights.push(
      change < 0
        ? { key: 'change', emoji: '📉', text: t('You spent {percent}% less than the period before.', { percent: -change }) }
        : { key: 'change', emoji: '📈', text: t('You spent {percent}% more than the period before.', { percent: change }) }
    );
  } else if (change !== null) {
    insights.push({ key: 'change', emoji: '⚖️', text: t('About the same as the period before.') });
  }

  if (topCategory && expense > 0) {
    const share = Math.round((topCategory.total / expense) * 100);
    insights.push({ key: 'top', emoji: topCategory.icon, text: t('{category} is {percent}% of your spending.', { category: topCategory.name, percent: share }) });
  }

  const spentDays = days.filter((d) => d.expense > 0);
  if (spentDays.length > 1) {
    const biggest = spentDays.reduce((a, b) => (b.expense > a.expense ? b : a));
    insights.push({
      key: 'biggest',
      emoji: '🔥',
      text: t('Your biggest day was {date}: {amount}.', { date: formatShortDate(biggest.date), amount: format(biggest.expense) }),
    });
  }

  // Weekend against weekday spending, per day, once there are enough days of each.
  const weekend = days.filter((d) => [0, 6].includes(parseDateKey(d.date).getDay()));
  const weekday = days.filter((d) => ![0, 6].includes(parseDateKey(d.date).getDay()));
  if (weekend.length >= 2 && weekday.length >= 5) {
    const avg = (list: typeof days) => list.reduce((s, d) => s + d.expense, 0) / list.length;
    const [we, wd] = [avg(weekend), avg(weekday)];
    if (wd > 0 && we / wd >= 1.3) {
      insights.push({ key: 'weekend', emoji: '🎉', text: t('Weekends cost {times}× a weekday.', { times: oneDecimal(we / wd) }) });
    } else if (we > 0 && wd / we >= 1.3) {
      insights.push({ key: 'weekend', emoji: '💼', text: t('Weekdays cost {times}× a weekend day.', { times: oneDecimal(wd / we) }) });
    }
  }

  const quiet = days.length - spentDays.length;
  if (days.length >= 7 && quiet > 0) {
    insights.push({
      key: 'quiet',
      emoji: '🌿',
      text: quiet === 1 ? t('1 day with no spending.') : t('{count} days with no spending.', { count: quiet }),
    });
  }

  return insights;
}
