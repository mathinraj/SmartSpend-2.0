import { parseSms, type IgnoreReason, type SmsParseResult } from './parser';
import type { Institution } from './senders';

/**
 * Reads payment and bank app notifications with the SMS parser, so categorising, duplicate scoring and the
 * review card work unchanged. Pure (no React Native), tested with `notification-fixtures.ts`.
 */

export type NotificationAppKind = 'upi' | 'bank' | 'card';

export interface NotificationApp {
  pkg: string;
  /** Shown as the source ("Google Pay notification") and used as its sender code. */
  label: string;
  kind: NotificationAppKind;
  /** Sender handed to the SMS parser. Bank and card apps use their bank's SMS header, so learned accounts carry over. */
  sender: string;
  /** For apps the sender header doesn't identify. */
  institution?: Institution;
  /**
   * `body`: the app pushes its SMS text as the body (bank and card apps; the title is tried too if the body
   * alone isn't a transaction). `title`: the payment is in the title and the body is an advert. `all`: both.
   */
  read?: 'body' | 'title' | 'all';
  /** Only notifications whose title or text match are transactions (apps that also post news, offers and bills). */
  only?: RegExp;
}

const app = (name: string): Institution => ({ name, kind: 'app' });
const card = (name: string): Institution => ({ name, kind: 'card' });
const bankNews = /\b(payments bank|a\/c|acct|account)\b/i;

/**
 * Apps whose notifications are read. Package names are from their Play Store listings. Fixtures exist for
 * Google Pay, Paytm, Amazon and JioFinance; the rest use the same rules until real samples arrive.
 */
export const CAPTURE_APPS: NotificationApp[] = [
  // UPI and wallet apps
  { pkg: 'com.google.android.apps.nbu.paisa.user', label: 'Google Pay', kind: 'upi', sender: 'NT-GPAY-S', institution: app('Google Pay') },
  { pkg: 'com.phonepe.app', label: 'PhonePe', kind: 'upi', sender: 'NT-PHONPE-S' },
  // The body after "₹1 sent successfully!" is an advert that names other people and amounts.
  { pkg: 'net.one97.paytm', label: 'Paytm', kind: 'upi', sender: 'NT-PAYTM-S', read: 'title' },
  { pkg: 'in.amazon.mShop.android.shopping', label: 'Amazon', kind: 'upi', sender: 'NT-AMZNPY-S' },
  { pkg: 'in.org.npci.upiapp', label: 'BHIM', kind: 'upi', sender: 'NT-BHIM-S', institution: app('BHIM') },
  { pkg: 'com.dreamplug.androidapp', label: 'CRED', kind: 'upi', sender: 'NT-CREDAPP-S', institution: app('CRED') },
  { pkg: 'com.mobikwik_new', label: 'MobiKwik', kind: 'upi', sender: 'NT-MOBIKW-S' },
  { pkg: 'com.naviapp', label: 'Navi', kind: 'upi', sender: 'NT-NAVIAPP-S', institution: app('Navi') },
  { pkg: 'money.super.payments', label: 'super.money', kind: 'upi', sender: 'NT-SUPERM-S', institution: app('super.money') },
  { pkg: 'com.freecharge.android', label: 'Freecharge', kind: 'upi', sender: 'NT-FRCHRG-S', institution: app('Freecharge') },
  { pkg: 'com.hdfcbank.payzapp', label: 'PayZapp', kind: 'upi', sender: 'NT-PAYZAP-S', institution: app('PayZapp') },
  { pkg: 'com.sbi.upi', label: 'BHIM SBI Pay', kind: 'upi', sender: 'NT-SBIUPI-S' },
  { pkg: 'com.upi.axispay', label: 'Axis Pay', kind: 'upi', sender: 'NT-AXISPY-S' },
  { pkg: 'com.epifi.paisa', label: 'Fi', kind: 'upi', sender: 'NT-FIMONY-S', institution: app('Fi') },
  { pkg: 'money.jupiter', label: 'Jupiter', kind: 'upi', sender: 'NT-JUPITR-S', institution: app('Jupiter') },
  { pkg: 'in.jfs.jiofinance', label: 'JioFinance', kind: 'bank', sender: 'JD-JIOPBS-S', only: /\bjio payments bank\b/i },
  { pkg: 'com.jio.myjio', label: 'MyJio', kind: 'bank', sender: 'JD-JIOPBS-S', only: /\bjio payments bank\b/i },
  // Bank apps
  { pkg: 'com.sbi.lotusintouch', label: 'YONO SBI', kind: 'bank', sender: 'NT-SBIINB-S' },
  { pkg: 'com.snapwork.hdfc', label: 'HDFC Bank', kind: 'bank', sender: 'NT-HDFCBK-S' },
  { pkg: 'com.csam.icici.bank.imobile', label: 'ICICI iMobile', kind: 'bank', sender: 'NT-ICICIB-S' },
  { pkg: 'com.axis.mobile', label: 'Axis Mobile', kind: 'bank', sender: 'NT-AXISBK-S' },
  { pkg: 'com.msf.kbank.mobile', label: 'Kotak', kind: 'bank', sender: 'NT-KOTAKB-S' },
  { pkg: 'com.kotak811mobilebankingapp.instantsavingsupiscanandpayrecharge', label: 'Kotak811', kind: 'bank', sender: 'NT-KOTAKB-S' },
  { pkg: 'com.Version1', label: 'PNB ONE', kind: 'bank', sender: 'NT-PNBSMS-S' },
  { pkg: 'com.bankofbaroda.mconnect', label: 'bob World', kind: 'bank', sender: 'NT-BOBTXN-S' },
  { pkg: 'com.canarabank.mobility', label: 'Canara ai1', kind: 'bank', sender: 'NT-CANBNK-S' },
  { pkg: 'com.infrasoft.uboi', label: 'Union ease', kind: 'bank', sender: 'NT-UNIONB-S' },
  { pkg: 'com.idfcfirstbank.optimus', label: 'IDFC FIRST', kind: 'bank', sender: 'NT-IDFCFB-S' },
  { pkg: 'com.fss.indus', label: 'IndusInd', kind: 'bank', sender: 'NT-INDUSB-S' },
  { pkg: 'com.fedmobile', label: 'FedMobile', kind: 'bank', sender: 'NT-FEDBNK-S' },
  { pkg: 'in.irisbyyes.app', label: 'YES BANK IRIS', kind: 'bank', sender: 'NT-YESBNK-S' },
  { pkg: 'com.boi.ua.android', label: 'BOI Mobile', kind: 'bank', sender: 'NT-BOIIND-S' },
  { pkg: 'com.fss.iob6', label: 'IOB Mobile', kind: 'bank', sender: 'NT-IOBCHN-S' },
  { pkg: 'com.infrasofttech.CentralBank', label: 'Cent Mobile', kind: 'bank', sender: 'NT-CENTBK-S' },
  { pkg: 'com.ausmallfinancebank.amb', label: 'AU 0101', kind: 'bank', sender: 'NT-AUBANK-S' },
  { pkg: 'com.rblbank.mobank', label: 'RBL MyBank', kind: 'bank', sender: 'NT-RBLBNK-S' },
  { pkg: 'com.dbs.in.digitalbank', label: 'DBS digibank', kind: 'bank', sender: 'NT-DBSBNK-S' },
  { pkg: 'in.hsbc.hsbcindia', label: 'HSBC India', kind: 'bank', sender: 'NT-HSBCIN-S' },
  { pkg: 'com.iexceed.appzillon.ippbMB', label: 'IPPB', kind: 'bank', sender: 'NT-IPBMSG-S' },
  // Airtel Thanks is mostly about the phone plan; only its payments bank alerts count.
  { pkg: 'com.myairtelapp', label: 'Airtel Thanks', kind: 'bank', sender: 'NT-AIRBNK-S', only: bankNews },
  // Credit card apps
  { pkg: 'com.ge.capital.konysbiapp', label: 'SBI Card', kind: 'card', sender: 'NT-SBICRD-S' },
  { pkg: 'com.creditcard.onecard', label: 'OneCard', kind: 'card', sender: 'NT-ONECRD-S' },
  { pkg: 'com.americanexpress.android.acctsvcs.in', label: 'Amex India', kind: 'card', sender: 'NT-AMEXIN-S' },
  { pkg: 'com.bob.fe', label: 'BOBCARD', kind: 'card', sender: 'NT-BOBCRD-S' },
  { pkg: 'cards.uni.app.credit', label: 'Uni', kind: 'card', sender: 'NT-UNICRD-S' },
  { pkg: 'cards.scapia.android', label: 'Scapia', kind: 'card', sender: 'NT-SCAPIA-S', institution: card('Scapia') },
  { pkg: 'indwin.c3.shareapp', label: 'slice', kind: 'card', sender: 'NT-SLICEIT-S' },
  { pkg: 'in.gokiwi.kiwitpap', label: 'Kiwi', kind: 'card', sender: 'NT-KIWI-S', institution: card('Kiwi'), read: 'all' },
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
  const found = CAPTURE_APPS.find((a) => a.pkg === n.pkg);
  if (!found) return null;
  const title = n.title.trim();
  const text = n.text.trim();
  const ignored = (reason: IgnoreReason): NotificationParse => ({ app: found, result: { kind: 'ignored', reason }, nearKeys: [] });
  if (found.only && !found.only.test(`${title}\n${text}`)) return ignored('not-financial');
  const rule = IGNORE.find(([, re]) => re.test(title));
  if (rule) return ignored(rule[0]);

  const parse = (body: string) => parseSms({ sender: found.sender, body, receivedAt: n.postedAt, institution: found.institution });
  const read = found.read ?? (found.kind === 'upi' ? 'all' : 'body');
  // A bank app's body is its SMS text: same key as the SMS, so the two are one message.
  if (read === 'body') {
    const result = parse(text);
    if (result.kind === 'parsed' || !title) return { app: found, result, nearKeys: [] };
  }
  let body = read === 'title' || !text ? title : `${title}${/[.!?]$/.test(title) ? '' : '.'} ${text}`;
  for (const [re, to] of PHRASES) body = body.replace(re, to);
  const result = parse(body);
  if (result.kind === 'ignored' || !result.key.startsWith('body:')) return { app: found, result, nearKeys: [] };
  // App texts rarely carry a date or reference, so two ₹40 payments to one shop read the same; the minute tells them apart.
  const minute = Math.floor(n.postedAt / 60_000);
  const at = (m: number) => `${result.key}@${m}`;
  return { app: found, result: { ...result, key: at(minute) }, nearKeys: [at(minute - 1), at(minute + 1)] };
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
