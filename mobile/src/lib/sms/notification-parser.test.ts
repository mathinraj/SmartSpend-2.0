/// <reference types="node" />
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { NOTIFICATION_FIXTURES } from '@/lib/sms/notification-fixtures';
import { CAPTURE_APPS, parseNotification, parseStoredNotification, storedNotification } from '@/lib/sms/notification-parser';
import { READY_CONFIDENCE } from '@/lib/sms/parser';
import { parseSender } from '@/lib/sms/senders';

function receivedAt(local: string): number {
  const [date, time] = local.split('T');
  const [y, m, d] = date.split('-').map(Number);
  const [h, min] = time.split(':').map(Number);
  return new Date(y, m - 1, d, h, min).getTime();
}

describe('notification parser fixtures', () => {
  for (const f of NOTIFICATION_FIXTURES) {
    test(f.name, () => {
      const parse = parseNotification({ pkg: f.pkg, title: f.title, text: f.text, postedAt: receivedAt(f.received) });
      assert.ok(parse);
      const { result } = parse;
      const expected = f.expect;
      if ('ignored' in expected) {
        assert.deepEqual(result.kind === 'ignored' ? result.reason : result, expected.ignored);
        return;
      }
      if ('unparsed' in expected) {
        assert.deepEqual(result.kind === 'unparsed' ? result.reason : result, expected.unparsed);
        return;
      }
      assert.equal(result.kind, 'parsed', JSON.stringify(result));
      if (result.kind !== 'parsed') return;
      const { amount, ready, ...fields } = expected;
      assert.equal(result.txn.amountMinor, Math.round(amount * 100), 'amount');
      for (const [key, value] of Object.entries(fields)) assert.deepEqual(result.txn[key as keyof typeof result.txn], value, key);
      if (ready) assert.ok(result.confidence >= READY_CONFIDENCE, `confidence ${result.confidence}`);
    });
  }
});

describe('notification keys', () => {
  const gpay = (title: string, at: number) => parseNotification({ pkg: 'com.google.android.apps.nbu.paisa.user', title, text: 'Tap to view.', postedAt: at });

  test('the same wording minutes apart is two payments; a re-post a minute later is recognised', () => {
    const first = gpay('Karthik paid you ₹40.00', receivedAt('2027-01-01T12:00'))!;
    const later = gpay('Karthik paid you ₹40.00', receivedAt('2027-01-01T12:05'))!;
    const repost = gpay('Karthik paid you ₹40.00', receivedAt('2027-01-01T12:01'))!;
    assert.ok(first.result.kind === 'parsed' && later.result.kind === 'parsed' && repost.result.kind === 'parsed');
    assert.notEqual(first.result.key, later.result.key);
    assert.ok(repost.nearKeys.includes(first.result.key));
  });

  test('bank app texts keep the SMS key, so the SMS and the notification are one message', () => {
    const f = NOTIFICATION_FIXTURES.find((x) => x.name.startsWith('JioFinance credit'))!;
    const parse = parseNotification({ pkg: f.pkg, title: f.title, text: f.text, postedAt: receivedAt(f.received) })!;
    assert.ok(parse.result.kind === 'parsed');
    assert.match(parse.result.key, /^body:[a-z0-9]+$/);
  });

  test('stored notifications read the same again', () => {
    const f = NOTIFICATION_FIXTURES[0];
    const at = receivedAt(f.received);
    const again = parseStoredNotification(f.pkg, storedNotification(f.title, f.text), at);
    assert.deepEqual(again, parseNotification({ pkg: f.pkg, title: f.title, text: f.text, postedAt: at }));
  });

  test('apps not in the list are not read', () => {
    assert.equal(parseNotification({ pkg: 'com.whatsapp', title: 'Paid ₹40 to Shop', text: '', postedAt: 0 }), null);
  });

  test('every app has a unique package and a sender the SMS parser accepts', () => {
    assert.equal(new Set(CAPTURE_APPS.map((a) => a.pkg)).size, CAPTURE_APPS.length);
    for (const a of CAPTURE_APPS) {
      const info = parseSender(a.sender);
      assert.ok(info && !info.nonFinancial, a.label);
      assert.ok(info.institution ?? a.institution, `${a.label} has no institution`);
    }
  });
});
