import { t, translateBuiltIn } from '@/i18n';
import { formatCurrency } from '@/lib/format';

export interface MonthSummary {
  /** e.g. "November" */
  month: string;
  /** e.g. "October" */
  previousMonth: string;
  spent: number;
  previousSpent: number;
  top: { name: string; total: number } | null;
}

/** The monthly recap notification: what was spent, how it compares, and where most of it went. */
export function summaryText(s: MonthSummary, currency: string): { title: string; body: string } {
  const spent = formatCurrency(s.spent, currency);
  let body = t('{spent} spent.', { spent });
  if (s.previousSpent > 0) {
    const change = Math.round(((s.spent - s.previousSpent) / s.previousSpent) * 100);
    const vars = { spent, percent: Math.abs(change), month: s.previousMonth };
    body =
      change === 0
        ? t('{spent} spent, about the same as {month}.', vars)
        : change < 0
          ? t('{spent} spent, {percent}% less than {month}.', vars)
          : t('{spent} spent, {percent}% more than {month}.', vars);
  }
  if (s.top) {
    body += ` ${t('Most went to {category} ({amount}).', { category: translateBuiltIn(s.top.name), amount: formatCurrency(s.top.total, currency) })}`;
  }
  return { title: t('Your {month} in SpendTrak', { month: s.month }), body };
}
