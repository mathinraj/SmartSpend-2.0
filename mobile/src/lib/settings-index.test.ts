import assert from 'node:assert/strict';
import { test } from 'node:test';

import { SETTINGS_INDEX, searchSettings } from '@/lib/settings-index';

const english = (text: string) => text;
const keys = (query: string, translate = english) => searchSettings(SETTINGS_INDEX, query, translate).map((e) => e.key);

test('settings search finds options by title, by keyword and a level down', () => {
  assert.equal(keys('lock')[0], 'lock');
  assert.ok(keys('fingerprint').includes('lock'));
  assert.ok(keys('dark').includes('theme'));
  assert.ok(keys('gpay').includes('apps'));
  assert.ok(keys('pdf').includes('reports'));
  assert.deepEqual(keys('   '), []);
  assert.deepEqual(keys('zzz'), []);
});

test('every word must match, and titles that start with the query come first', () => {
  assert.deepEqual(keys('google drive'), ['drive']);
  const backup = keys('backup');
  assert.equal(backup[0], 'backup');
});

test('the translated title is searched too', () => {
  const hindi = (text: string) => (text === 'App lock' ? 'ऐप लॉक' : text);
  assert.equal(keys('लॉक', hindi)[0], 'lock');
});
