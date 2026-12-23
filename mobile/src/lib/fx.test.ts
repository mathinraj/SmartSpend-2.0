import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';

import { fetchRate } from '@/lib/fx';

const realFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = realFetch;
});

/** Answers each URL containing a key with its body; anything else is a 404. */
function stubFetch(routes: Record<string, unknown>) {
  const asked: string[] = [];
  globalThis.fetch = (async (url: string) => {
    asked.push(url);
    const key = Object.keys(routes).find((k) => url.includes(k));
    return key ? new Response(JSON.stringify(routes[key])) : new Response('', { status: 404 });
  }) as typeof fetch;
  return asked;
}

test('a past day uses that day’s ECB rate', async () => {
  const asked = stubFetch({ 'frankfurter.dev/v1/2026-12-18': { date: '2026-12-18', rates: { INR: 92.31 } } });
  assert.deepEqual(await fetchRate('usd', 'inr', '2026-12-18', '2026-12-23'), { rate: 92.31, date: '2026-12-18', onDate: true });
  assert.equal(asked.length, 1);
});

test('a currency the ECB lacks comes from the currency API for that day', async () => {
  stubFetch({ 'currency-api@2026-12-18/v1/currencies/aed': { date: '2026-12-18', aed: { inr: 25.13 } } });
  assert.deepEqual(await fetchRate('AED', 'INR', '2026-12-18', '2026-12-23'), { rate: 25.13, date: '2026-12-18', onDate: true });
});

test('without a rate for the day, today’s is used and marked', async () => {
  stubFetch({ 'open.er-api.com/v6/latest/USD': { rates: { INR: 93 } } });
  assert.deepEqual(await fetchRate('USD', 'INR', '2026-12-18', '2026-12-23'), { rate: 93, date: '2026-12-23', onDate: false });
});

test('a spend from today asks only for the latest rate', async () => {
  const asked = stubFetch({ 'open.er-api.com/v6/latest/USD': { rates: { INR: 93 } } });
  assert.deepEqual(await fetchRate('USD', 'INR', '2026-12-23', '2026-12-23'), { rate: 93, date: '2026-12-23', onDate: true });
  assert.equal(asked.length, 1);
});
