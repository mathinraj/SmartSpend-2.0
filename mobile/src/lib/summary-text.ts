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
  const parts = [`${formatCurrency(s.spent, currency)} spent`];
  if (s.previousSpent > 0) {
    const change = Math.round(((s.spent - s.previousSpent) / s.previousSpent) * 100);
    parts[0] +=
      change === 0
        ? `, about the same as ${s.previousMonth}`
        : `, ${Math.abs(change)}% ${change < 0 ? 'less' : 'more'} than ${s.previousMonth}`;
  }
  let body = `${parts[0]}.`;
  if (s.top) body += ` Most went to ${s.top.name} (${formatCurrency(s.top.total, currency)}).`;
  return { title: `Your ${s.month} in SpendTrak`, body };
}
