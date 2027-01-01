import { parseSms, type IgnoreReason, type SmsParseResult } from './parser';
import type { Institution } from './senders';

/**
 * Reads payment and bank app notifications with the SMS parser, so categorising, duplicate scoring and the
 * review card work unchanged. Pure (no React Native), tested with `notification-fixtures.ts`.
 */

export interface NotificationApp {
  pkg: string;
  /** Shown as the source ("Google Pay notification") and used as its sender code. */
  label: string;
  /** Sender handed to the SMS parser. Bank apps use their bank's SMS header, so learned accounts carry over. */
  sender: string;
  /** For apps the sender header doesn't identify. */
  institution?: Institution;
  /** Bank apps push their SMS text as the body; payment apps put the payment in the title. */
  read: 'body' | 'title' | 'all';
  /** Only titles like this are transactions (apps that also post news, offers and reminders). */
  only?: RegExp;
}

/** Apps with real samples. Add one only with fixtures for its wording. */
export const CAPTURE_APPS: NotificationApp[] = [
  { pkg: 'com.google.android.apps.nbu.paisa.user', label: 'Google Pay', sender: 'NT-GPAY-S', institution: { name: 'Google Pay', kind: 'app' }, read: 'all' },
  // The body after "₹1 sent successfully!" is an advert that names other people and amounts.
  { pkg: 'net.one97.paytm', label: 'Paytm', sender: 'NT-PAYTM-S', read: 'title' },
  { pkg: 'in.amazon.mShop.android.shopping', label: 'Amazon', sender: 'NT-AMZNPY-S', read: 'all' },
  { pkg: 'in.jfs.jiofinance', label: 'JioFinance', sender: 'JD-JIOPBS-S', read: 'body', only: /\bjio payments bank\b/i },
  { pkg: 'com.jio.myjio', label: 'MyJio', sender: 'JD-JIOPBS-S', read: 'body', only: /\bjio payments bank\b/i },
];

export interface NotificationInput {
  pkg: string;
  title: string;
  /** The expanded text when the app provides one, else the one-line text. */
  text: string;
  /** Epoch milliseconds. */
  postedAt: number;
}

export interface NotificationParse {
  app: NotificationApp;
  result: SmsParseResult;
  /** Keys the same notification gets when posted again a minute earlier or later. */
  nearKeys: string[];
}

// Checked on the title: cashback lands in the bank account, which reports it itself.
const IGNORE: [IgnoreReason, RegExp][] = [
  ['offer', /\b(cashback|rewards?|scratch ?cards?|offers?|vouchers?|coupons?)\b/i],
  ['failed', /\b(pending|failed|declined|unsuccessful|processing)\b/i],
  ['request', /\brequest(?:s|ed|ing)?\b/i],
];

// Wordings the SMS parser would read the wrong way round.
const PHRASES: [RegExp, string][] = [
  // Google Pay: "Karthik paid you ₹1.00"
  [/^(.+?) paid you\s+((?:₹|rs\.?|inr)\s*[0-9][0-9,]*(?:\.\d{1,2})?)/i, 'Received $2 from $1'],
];

export function parseNotification(n: NotificationInput): NotificationParse | null {
  const app = CAPTURE_APPS.find((a) => a.pkg === n.pkg);
  if (!app) return null;
  const title = n.title.trim();
  const text = n.text.trim();
  if (app.only && !app.only.test(title)) return { app, result: { kind: 'ignored', reason: 'not-financial' }, nearKeys: [] };
  const parse = (body: string) => parseSms({ sender: app.sender, body, receivedAt: n.postedAt, institution: app.institution });
  if (app.read === 'body') return { app, result: parse(text), nearKeys: [] };

  const ignored = IGNORE.find(([, re]) => re.test(title));
  if (ignored) return { app, result: { kind: 'ignored', reason: ignored[0] }, nearKeys: [] };
  let body = app.read === 'title' || !text ? title : `${title}${/[.!?]$/.test(title) ? '' : '.'} ${text}`;
  for (const [re, to] of PHRASES) body = body.replace(re, to);
  const result = parse(body);
  if (result.kind === 'ignored' || !result.key.startsWith('body:')) return { app, result, nearKeys: [] };
  // Payment app texts rarely carry a date or reference, so two ₹40 payments to one shop read the same; the minute tells them apart.
  const minute = Math.floor(n.postedAt / 60_000);
  const at = (m: number) => `${result.key}@${m}`;
  return { app, result: { ...result, key: at(minute) }, nearKeys: [at(minute - 1), at(minute + 1)] };
}

/** How a notification is kept in `sms_messages.body`: the title, a line break, then the text. */
export function storedNotification(title: string, text: string): string {
  return `${title.trim()}\n${text.trim()}`;
}

/** Reads a stored notification again (after a parser update, or for the developer export). */
export function parseStoredNotification(pkg: string, body: string, postedAt: number): NotificationParse | null {
  const cut = body.indexOf('\n');
  return parseNotification({ pkg, title: cut < 0 ? '' : body.slice(0, cut), text: cut < 0 ? body : body.slice(cut + 1), postedAt });
}
