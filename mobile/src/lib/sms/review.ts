import type { SQLiteDatabase } from 'expo-sqlite';

import { isUncategorized } from '@/db/categories';
import { addSmsTransaction, findSmsIdByKey, getSmsMessage, listSmsReview, markSmsAdded, rememberChoice, type SmsMessage } from '@/db/sms';
import { getTransaction, type NewTransaction } from '@/db/transactions';
import { tKey } from '@/i18n';
import { merchantKey } from '@/lib/sms/categorize';
import { autoAddReady, buildChoice, loadSuggestContext, suggestFor, suggestWith, type SmsSuggestion } from '@/lib/sms/ingest';
import { parseSms } from '@/lib/sms/parser';

export interface SmsDuplicateInfo {
  kind: 'sms' | 'txn';
  id: string;
  amount: number;
  /** Shown with `translateBuiltIn`, so the fallback names appear in the app's language. */
  label: string;
  date: string;
}

export interface SmsReviewItem {
  message: SmsMessage;
  suggestion: SmsSuggestion;
  duplicate: SmsDuplicateInfo | null;
}

/** Where an item came from, for display: the SMS sender code, or "Google Pay notification". */
export function smsSourceLabel(m: Pick<SmsMessage, 'source' | 'sender' | 'senderCode'>, t: (text: string, vars?: Record<string, string>) => string): string {
  const name = m.senderCode ?? m.sender;
  return m.source === 'notification' ? t('{app} notification', { app: name }) : name;
}

/** The waiting item for one SMS (from its notification's link), or null once it's added, ignored or not found. */
export async function loadQuickItem(db: SQLiteDatabase, sender: string, body: string): Promise<SmsReviewItem | null> {
  const parse = parseSms({ sender, body, receivedAt: Date.now() });
  if (parse.kind === 'ignored') return null;
  const id = await findSmsIdByKey(db, parse.key);
  if (!id) return null;
  return (await loadSmsReview(db)).find((i) => i.message.id === id && i.message.status === 'pending') ?? null;
}

/** The review list with account/category suggestions and what each possible duplicate matches. */
export async function loadSmsReview(db: SQLiteDatabase): Promise<SmsReviewItem[]> {
  const [messages, ctx] = await Promise.all([listSmsReview(db), loadSuggestContext(db)]);
  const items: SmsReviewItem[] = [];
  for (const message of messages) {
    const suggestion = suggestWith(message, ctx);
    let duplicate: SmsDuplicateInfo | null = null;
    if (message.duplicateOf?.startsWith('txn:')) {
      const txn = await getTransaction(db, message.duplicateOf.slice(4));
      if (txn) duplicate = { kind: 'txn', id: txn.id, amount: txn.amount, label: txn.note ?? txn.categoryName ?? tKey('Transaction'), date: txn.date };
    } else if (message.duplicateOf) {
      const other = await getSmsMessage(db, message.duplicateOf);
      if (other?.parsed) {
        duplicate = {
          kind: 'sms',
          id: other.id,
          amount: other.parsed.amountMinor / 100,
          label: other.parsed.merchant ?? other.parsed.institution ?? tKey('Bank SMS'),
          date: other.parsed.date,
        };
      }
    }
    items.push({ message, suggestion, duplicate });
  }
  return items;
}

/**
 * The kind of category one pick can set for all of `items`: `expense` or `income` when they're all that
 * kind, otherwise null (a mix, or transfers and unread messages, which take no category).
 */
export function bulkCategoryKind(items: SmsReviewItem[]): 'expense' | 'income' | null {
  const kinds = new Set(items.map((i) => i.message.parsed?.kind ?? 'none'));
  if (kinds.size !== 1) return null;
  const [kind] = kinds;
  return kind === 'expense' || kind === 'income' ? kind : null;
}

/** Adding one message failed; carries which one, so the error can be reported with it. */
export class SmsAddError extends Error {
  readonly messageId: string;

  constructor(messageId: string, error: unknown) {
    super(error instanceof Error ? error.message : String(error));
    this.messageId = messageId;
  }
}

async function addOne(db: SQLiteDatabase, item: SmsReviewItem) {
  const choice = buildChoice(item.message, item.suggestion);
  if (!choice) return false;
  try {
    await addSmsTransaction(db, item.message.id, choice);
  } catch (error) {
    throw new SmsAddError(item.message.id, error);
  }
  return true;
}

/** Adds each item that's complete with what was picked or suggested. Returns how many were added and how many still need something. */
export async function addSelected(db: SQLiteDatabase, items: SmsReviewItem[]) {
  let added = 0;
  for (const item of items) if (await addOne(db, item)) added += 1;
  if (added > 0) await autoAddReady(db);
  return { added, incomplete: items.length - added };
}

/** Adds every item that needs nothing more from the user. Returns how many were added. */
export async function addAllReady(db: SQLiteDatabase, items: SmsReviewItem[]): Promise<number> {
  let added = 0;
  for (const item of items) {
    if (item.message.status !== 'pending' || !item.suggestion.ready) continue;
    if (await addOne(db, item)) added += 1;
  }
  return added;
}

/** A prefilled transaction for the full form ("Edit"), from the SMS and its suggestion. */
export async function smsDraft(db: SQLiteDatabase, id: string): Promise<{ message: SmsMessage; draft: Partial<NewTransaction> } | null> {
  const message = await getSmsMessage(db, id);
  const t = message?.parsed;
  if (!message || !t || message.status !== 'pending') return null;
  const existing = await db.getFirstAsync<{ id: string }>("SELECT id FROM transactions WHERE source = 'sms' AND source_ref = ?", message.key);
  if (existing) {
    await markSmsAdded(db, message.id, existing.id);
    return null;
  }
  const s = await suggestFor(db, message);
  const base: Partial<NewTransaction> = { amount: t.amountMinor / 100, date: t.date, time: t.time, source: 'sms', sourceRef: message.key };
  let draft: Partial<NewTransaction>;
  if (t.kind === 'card-payment') {
    draft = { ...base, type: 'transfer', fromAccountId: s.otherAccountId, toAccountId: s.accountId, note: 'Card bill payment' };
  } else if (t.kind === 'atm') {
    draft = { ...base, type: 'transfer', fromAccountId: s.accountId, toAccountId: s.otherAccountId, note: 'ATM withdrawal' };
  } else {
    draft = { ...base, type: t.kind, accountId: s.accountId, categoryId: s.categoryId, subcategoryId: s.subcategoryId, note: t.merchant };
  }
  return { message, draft };
}

/** After the full form saved an SMS-based transaction: mark the message added and learn from what was picked. */
export async function finishSmsDraft(db: SQLiteDatabase, message: SmsMessage, transactionId: string) {
  const [txn, t] = [await getTransaction(db, transactionId), message.parsed];
  if (!txn || !t) return;
  const accountId = txn.type === 'transfer' ? (t.kind === 'card-payment' ? txn.toAccountId : txn.fromAccountId) : txn.accountId;
  const institution = t.institution ?? message.senderCode;
  await db.withTransactionAsync(async () => {
    await markSmsAdded(db, message.id, transactionId);
    await rememberChoice(db, {
      hint: institution && accountId ? { institution, digits: t.accountHint ?? '', accountId } : null,
      merchant: t.merchant && txn.categoryId && !isUncategorized(txn.categoryId) ? { key: merchantKey(t.merchant), categoryId: txn.categoryId, subcategoryId: txn.subcategoryId } : null,
    });
  });
  await autoAddReady(db);
}
