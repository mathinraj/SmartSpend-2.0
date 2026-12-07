import assert from 'node:assert/strict';
import { test } from 'node:test';

import { showCurrencyChip } from '@/lib/onboarding';

test('Home shows the quick currency button only in the first two days after setup', () => {
  const setup = Date.parse('2026-12-01T10:00:00Z');
  const day = 86_400_000;
  const settings = { onboardedAt: new Date(setup).toISOString() };
  assert.equal(showCurrencyChip(settings, setup + day), true);
  assert.equal(showCurrencyChip(settings, setup + 1.9 * day), true);
  assert.equal(showCurrencyChip(settings, setup + 2 * day), false);
  // People who set up before onboardedAt existed never see it.
  assert.equal(showCurrencyChip({ onboardedAt: null }, setup), false);
  assert.equal(showCurrencyChip(undefined, setup), false);
});
