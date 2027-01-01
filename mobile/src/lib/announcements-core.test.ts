/// <reference types="node" />
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { announcementMatches, compareVersions, localText, parseAnnouncements, type AnnouncementContext } from '@/lib/announcements-core';

const ctx: AnnouncementContext = { version: '2.7.1', build: 'github', language: 'ta', traky: true, daysSinceInstall: 10 };
const NEW_YEAR = Date.parse('2027-01-01T00:00:00+05:30');

describe('announcements', () => {
  test('reads valid entries, skips broken ones, and keeps only safe links', () => {
    const list = parseAnnouncements({
      announcements: [
        { id: 'ny', title: { en: 'Happy New Year', ta: 'புத்தாண்டு வாழ்த்துகள்' }, body: 'Cheers', show: ['popup', 'notification'], notifyAt: '2027-01-01T00:00:00+05:30', action: { label: 'Open', url: '/budgets' } },
        { id: '', title: 'No id', body: 'x' },
        { id: 'no-body', title: 'x' },
        { id: 'bad-link', title: 'x', body: 'y', action: { label: 'Go', url: 'intent://evil' } },
      ],
    });
    assert.deepEqual(list.map((a) => a.id), ['ny', 'bad-link']);
    assert.equal(list[0].notification, true);
    assert.equal(list[0].notifyAt, NEW_YEAR);
    assert.equal(list[0].action?.url, '/budgets');
    assert.equal(list[1].action, undefined);
    assert.equal(list[1].popup, true, 'popup by default');
    assert.deepEqual(parseAnnouncements('Hi! Welcome'), []);
  });

  test('criteria and the date window decide who sees it', () => {
    const [a] = parseAnnouncements([{ id: 'x', title: 't', body: 'b', start: '2026-12-31T00:00:00+05:30', end: '2027-01-07T00:00:00+05:30', when: { minVersion: '2.7.0', builds: ['github'], languages: ['ta', 'en'], traky: true, maxDaysSinceInstall: 30 } }]);
    assert.equal(announcementMatches(a, ctx, NEW_YEAR), true);
    assert.equal(announcementMatches(a, ctx, Date.parse('2027-01-08T00:00:00+05:30')), false, 'after the window');
    assert.equal(announcementMatches(a, { ...ctx, version: '2.6.9' }, NEW_YEAR), false);
    assert.equal(announcementMatches(a, { ...ctx, build: 'play' }, NEW_YEAR), false);
    assert.equal(announcementMatches(a, { ...ctx, language: 'hi' }, NEW_YEAR), false);
    assert.equal(announcementMatches(a, { ...ctx, traky: false }, NEW_YEAR), false);
    assert.equal(announcementMatches(a, { ...ctx, daysSinceInstall: 45 }, NEW_YEAR), false);
  });

  test('versions compare by number and text falls back to English', () => {
    assert.equal(compareVersions('2.7.10', '2.7.9'), 1);
    assert.equal(compareVersions('2.7', '2.7.0'), 0);
    assert.equal(localText({ en: 'Hello', ta: 'வணக்கம்' }, 'ta'), 'வணக்கம்');
    assert.equal(localText({ en: 'Hello' }, 'hi'), 'Hello');
  });
});
