/// <reference types="node" />
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { listAccounts } from '@/db/accounts';
import { loadSampleData, removeSampleData, sampleAmount, sampleFor } from '@/db/sample-data';
import { getSettings, updateSettings } from '@/db/settings';
import { readSnapshot } from '@/db/sync';
import { migratedTestDb } from '@/db/test-db';

describe('sample data', () => {
  test('amounts look like local prices', () => {
    assert.equal(sampleAmount(15.49, 1), 15.49);
    assert.equal(sampleAmount(15.49, 0.79), 12.24);
    assert.equal(sampleAmount(4.5, 150), 680);
    assert.equal(sampleAmount(24, 18), 432);
    assert.equal(sampleAmount(4200, 15500), 65_100_000);
  });

  test('rupees get the Indian sample, other currencies a light local one', () => {
    assert.ok(sampleFor('INR').accounts.some((a) => a.name === 'HDFC Savings'));
    const us = sampleFor('USD');
    assert.deepEqual(us.accounts.map((a) => a.name), ['Chase Checking', 'Amex Gold Card', 'Cash']);
    assert.ok(us.transactions.length < sampleFor('INR').transactions.length + 2);
    assert.ok(sampleFor('JPY').transactions.every((t) => Number.isInteger(t.amount)));
    assert.equal(sampleFor('BRL').accounts[0].name, 'Main Bank Account');
  });

  test('a local sample loads with its own people, stays out of sync, and is removed completely', async () => {
    const db = await migratedTestDb();
    await updateSettings(db, { currency: 'GBP' });
    await loadSampleData(db);
    assert.deepEqual((await listAccounts(db)).map((a) => a.name).sort(), ['Barclaycard', 'Barclays Current Account', 'Cash']);
    assert.deepEqual((await getSettings(db)).splitPeople, ['Oliver', 'Amelia', 'Harry']);

    const snapshot = await readSnapshot(db);
    assert.equal(snapshot.tables.accounts.length, 0);
    assert.deepEqual(snapshot.settings.splitPeople ?? [], []);

    await removeSampleData(db);
    assert.equal((await listAccounts(db)).length, 0);
    assert.deepEqual((await getSettings(db)).splitPeople, []);
  });
});
