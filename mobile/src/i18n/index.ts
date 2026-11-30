import { useSyncExternalStore } from 'react';

import { STRINGS } from '@/i18n/strings';

/**
 * App languages. English text is the key: `t('Add budget')` looks the text up in the Hindi or Tamil
 * dictionary (`src/i18n/strings/`) and falls back to English when a translation is missing.
 * `{name}` placeholders are filled from `vars`. `src/i18n/strings.test.ts` checks every literal key
 * has both translations.
 */
export type Language = 'en' | 'hi' | 'ta';
export type LanguagePreference = 'system' | Language;

export const LANGUAGES: { code: Language; name: string; native: string }[] = [
  { code: 'en', name: 'English', native: 'English' },
  { code: 'hi', name: 'Hindi', native: 'हिन्दी' },
  { code: 'ta', name: 'Tamil', native: 'தமிழ்' },
];

/** The phone's language, when it's one the app speaks; otherwise English. */
export function deviceLanguage(): Language {
  try {
    const code = Intl.DateTimeFormat().resolvedOptions().locale.split('-')[0];
    return code === 'hi' || code === 'ta' ? code : 'en';
  } catch {
    return 'en';
  }
}

let current: Language = deviceLanguage();
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/**
 * Switches the language. With `notify: false` (while rendering, so the first frame is already right)
 * components aren't told yet; call `notifyLanguageChange()` from an effect afterwards.
 */
export function setLanguagePreference(preference: LanguagePreference, { notify = true } = {}) {
  const next = preference === 'system' ? deviceLanguage() : preference;
  if (next === current) return;
  current = next;
  if (notify) notifyLanguageChange();
}

export function notifyLanguageChange() {
  listeners.forEach((l) => l());
}

export function currentLanguage(): Language {
  return current;
}

type Translate = (text: string, vars?: Record<string, string | number>) => string;

function translate(language: Language, text: string, vars?: Record<string, string | number>): string {
  const translated = language === 'en' ? text : (STRINGS[language][text] ?? text);
  if (!vars) return translated;
  return translated.replace(/\{(\w+)\}/g, (match, key: string) => (key in vars ? String(vars[key]) : match));
}

/** The text in the current language, with `{name}` placeholders filled from `vars`. */
export const t: Translate = (text, vars) => translate(current, text, vars);

// One function per language: the React Compiler caches `t('…')` results until `t` itself changes.
const TRANSLATORS = Object.fromEntries(
  LANGUAGES.map(({ code }) => [code, ((text, vars) => translate(code, text, vars)) as Translate])
) as Record<Language, Translate>;

/**
 * A stored name (category, subcategory, account type) in the app's language when it's one of the
 * built-in English names (`strings/built-in.ts`); names the user typed come back unchanged.
 */
export function translateBuiltIn(name: string | null | undefined): string {
  return name ? t(name) : '';
}

/** Marks text for translation where it's defined (constants), for the completeness test; translate it with `t()` where it's shown. */
export const tKey = (text: string) => text;

/** `t`, and re-renders the component when the language changes. Use in components. */
export function useT(): Translate {
  return TRANSLATORS[useSyncExternalStore(subscribe, currentLanguage)];
}

/** Locale for dates and numbers: the phone's own for English, so formats don't change for English users. */
export function localeTag(): string | undefined {
  return current === 'hi' ? 'hi-IN' : current === 'ta' ? 'ta-IN' : undefined;
}
