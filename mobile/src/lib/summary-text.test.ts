/// <reference types="node" />
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { summaryText } from '@/lib/summary-text';

const base = { month: 'November', previousMonth: 'October', spent: 8800, previousSpent: 10000, top: { name: 'Food & Dining', total: 3609 } };

describe('monthly summary text', () => {
  test('compares with last month and names the top category', () => {
    const { title, body } = summaryText(base, 'INR');
    assert.equal(title, 'Your November in SpendTrak');
    assert.match(body, /^₹8,800(\.00)? spent, 12% less than October\. Most went to Food & Dining \(₹3,609(\.00)?\)\.$/);
  });

  test('says more, about the same, or nothing when last month had no spending', () => {
    assert.match(summaryText({ ...base, spent: 11500 }, 'INR').body, /15% more than October/);
    assert.match(summaryText({ ...base, spent: 10020 }, 'INR').body, /about the same as October/);
    assert.doesNotMatch(summaryText({ ...base, previousSpent: 0, top: null }, 'INR').body, /October|Most/);
  });
});
