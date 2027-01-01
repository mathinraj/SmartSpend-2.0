import type { IconName } from '@/components/ui/icon';
import { tKey } from '@/i18n';

/** Things a search result does other than open a screen; Settings carries them out. */
export type SettingsAction = 'home' | 'reset' | 'share' | 'updates' | 'privacy' | 'web';

export interface SettingsEntry {
  key: string;
  title: string;
  /** The Settings section it's in, shown under the result. */
  section: string;
  icon: IconName;
  /** Extra English words people may search for. The translated title and section are searched too. */
  keywords: string;
  href?: string;
  action?: SettingsAction;
}

const PREFERENCES = tKey('Preferences');
const TOOLS = tKey('Tools');
const SECURITY = tKey('Security & reminders');
const BACKUP = tKey('Backup');
const DATA = tKey('Data');
const ABOUT = tKey('About');

/** Everything Settings search can find, including options a level down (Customize, Reminders, ...). */
export const SETTINGS_INDEX: SettingsEntry[] = [
  { key: 'profile', title: tKey('Name'), section: PREFERENCES, icon: 'person', keywords: 'name profile avatar photo picture greeting', href: '/profile' },
  { key: 'currency', title: tKey('Currency'), section: PREFERENCES, icon: 'currency', keywords: 'currency money symbol rupee dollar euro', href: '/currency' },
  { key: 'language', title: tKey('Language'), section: PREFERENCES, icon: 'globe', keywords: 'language hindi tamil english translate', href: '/language' },
  { key: 'theme', title: tKey('Theme'), section: PREFERENCES, icon: 'palette', keywords: 'theme dark light mode night appearance colour color', href: '/customize' },
  { key: 'home', title: tKey('Customize home'), section: PREFERENCES, icon: 'edit', keywords: 'home layout sections order top card balance spending', action: 'home' },
  { key: 'hide', title: tKey('Hide balances'), section: PREFERENCES, icon: 'eyeOff', keywords: 'hide mask privacy amounts balance peek', href: '/customize' },
  { key: 'apps', title: tKey('Payment apps'), section: PREFERENCES, icon: 'wallet', keywords: 'payment apps gpay phonepe paytm upi cred card cash', href: '/customize?section=payment-apps' },
  { key: 'budgets', title: tKey('Budgets'), section: TOOLS, icon: 'target', keywords: 'budget limit monthly overspend', href: '/budgets' },
  { key: 'planned', title: tKey('Planned payments'), section: TOOLS, icon: 'repeat', keywords: 'planned recurring subscription emi bill rent due', href: '/planned' },
  { key: 'categories', title: tKey('Categories'), section: TOOLS, icon: 'category', keywords: 'category subcategory reorder icons', href: '/categories' },
  { key: 'splits', title: tKey('Split money'), section: TOOLS, icon: 'people', keywords: 'split friends owe settle share bill', href: '/splits' },
  { key: 'sms', title: tKey('Traky · Auto-capture'), section: TOOLS, icon: 'traky', keywords: 'sms message bank import automatic auto capture notification upi gpay phonepe paytm assistant', href: '/sms/settings' },
  { key: 'autocat', title: tKey('Auto-categorize'), section: TOOLS, icon: 'category', keywords: 'auto categorize category rules merchant uber zomato swiggy sms', href: '/sms/rules' },
  { key: 'lock', title: tKey('App lock'), section: SECURITY, icon: 'lock', keywords: 'lock pin password fingerprint biometric security', href: '/security' },
  { key: 'privacy', title: tKey('Privacy'), section: SECURITY, icon: 'verified', keywords: 'privacy usage crash reports analytics telemetry tracking data policy', href: '/privacy' },
  { key: 'reminders', title: tKey('Reminders'), section: SECURITY, icon: 'bell', keywords: 'reminder notification alert daily log due monthly summary quiet', href: '/reminders' },
  { key: 'drive', title: tKey('Google Drive'), section: BACKUP, icon: 'cloud', keywords: 'google drive sync cloud web backup', href: '/drive' },
  { key: 'backup', title: tKey('Backup & restore'), section: BACKUP, icon: 'backup', keywords: 'backup restore daily import export json file folder', href: '/backup' },
  { key: 'reports', title: tKey('Excel, PDF and CSV reports'), section: BACKUP, icon: 'table', keywords: 'export report excel pdf csv spreadsheet print', href: '/backup' },
  { key: 'experimental', title: tKey('Experimental features'), section: DATA, icon: 'science', keywords: 'experimental beta sample data demo', href: '/experimental' },
  { key: 'reset', title: tKey('Reset everything'), section: DATA, icon: 'delete', keywords: 'reset delete erase clear start over', action: 'reset' },
  { key: 'feedback', title: tKey('Send feedback'), section: ABOUT, icon: 'feedback', keywords: 'feedback bug report suggest feature contact help', href: '/feedback' },
  { key: 'share', title: tKey('Share SpendTrak'), section: ABOUT, icon: 'share', keywords: 'share friend invite recommend', action: 'share' },
  { key: 'tour', title: tKey('App tour'), section: ABOUT, icon: 'sparkles', keywords: 'tour guide help features intro tutorial', href: '/tour' },
  { key: 'more', title: tKey('More apps'), section: ABOUT, icon: 'apps', keywords: 'more apps other tools', href: '/more-apps' },
  { key: 'updates', title: tKey('Check for updates'), section: ABOUT, icon: 'systemUpdate', keywords: 'update version new download', action: 'updates' },
  { key: 'privacy', title: tKey('Privacy policy'), section: ABOUT, icon: 'verified', keywords: 'privacy policy data', action: 'privacy' },
  { key: 'web', title: tKey('Use on the web'), section: ABOUT, icon: 'globe', keywords: 'web browser computer website laptop', action: 'web' },
];

/** Entries suggested as chips under the search box, a few at a time. */
const SUGGESTED = ['currency', 'lock', 'backup', 'theme', 'sms', 'budgets', 'reminders', 'drive', 'categories', 'language', 'hide', 'apps', 'planned', 'splits', 'home', 'tour'];

/** `count` suggestions in a random order, so the row changes from visit to visit. */
export function pickSuggestions(entries: SettingsEntry[], count: number, random: () => number = Math.random): SettingsEntry[] {
  const pool = entries.filter((e) => SUGGESTED.includes(e.key));
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, count);
}

/** The recent searches with `query` added first: no repeats (ignoring case), newest `max` kept. */
export function rememberSearch(recent: string[], query: string, max = 5): string[] {
  const text = query.trim();
  if (!text) return recent;
  return [text, ...recent.filter((r) => r.toLowerCase() !== text.toLowerCase())].slice(0, max);
}

/**
 * Entries matching every word of `query`, best first: titles that start with it, then titles that
 * contain it, then matches in the section or keywords. `translate` gives the title in the app's language.
 */
export function searchSettings(entries: SettingsEntry[], query: string, translate: (text: string) => string): SettingsEntry[] {
  const words = query.toLowerCase().trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const scored = entries.flatMap((entry) => {
    const title = `${translate(entry.title)} ${entry.title}`.toLowerCase();
    const haystack = `${title} ${translate(entry.section)} ${entry.section} ${entry.keywords}`.toLowerCase();
    if (!words.every((w) => haystack.includes(w))) return [];
    const first = words[0];
    const score = title.startsWith(first) || title.includes(` ${first}`) ? 0 : title.includes(first) ? 1 : 2;
    return [{ entry, score }];
  });
  return scored.sort((a, b) => a.score - b.score).map((s) => s.entry);
}
