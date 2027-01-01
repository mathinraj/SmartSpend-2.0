import type { SQLiteDatabase } from 'expo-sqlite';

import { listAccounts } from '@/db/accounts';
import { isUncategorized, listCategories, UNCATEGORIZED_IDS } from '@/db/categories';
import { getSettings } from '@/db/settings';
import {
  addSmsTransaction,
  findManualMatch,
  findSmsIdByKey,
  getAccountHint,
  getSmsMessage,
  insertSmsMessage,
  knownNotifications,
  knownSmsIds,
  listDedupCandidates,
  listHintRows,
  listMerchantCategories,
  listReparseCandidates,
  listSmsReview,
  matchHint,
  updateSmsParse,
  type HintRow,
  type SmsChoice,
  type SmsMessage,
  type SmsSource,
} from '@/db/sms';
import type { NewTransaction } from '@/db/transactions';
import { guessCategory, merchantKey, userRuleFor, type CategorizeOptions, type CategoryGuess } from '@/lib/sms/categorize';
import { duplicateScore, isCardPaymentPair, MERGE_SCORE, POSSIBLE_SCORE } from '@/lib/sms/dedup';
import type { InboxSms } from '@/lib/sms/native';
import { parseNotification, parseStoredNotification, storedNotification } from '@/lib/sms/notification-parser';
import type { KeptNotification } from '@/lib/sms/notification-reader';
import { parseSms, READY_CONFIDENCE, SMS_PARSER_VERSION, type ParsedSms, type SmsParseResult } from '@/lib/sms/parser';
import { parseSender } from '@/lib/sms/senders';
import type { Account, Category, CategoryKind } from '@/types/models';

const HOUR = 3_600_000;

export interface IngestOptions {
  ignoredSenders: string[];
  autoAdd: boolean;
}

export interface IngestResult {
  /** New items waiting in the review list. */
  pending: number;
  autoAdded: number;
  /** Newly read bank messages per sender code (DLT header such as `HDFCBK`), for the parse-rate analytics. */
  senders: Record<string, { parsed: number; unparsed: number }>;
}

/** One message from the SMS inbox or the notification queue, already parsed. */
interface Incoming {
  source: SmsSource;
  smsId: number | null;
  sender: string;
  senderCode: string | null;
  receivedAt: number;
  body: string;
  parse: SmsParseResult;
  /** Key for a row that doesn't keep the parse key (ignored, or a copy of another message). */
  ownKey: string;
  /** Other keys the same message may already be stored under. */
  nearKeys: string[];
}

/** Stores and parses inbox messages (oldest first), skipping ones already seen. */
export async function ingestMessages(db: SQLiteDatabase, messages: InboxSms[], options: IngestOptions): Promise<IngestResult> {
  const known = await knownSmsIds(db, messages.map((m) => m.id));
  const items = messages
    .filter((sms) => !known.has(sms.id))
    .map((sms): Incoming => ({
      source: 'sms',
      smsId: sms.id,
      sender: sms.address,
      senderCode: parseSender(sms.address)?.code ?? null,
      receivedAt: sms.date,
      body: sms.body,
      parse: parseSms({ sender: sms.address, body: sms.body, receivedAt: sms.date }),
      ownKey: `sms:${sms.id}`,
      nearKeys: [],
    }));
  return ingestItems(db, items, options);
}

/** Stores notifications kept by the native listener (oldest first) from the apps SpendTrak can read, skipping ones already stored. */
export async function ingestNotifications(db: SQLiteDatabase, notifications: KeptNotification[], options: IngestOptions): Promise<IngestResult> {
  const known = await knownNotifications(db, notifications);
  const items: Incoming[] = [];
  for (const n of notifications) {
    if (known.has(`${n.pkg}:${n.postedAt}`)) continue;
    const text = n.bigText.trim() || n.text.trim();
    const read = parseNotification({ pkg: n.pkg, title: n.title, text, postedAt: n.postedAt });
    if (!read) continue;
    items.push({
      source: 'notification',
      smsId: null,
      sender: n.pkg,
      senderCode: read.app.label,
      receivedAt: n.postedAt,
      body: storedNotification(n.title, text),
      parse: read.result,
      ownKey: `notification:${n.pkg}:${n.postedAt}`,
      nearKeys: read.nearKeys,
    });
  }
  return ingestItems(db, items, options);
}

async function ingestItems(db: SQLiteDatabase, items: Incoming[], options: IngestOptions): Promise<IngestResult> {
  const result: IngestResult = { pending: 0, autoAdded: 0, senders: {} };
  // Reloaded only after an automatic addition, which may have taught something.
  let ctx: SuggestContext | null = null;
  for (const item of items) {
    const id = await ingestOne(db, item, options, result.senders);
    if (!id) continue;
    const stored = await getSmsMessage(db, id);
    if (stored?.status !== 'pending') continue;
    ctx ??= await loadSuggestContext(db);
    if (await tryAutoAdd(db, stored, ctx, options.autoAdd)) {
      result.autoAdded += 1;
      ctx = null;
    } else result.pending += 1;
  }
  return result;
}

async function ingestOne(db: SQLiteDatabase, item: Incoming, options: IngestOptions, senders: IngestResult['senders']): Promise<string | null> {
  const { senderCode, parse } = item;
  const count = (kind: 'parsed' | 'unparsed') => {
    if (!senderCode) return;
    senders[senderCode] ??= { parsed: 0, unparsed: 0 };
    senders[senderCode][kind] += 1;
  };
  const base = {
    source: item.source,
    smsId: item.smsId,
    sender: item.sender,
    senderCode,
    receivedAt: item.receivedAt,
    parserVersion: SMS_PARSER_VERSION,
    dupScore: null,
    duplicateOf: null,
  };

  if (senderCode && options.ignoredSenders.includes(senderCode)) {
    return insertSmsMessage(db, { ...base, key: item.ownKey, body: null, result: 'ignored', reason: 'ignored-sender', parsed: null, confidence: null, status: 'ignored' });
  }
  if (parse.kind !== 'ignored') count(parse.kind);
  if (parse.kind === 'ignored') {
    return insertSmsMessage(db, { ...base, key: item.ownKey, body: null, result: 'ignored', reason: parse.reason, parsed: null, confidence: null, status: 'ignored' });
  }
  // The same alert again (another sender ID, the UPI app quoting the bank's reference, or the bank's app
  // pushing its SMS text): log it as a duplicate of the first, so it shows in the log and isn't read again.
  let existing = await findSmsIdByKey(db, parse.key);
  for (const key of item.nearKeys) existing ??= await findSmsIdByKey(db, key);
  if (existing) {
    return insertSmsMessage(db, {
      ...base,
      key: item.ownKey,
      body: null,
      result: parse.kind,
      reason: parse.kind === 'unparsed' ? parse.reason : null,
      parsed: parse.kind === 'parsed' ? parse.txn : null,
      confidence: parse.kind === 'parsed' ? parse.confidence : null,
      status: 'duplicate',
      duplicateOf: existing,
    });
  }
  if (parse.kind === 'unparsed') {
    return insertSmsMessage(db, { ...base, key: parse.key, body: item.body, result: 'unparsed', reason: parse.reason, parsed: null, confidence: null, status: 'pending' });
  }

  const dup = await findDuplicate(db, parse.txn, item.receivedAt, item.source);
  return insertSmsMessage(db, {
    ...base,
    key: parse.key,
    body: item.body,
    result: 'parsed',
    reason: null,
    parsed: parse.txn,
    confidence: parse.confidence,
    status: dup && dup.score >= MERGE_SCORE ? 'duplicate' : 'pending',
    duplicateOf: dup?.of ?? null,
    dupScore: dup?.score ?? null,
  });
}

async function findDuplicate(db: SQLiteDatabase, txn: ParsedSms, at: number, source: SmsSource): Promise<{ of: string; score: number } | null> {
  let best: { of: string; score: number } | null = null;
  for (const other of await listDedupCandidates(db, at, 72 * HOUR)) {
    if (!other.parsed) continue;
    const score = duplicateScore({ txn, receivedAt: at, source }, { txn: other.parsed, receivedAt: other.receivedAt, source: other.source });
    // A card's "payment received" never merges away silently: it carries the card side of the transfer.
    const capped = isCardPaymentPair(txn, other.parsed) ? Math.min(score, MERGE_SCORE - 0.01) : score;
    if (capped >= POSSIBLE_SCORE && (!best || capped > best.score)) best = { of: other.id, score: capped };
  }
  if (best) return best;
  if (txn.kind === 'expense' || txn.kind === 'income') {
    const accountId = txn.institution && txn.accountHint ? await getAccountHint(db, txn.institution, txn.accountHint) : null;
    const manual = await findManualMatch(db, txn.kind, txn.amountMinor / 100, txn.date, accountId);
    if (manual) return { of: `txn:${manual}`, score: POSSIBLE_SCORE };
  }
  return null;
}

/** Re-reads unparsed messages after a parser update, so fixes reach them without reading the inbox again. */
export async function reparseStored(db: SQLiteDatabase) {
  for (const m of await listReparseCandidates(db, SMS_PARSER_VERSION)) {
    if (!m.body) continue;
    const parse = m.source === 'notification' ? parseStoredNotification(m.sender, m.body, m.receivedAt)?.result : parseSms({ sender: m.sender, body: m.body, receivedAt: m.receivedAt });
    if (!parse) continue;
    await updateSmsParse(db, m.id, {
      result: parse.kind,
      reason: parse.kind === 'parsed' ? null : parse.reason,
      parsed: parse.kind === 'parsed' ? parse.txn : null,
      confidence: parse.kind === 'parsed' ? parse.confidence : null,
      parserVersion: SMS_PARSER_VERSION,
      status: parse.kind === 'ignored' ? 'ignored' : 'pending',
    });
  }
}

export interface SmsSuggestion {
  /** Expense/income account, the card for a card payment, or the bank account for an ATM withdrawal. */
  accountId: string | null;
  /** Card payments: the bank account it was paid from. ATM: the cash account. */
  otherAccountId: string | null;
  categoryId: string | null;
  subcategoryId: string | null;
  /** Everything needed is known and the parse is confident: one tap adds it. */
  ready: boolean;
}

/** How categories are suggested, from Settings. */
export async function categorizeOptions(db: SQLiteDatabase): Promise<SuggestOptions> {
  const s = await getSettings(db);
  return { enabled: s.smsAutoCategorize, fallback: s.smsUncategorizedFallback, rules: s.smsCategoryRules, overrides: s.smsRuleOverrides };
}

/** `fallback`: use "Uncategorized" when nothing else gives a category. */
type SuggestOptions = CategorizeOptions & { enabled: boolean; fallback?: boolean };

/** Everything suggestions read, loaded once so a long review list doesn't query per message. */
export interface SuggestContext {
  accounts: Account[];
  categorize: SuggestOptions;
  categories: Record<CategoryKind, Category[]>;
  hints: HintRow[];
  merchants: Map<string, CategoryGuess>;
}

export async function loadSuggestContext(db: SQLiteDatabase, accounts?: Account[], categorize?: SuggestOptions): Promise<SuggestContext> {
  const [list, options, expense, income, hints, merchants] = await Promise.all([
    accounts ?? listAccounts(db),
    categorize ?? categorizeOptions(db),
    listCategories(db, 'expense'),
    listCategories(db, 'income'),
    listHintRows(db),
    listMerchantCategories(db),
  ]);
  return { accounts: list, categorize: options, categories: { expense, income }, hints, merchants };
}

export async function suggestFor(db: SQLiteDatabase, m: SmsMessage, accounts?: Account[], categorize?: SuggestOptions): Promise<SmsSuggestion> {
  return suggestWith(m, await loadSuggestContext(db, accounts, categorize));
}

/**
 * Fills in account and category: what the user picked on this message, then what they taught before,
 * then account names and keywords.
 */
export function suggestWith(m: SmsMessage, ctx: SuggestContext): SmsSuggestion {
  const txn = m.parsed;
  if (!txn) return { accountId: null, otherAccountId: null, categoryId: null, subcategoryId: null, ready: false };
  const list = ctx.accounts;
  const exists = (id: string | null) => (id && list.some((a) => a.id === id) ? id : null);

  let accountId = exists(m.picks.accountId);
  const institution = txn.institution ?? m.senderCode ?? '';
  if (!accountId && institution) accountId = exists(matchHint(ctx.hints, institution, txn.accountHint ?? ''));
  if (!accountId && txn.accountHint) {
    // An account named "Axis 4821" or "HDFC card ••1234" is clearly the one.
    accountId = list.find((a) => a.name.replace(/\D/g, '').endsWith(txn.accountHint!.slice(-4)))?.id ?? null;
  }

  let otherAccountId = exists(m.picks.otherAccountId);
  if (!otherAccountId && txn.kind === 'atm') otherAccountId = list.find((a) => a.type === 'cash')?.id ?? null;

  let categoryId: string | null = null;
  let subcategoryId: string | null = null;
  const options = ctx.categorize;
  if (txn.kind === 'expense' || txn.kind === 'income') {
    const categories = ctx.categories[txn.kind];
    let guess: CategoryGuess | null = m.picks.categoryId ? { categoryId: m.picks.categoryId, subcategoryId: m.picks.subcategoryId } : null;
    if (!guess && options.enabled) {
      // The user's rules win, then what they picked before for this merchant, then the built-in groups.
      const own = txn.merchant && txn.kind === 'expense' ? userRuleFor(txn.merchant, options.rules) : null;
      const learned = !own && txn.merchant ? (ctx.merchants.get(merchantKey(txn.merchant)) ?? null) : null;
      guess = own ?? learned ?? guessCategory(txn, m.body, options);
    }
    const fallbackId = UNCATEGORIZED_IDS[txn.kind];
    const category = categories.find((c) => c.id === guess?.categoryId) ?? (options.fallback ? categories.find((c) => c.id === fallbackId) : undefined);
    if (category) {
      categoryId = category.id;
      subcategoryId = guess && category.subcategories.some((s) => s.id === guess.subcategoryId) ? guess.subcategoryId : null;
    }
  }

  const confident = (m.confidence ?? 0) >= READY_CONFIDENCE && !m.duplicateOf;
  const ready =
    confident &&
    accountId !== null &&
    (txn.kind === 'card-payment' || txn.kind === 'atm' ? otherAccountId !== null : categoryId !== null);
  return { accountId, otherAccountId, categoryId, subcategoryId, ready };
}

export interface SmsDraft {
  accountId: string | null;
  otherAccountId: string | null;
  categoryId: string | null;
  subcategoryId: string | null;
}

/** The transaction an SMS becomes with the chosen accounts and category, plus what to remember. */
export function buildChoice(m: SmsMessage, draft: SmsDraft): SmsChoice | null {
  const txn = m.parsed;
  if (!txn || !draft.accountId) return null;
  const amount = txn.amountMinor / 100;
  const common = {
    amount,
    date: txn.date,
    time: txn.time,
    isSplit: false,
    splitAmount: null,
    deductMyShare: false,
    source: 'sms' as const,
    sourceRef: m.key,
    paymentApp: null,
    subcategoryId: null,
    categoryId: null,
  };
  let transaction: NewTransaction;
  if (txn.kind === 'card-payment' || txn.kind === 'atm') {
    if (!draft.otherAccountId || draft.otherAccountId === draft.accountId) return null;
    const [from, to] = txn.kind === 'card-payment' ? [draft.otherAccountId, draft.accountId] : [draft.accountId, draft.otherAccountId];
    transaction = {
      ...common,
      type: 'transfer',
      accountId: null,
      fromAccountId: from,
      toAccountId: to,
      note: txn.kind === 'atm' ? 'ATM withdrawal' : 'Card bill payment',
    };
  } else {
    if (!draft.categoryId) return null;
    transaction = {
      ...common,
      type: txn.kind,
      accountId: draft.accountId,
      fromAccountId: null,
      toAccountId: null,
      categoryId: draft.categoryId,
      subcategoryId: txn.kind === 'expense' ? draft.subcategoryId : null,
      note: txn.merchant,
    };
  }
  const institution = txn.institution ?? m.senderCode;
  return {
    transaction,
    // No digits in the message: remember the account for that bank's digit-less messages.
    hint: institution ? { institution, digits: txn.accountHint ?? '', accountId: draft.accountId } : null,
    merchant: txn.merchant && draft.categoryId && !isUncategorized(draft.categoryId) ? { key: merchantKey(txn.merchant), categoryId: draft.categoryId, subcategoryId: draft.subcategoryId } : null,
  };
}

let autoAddQueue: Promise<unknown> = Promise.resolve();

/**
 * With automatic adding on, adds every waiting item that has become ready: for example other messages
 * about the same payee or account, right after the user confirmed one. Returns how many were added.
 */
export function autoAddReady(db: SQLiteDatabase): Promise<number> {
  // One pass at a time: two at once (an Add tap and a background scan) would both pick the same messages.
  const run = autoAddQueue.then(() => autoAddPass(db));
  autoAddQueue = run.catch(() => undefined);
  return run;
}

async function autoAddPass(db: SQLiteDatabase): Promise<number> {
  const settings = await getSettings(db);
  if (!settings.smsAutoAdd && !settings.smsUncategorizedFallback) return 0;
  let added = 0;
  // Each addition can teach an account or merchant that makes others ready, so go round until nothing changes.
  for (let changed = true; changed; ) {
    changed = false;
    const ctx = await loadSuggestContext(db);
    for (const m of await listSmsReview(db)) {
      if (m.status === 'pending' && (await tryAutoAdd(db, m, ctx, settings.smsAutoAdd))) {
        added += 1;
        changed = true;
      }
    }
  }
  return added;
}

/**
 * Adds `m` if it's ready. Without automatic adding (`all` false), only items going to "Uncategorized":
 * with that fallback on, the user sorts them out in History instead of reviewing each one here.
 */
async function tryAutoAdd(db: SQLiteDatabase, m: SmsMessage, ctx: SuggestContext, all: boolean): Promise<boolean> {
  if (m.noAutoAdd) return false;
  const suggestion = suggestWith(m, ctx);
  if (!suggestion.ready || (!all && !isUncategorized(suggestion.categoryId))) return false;
  const choice = buildChoice(m, suggestion);
  if (!choice) return false;
  await addSmsTransaction(db, m.id, choice, true);
  return true;
}
