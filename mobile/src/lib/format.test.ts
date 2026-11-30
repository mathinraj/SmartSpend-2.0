/// <reference types="node" />
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { formatCompactCurrency } from '@/lib/format';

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
