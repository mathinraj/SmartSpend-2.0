/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { getSettings, updateSettings } from '@/db/settings';
import { migratedTestDb } from '@/db/test-db';

test('transactions started at the same moment run one after another instead of failing', async () => {
  const db = await migratedTestDb();
  await Promise.all([updateSettings(db, { profileName: 'Meena' }), updateSettings(db, { currency: 'USD' }), updateSettings(db, { hideBalances: true })]);
  const settings = await getSettings(db);
  assert.equal(settings.profileName, 'Meena');
  assert.equal(settings.currency, 'USD');
  assert.equal(settings.hideBalances, true);
});
