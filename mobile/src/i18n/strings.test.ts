/// <reference types="node" />
/**
 * Every literal `t('…')` / `tKey('…')` in the app has a Hindi and a Tamil translation, with the same
 * `{placeholders}`, and every built-in category name is translated.
 */
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, test } from 'node:test';

import { DEFAULT_EXPENSE_CATEGORIES, DEFAULT_INCOME_CATEGORIES } from '@/constants/categories';
import { STRINGS } from '@/i18n/strings';

const SRC = join(import.meta.dirname, '..');

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return name === 'i18n' ? [] : sourceFiles(path);
    return /\.(ts|tsx)$/.test(name) && !/\.test\.ts$/.test(name) ? [path] : [];
  });
}

/** First-argument string literals of t(), tKey(); template literals only when they have no `${}`. */
function usedKeys(): Map<string, string> {
  const keys = new Map<string, string>();
  const call = /\b(?:t|tKey)\(\s*(?:'((?:\\.|[^'\\])*)'|"((?:\\.|[^"\\])*)"|`((?:\\.|[^`\\$])*)`)/g;
  for (const file of sourceFiles(SRC)) {
    const text = readFileSync(file, 'utf8');
    for (const m of text.matchAll(call)) {
      const raw = m[1] ?? m[2] ?? m[3];
      const key = raw.replace(/\\(['"`\\])/g, '$1').replace(/\\n/g, '\n');
      if (!keys.has(key)) keys.set(key, file.slice(SRC.length + 1));
    }
  }
  return keys;
}

const placeholders = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

describe('translations', () => {
  const keys = usedKeys();

  for (const lang of ['hi', 'ta'] as const) {
    test(`every text has a ${lang === 'hi' ? 'Hindi' : 'Tamil'} translation`, () => {
      const missing = [...keys].filter(([key]) => !(key in STRINGS[lang])).map(([key, file]) => `${file}: ${key}`);
      assert.deepEqual(missing, []);
    });

    test(`${lang} translations keep the placeholders`, () => {
      const wrong = Object.entries(STRINGS[lang])
        .filter(([en, tr]) => placeholders(en).join() !== placeholders(tr).join())
        .map(([en, tr]) => `${en} → ${tr}`);
      assert.deepEqual(wrong, []);
    });
  }

  test('built-in category names are translated', () => {
    const names = [...DEFAULT_EXPENSE_CATEGORIES, ...DEFAULT_INCOME_CATEGORIES].flatMap((c) => [c.name, ...(c.subcategories ?? []).map((s) => s.name)]);
    for (const lang of ['hi', 'ta'] as const) {
      assert.deepEqual(names.filter((n) => !(n in STRINGS[lang])), [], lang);
    }
  });
});
