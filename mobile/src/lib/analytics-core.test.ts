/// <reference types="node" />
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { bucket, olderIdentity, settledEvents, uuidv7, type QueuedEvent } from '@/lib/analytics-core';

const event = (uuid: string): QueuedEvent => ({
  event: 'x',
  uuid,
  distinct_id: 'id',
  timestamp: '2026-11-30T00:00:00.000Z',
  options: { process_person_profile: false },
  properties: {},
});

describe('analytics core', () => {
  test('UUIDv7 carries the time and the version and variant bits', () => {
    const id = uuidv7(new Uint8Array(16).fill(0xff), Date.UTC(2026, 10, 30));
    assert.match(id, /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    assert.equal(parseInt(id.replace(/-/g, '').slice(0, 12), 16), Date.UTC(2026, 10, 30));
  });

  test('counts become ranges', () => {
    assert.deepEqual([0, 1, 3, 10, 11, 200, 999, 5000].map(bucket), ['0', '1', '2-5', '6-10', '11-50', '51-200', '201-1000', '1000+']);
    assert.equal(bucket(Number.NaN), '0');
  });

  test('the older ID wins, and junk from the sync file is ignored', () => {
    const local = { id: 'phone', since: '2026-11-20T00:00:00.000Z' };
    assert.deepEqual(olderIdentity(local, { id: 'web', since: '2026-11-01T00:00:00.000Z' }), { id: 'web', since: '2026-11-01T00:00:00.000Z' });
    assert.deepEqual(olderIdentity(local, { id: 'web', since: '2026-11-25T00:00:00.000Z' }), local);
    assert.deepEqual(olderIdentity(local, undefined), local);
    assert.deepEqual(olderIdentity(local, { id: 42, since: '2020-01-01' }), local);
    assert.deepEqual(olderIdentity(local, { id: 'x'.repeat(200), since: '2020-01-01' }), local);
  });

  test('only events PostHog asks to retry are kept after a send', () => {
    const batch = [event('a'), event('b'), event('c')];
    assert.deepEqual([...settledEvents(batch, 200, { a: { result: 'ok' }, b: { result: 'retry' }, c: { result: 'drop' } })], ['a', 'c']);
    assert.equal(settledEvents(batch, 0, undefined).size, 0, 'offline keeps everything');
    assert.equal(settledEvents(batch, 503, undefined).size, 0, 'server trouble keeps everything');
    assert.equal(settledEvents(batch, 400, undefined).size, 3, 'a bad request is dropped');
  });
});
