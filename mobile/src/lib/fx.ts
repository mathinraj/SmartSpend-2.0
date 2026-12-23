/**
 * Exchange rates for card spends in a foreign currency (the SMS doesn't say what was charged in rupees).
 * All three services are free and need no key; only the currency codes and, for a past day, the date
 * are sent, never the amount or the message.
 */

export interface FxRate {
  rate: number;
  /** The day the rate is for (`YYYY-MM-DD`): the requested day, or the last working day before it. */
  date: string;
  /** False when no rate for the requested day could be had and today's was used instead. */
  onDate: boolean;
}

const TIMEOUT_MS = 8000;

async function getJson(url: string): Promise<unknown> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const response = await fetch(url, { signal: controller.signal });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return await response.json();
  } finally {
    clearTimeout(timer);
  }
}

const valid = (rate: unknown): rate is number => typeof rate === 'number' && Number.isFinite(rate) && rate > 0;

/** ECB reference rates (about 30 major currencies), published each working day. */
async function frankfurter(from: string, to: string, date: string): Promise<FxRate | null> {
  const data = (await getJson(`https://api.frankfurter.dev/v1/${date}?base=${from}&symbols=${to}`)) as { date?: string; rates?: Record<string, unknown> } | null;
  const rate = data?.rates?.[to];
  return valid(rate) ? { rate, date: typeof data?.date === 'string' ? data.date : date, onDate: true } : null;
}

/** Daily rates for nearly every currency (fawazahmed0/exchange-api, served from jsDelivr). */
async function currencyApi(from: string, to: string, date: string): Promise<FxRate | null> {
  const base = from.toLowerCase();
  const data = (await getJson(`https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@${date}/v1/currencies/${base}.min.json`)) as Record<string, unknown> | null;
  const rate = (data?.[base] as Record<string, unknown> | undefined)?.[to.toLowerCase()];
  return valid(rate) ? { rate, date: typeof data?.date === 'string' ? data.date : date, onDate: true } : null;
}

async function latest(from: string, to: string, today: string): Promise<FxRate> {
  const data = (await getJson(`https://open.er-api.com/v6/latest/${from}`)) as { rates?: Record<string, unknown> } | null;
  const rate = data?.rates?.[to];
  if (!valid(rate)) throw new Error(`No rate for ${from} to ${to}`);
  return { rate, date: today, onDate: true };
}

/**
 * The rate from `from` to `to` on `date` (`YYYY-MM-DD`, the day the SMS arrived). Rates are daily, so the
 * time of day can't narrow it further. Falls back to today's rate, marked `onDate: false`.
 */
export async function fetchRate(from: string, to: string, date: string, today: string): Promise<FxRate> {
  const [f, t] = [from.toUpperCase(), to.toUpperCase()];
  if (date >= today) return latest(f, t, today);
  for (const source of [frankfurter, currencyApi]) {
    try {
      const found = await source(f, t, date);
      if (found) return found;
    } catch {
      // Unsupported currency or service down: try the next one.
    }
  }
  return { ...(await latest(f, t, today)), onDate: false };
}
