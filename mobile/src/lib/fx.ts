/**
 * Today's exchange rate, for card spends in a foreign currency (the SMS doesn't say what was charged in
 * rupees). open.er-api.com is free and needs no key; only the currency code is sent.
 */
export async function fetchRate(from: string, to: string): Promise<number> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const response = await fetch(`https://open.er-api.com/v6/latest/${encodeURIComponent(from.toUpperCase())}`, { signal: controller.signal });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const data: unknown = await response.json();
    const rate = (data as { rates?: Record<string, unknown> } | null)?.rates?.[to.toUpperCase()];
    if (typeof rate !== 'number' || !Number.isFinite(rate) || rate <= 0) throw new Error(`No rate for ${from} to ${to}`);
    return rate;
  } finally {
    clearTimeout(timer);
  }
}
