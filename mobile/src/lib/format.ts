import { getCurrency } from '@/constants/currencies';
import { localeTag, t } from '@/i18n';

export function formatCurrency(amount: number, currencyCode: string): string {
  const symbol = getCurrency(currencyCode)?.symbol ?? '';
  const formatted = Math.abs(amount).toLocaleString(localeTag(), {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return `${amount < 0 ? '-' : ''}${symbol}${formatted}`;
}

/** `₹30.3K`, `₹1.6L`, `₹2Cr` (lakh and crore for rupees; M and B otherwise), where the full amount won't fit. */
export function formatCompactCurrency(amount: number, currencyCode: string): string {
  const symbol = getCurrency(currencyCode)?.symbol ?? '';
  const units: [number, string][] =
    currencyCode === 'INR'
      ? [[1e7, 'Cr'], [1e5, 'L'], [1e3, 'K']]
      : [[1e9, 'B'], [1e6, 'M'], [1e3, 'K']];
  const abs = Math.abs(amount);
  const [size, suffix] = units.find(([s]) => abs >= s) ?? [1, ''];
  const value = abs / size;
  const digits = suffix === '' || value >= 100 ? 0 : 1;
  const text = value.toLocaleString(localeTag(), { maximumFractionDigits: digits });
  return `${amount < 0 ? '-' : ''}${symbol}${text}${suffix}`;
}

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

/** `YYYY-MM-DD` in the device's local time zone. */
export function toDateKey(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Parses a `YYYY-MM-DD` key as local midnight. `new Date(key)` would parse it as UTC. */
export function parseDateKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
}

/** `HH:mm` in local time. */
export function toTimeKey(date: Date): string {
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** Combines a `YYYY-MM-DD` key and optional `HH:mm` into a local `Date`. */
export function fromDateTimeKeys(dateKey: string, timeKey: string | null): Date {
  const date = parseDateKey(dateKey);
  if (timeKey) {
    const [h, m] = timeKey.split(':').map(Number);
    date.setHours(h, m);
  }
  return date;
}

export function formatTime(timeKey: string): string {
  return fromDateTimeKeys(toDateKey(new Date()), timeKey).toLocaleTimeString(localeTag(), {
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function formatLongDate(key: string): string {
  return parseDateKey(key).toLocaleDateString(localeTag(), {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

/**
 * Keeps only a valid amount as the user types: digits, one decimal separator, at most two decimals.
 * Accepts `,` as the separator because some Android keyboards emit it.
 */
export function sanitizeAmountInput(text: string): string {
  const normalized = text.replace(',', '.').replace(/[^0-9.]/g, '');
  const [whole, ...rest] = normalized.split('.');
  if (rest.length === 0) return whole;
  return `${whole}.${rest.join('').slice(0, 2)}`;
}

export function parseAmount(text: string): number {
  const value = Number.parseFloat(text);
  return Number.isFinite(value) ? value : 0;
}

export function addDays(date: Date, days: number): Date {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
}

/** `YYYY-MM` for the month containing `date`. */
export function toMonthKey(date: Date): string {
  return toDateKey(date).slice(0, 7);
}

/** First day of the month `months` away from the month containing `date`. */
export function shiftMonth(date: Date, months: number): Date {
  return new Date(date.getFullYear(), date.getMonth() + months, 1);
}

let monthStartDay = 1;

/** The day of the month budgets and "this month" start on (1–28, e.g. payday). Set from settings by the root layout. */
export function setMonthStartDay(day: number) {
  monthStartDay = Math.min(28, Math.max(1, Math.round(day) || 1));
}

export function getMonthStartDay(): number {
  return monthStartDay;
}

/**
 * Inclusive start and exclusive end date keys for the month containing `date`, where months start on the
 * month start day (with day 25: 25 Dec up to, not including, 25 Jan).
 */
export function monthRange(date: Date): { from: string; to: string } {
  const start = new Date(date.getFullYear(), date.getMonth() - (date.getDate() < monthStartDay ? 1 : 0), monthStartDay);
  return { from: toDateKey(start), to: toDateKey(new Date(start.getFullYear(), start.getMonth() + 1, monthStartDay)) };
}

/** The month (as `monthRange` counts it) that starts in calendar month `key` (`YYYY-MM`). */
export function monthKeyRange(key: string): { from: string; to: string } {
  const [y, m] = key.split('-').map(Number);
  return monthRange(new Date(y, m - 1, monthStartDay));
}

/** `YYYY-MM` of the calendar month the month containing `date` starts in; pairs with `monthKeyRange`. */
export function monthKeyOf(date: Date): string {
  return monthRange(date).from.slice(0, 7);
}

/** The calendar month containing `date`, whatever the month start day (calendars, per-calendar-month totals). */
export function calendarMonthRange(date: Date): { from: string; to: string } {
  return {
    from: toDateKey(new Date(date.getFullYear(), date.getMonth(), 1)),
    to: toDateKey(new Date(date.getFullYear(), date.getMonth() + 1, 1)),
  };
}

/** The name of the month starting in `key`: "January 2027", or "25 Jan – 24 Feb" when months start later than the 1st. */
export function monthKeyLabel(key: string): string {
  if (monthStartDay === 1) return formatMonth(parseDateKey(`${key}-01`));
  const { from, to } = monthKeyRange(key);
  return `${formatShortDate(from)} – ${formatShortDate(toDateKey(addDays(parseDateKey(to), -1)))}`;
}

export function formatMonth(date: Date): string {
  return date.toLocaleDateString(localeTag(), { month: 'long', year: 'numeric' });
}

/** `3 Nov`, or `3 Nov 2025` outside the current year. */
export function formatShortDate(key: string): string {
  return parseDateKey(key).toLocaleDateString(localeTag(), {
    day: 'numeric',
    month: 'short',
    year: key.slice(0, 4) === toDateKey(new Date()).slice(0, 4) ? undefined : 'numeric',
  });
}

export function formatDayLabel(key: string): string {
  const today = toDateKey(new Date());
  if (key === today) return t('Today');
  if (key === toDateKey(addDays(new Date(), -1))) return t('Yesterday');
  return parseDateKey(key).toLocaleDateString(localeTag(), {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: key.slice(0, 4) === today.slice(0, 4) ? undefined : 'numeric',
  });
}

export function greeting(now = new Date()): string {
  const hour = now.getHours();
  if (hour < 12) return t('Good morning');
  if (hour < 17) return t('Good afternoon');
  return t('Good evening');
}
