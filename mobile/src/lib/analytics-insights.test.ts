import assert from 'node:assert/strict';
import { test } from 'node:test';

import { buildInsights, percentChange } from '@/lib/analytics-insights';
import { previousRange } from '@/lib/analytics-period';

const format = (n: number) => `₹${n}`;

test('the comparison period is the month, year or same number of days just before', () => {
  const today = new Date(2026, 11, 17);
  assert.deepEqual(previousRange({ kind: 'month', month: '2026-12' }, today), { from: '2026-11-01', to: '2026-12-01' });
  assert.deepEqual(previousRange({ kind: 'month', month: '2026-01' }, today), { from: '2025-12-01', to: '2026-01-01' });
  assert.deepEqual(previousRange({ kind: 'this_year' }, today), { from: '2025-01-01', to: '2026-01-01' });
  assert.deepEqual(previousRange({ kind: 'last_30' }, today), { from: '2026-10-19', to: '2026-11-18' });
  assert.deepEqual(previousRange({ kind: 'custom', from: '2026-12-10', to: '2026-12-16' }, today), { from: '2026-12-03', to: '2026-12-10' });
});

test('percent change needs something to compare with', () => {
  assert.equal(percentChange(120, 100), 20);
  assert.equal(percentChange(80, 100), -20);
  assert.equal(percentChange(50, 0), null);
});

test('insights describe the change, the top category, the biggest day, weekends and quiet days', () => {
  // Mon 7 Dec to Sun 20 Dec 2026: weekdays ₹100, weekend days ₹300, and one quiet Wednesday.
  const days = Array.from({ length: 14 }, (_, i) => {
    const date = `2026-12-${String(7 + i).padStart(2, '0')}`;
    const weekday = new Date(2026, 11, 7 + i).getDay();
    return { date, expense: i === 2 ? 0 : weekday === 0 || weekday === 6 ? 300 : 100 };
  });
  const expense = days.reduce((s, d) => s + d.expense, 0);
  const insights = buildInsights({ expense, previousExpense: expense * 2, topCategory: { name: 'Food', icon: '🍔', total: expense / 2 }, days, format });
  const byKey = Object.fromEntries(insights.map((i) => [i.key, i.text]));
  assert.equal(byKey.change, 'You spent 50% less than the period before.');
  assert.equal(byKey.top, 'Food is 50% of your spending.');
  assert.match(byKey.biggest, /^Your biggest day was .+: ₹300\.$/);
  assert.equal(byKey.weekend, 'Weekends cost 3.3× a weekday.');
  assert.equal(byKey.quiet, '1 day with no spending.');
  assert.deepEqual(buildInsights({ expense: 0, previousExpense: 0, topCategory: null, days: [], format }), []);
});
