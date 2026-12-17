import assert from 'node:assert/strict';
import { test } from 'node:test';

import { SETTINGS_INDEX, pickSuggestions, rememberSearch, searchSettings } from '@/lib/settings-index';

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

test('suggestion chips are a changing handful of the main settings', () => {
  const first = pickSuggestions(SETTINGS_INDEX, 6, () => 0.1).map((e) => e.key);
  const second = pickSuggestions(SETTINGS_INDEX, 6, () => 0.9).map((e) => e.key);
  assert.equal(first.length, 6);
  assert.equal(new Set(first).size, 6);
  assert.notDeepEqual(first, second);
  assert.ok(!first.includes('reset'));
});

test('recent searches keep the newest first, without repeats', () => {
  assert.deepEqual(rememberSearch([], '  lock '), ['lock']);
  assert.deepEqual(rememberSearch(['lock', 'pdf'], 'PDF'), ['PDF', 'lock']);
  assert.deepEqual(rememberSearch(['a', 'b', 'c', 'd', 'e'], 'f'), ['f', 'a', 'b', 'c', 'd']);
  assert.deepEqual(rememberSearch(['lock'], '   '), ['lock']);
});
