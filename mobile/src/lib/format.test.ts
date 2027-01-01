/// <reference types="node" />
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { periodForPreset, periodRange } from '@/lib/analytics-period';
import { calendarMonthRange, formatCompactCurrency, monthKeyOf, monthKeyRange, monthRange, setMonthStartDay } from '@/lib/format';

describe('month start day', () => {
  test('months run from the start day to the day before it next month, across a year end', () => {
    setMonthStartDay(25);
    try {
      assert.deepEqual(monthRange(new Date(2027, 0, 10)), { from: '2026-12-25', to: '2027-01-25' });
      assert.deepEqual(monthRange(new Date(2027, 0, 25)), { from: '2027-01-25', to: '2027-02-25' });
      assert.equal(monthKeyOf(new Date(2027, 0, 10)), '2026-12');
      assert.deepEqual(monthKeyRange('2026-12'), { from: '2026-12-25', to: '2027-01-25' });
      assert.deepEqual(calendarMonthRange(new Date(2027, 0, 10)), { from: '2027-01-01', to: '2027-02-01' });
      // "This month" in Analytics always contains today.
      const today = new Date(2027, 0, 28);
      const range = periodRange(periodForPreset('this_month', { kind: 'this_year' }, today), today);
      assert.ok(range.from <= '2027-01-28' && '2027-01-28' < range.to, JSON.stringify(range));
    } finally {
      setMonthStartDay(1);
    }
  });

  test('day 1 keeps calendar months', () => {
    assert.deepEqual(monthRange(new Date(2027, 1, 14)), { from: '2027-02-01', to: '2027-03-01' });
  });
});

describe('formatCompactCurrency', () => {
  test('uses thousand, lakh and crore for rupees', () => {
    assert.equal(formatCompactCurrency(850, 'INR'), '₹850');
    assert.equal(formatCompactCurrency(30321, 'INR'), '₹30.3K');
    assert.equal(formatCompactCurrency(163800.5, 'INR'), '₹1.6L');
    assert.equal(formatCompactCurrency(20000000, 'INR'), '₹2Cr');
  });

  test('uses thousand, million and billion otherwise, and keeps the sign', () => {
    assert.equal(formatCompactCurrency(1500, 'USD'), '$1.5K');
    assert.equal(formatCompactCurrency(-2400000, 'USD'), '-$2.4M');
    assert.equal(formatCompactCurrency(150000, 'USD'), '$150K');
  });
});
