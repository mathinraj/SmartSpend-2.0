import * as Crypto from 'expo-crypto';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import type { SQLiteDatabase } from 'expo-sqlite';

import { listAccounts } from '@/db/accounts';
import { listCategories } from '@/db/categories';
import { getSettings } from '@/db/settings';
import { listAccountHints, listMerchantMemory, listSmsLog } from '@/db/sms';
import { toDateKey, toTimeKey } from '@/lib/format';
import { withLockSuppressed } from '@/lib/lock';
import { SmsReader } from '@/lib/sms/native';
import { CAPTURE_APPS, parseStoredNotification } from '@/lib/sms/notification-parser';
import { NotificationReader } from '@/lib/sms/notification-reader';
import { parseSms, SMS_PARSER_VERSION } from '@/lib/sms/parser';
import { redactNotification } from '@/lib/sms/redact';
import { APP_VERSION } from '@/lib/updates';

// shortcut: a 4-digit PIN behind a hash in a public repo only hides the tools (10,000 guesses); they read nothing beyond this phone's own data.
const PIN_HASH = '60cb8b358ae2cd00f213e8bb20ee214c23823da6e45793f33f41480db6e135ed';

/** Whether `pin` unlocks the hidden developer options (Settings → tap the version 7 times). */
export async function checkDeveloperPin(pin: string): Promise<boolean> {
  return (await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, `spendtrak-dev:${pin}`)) === PIN_HASH;
}

/**
 * Shares the messages SMS import looked at as JSON, with the full unmasked text (read from the inbox again
 * when it's no longer stored) and how the current parser reads it, for fixing the parser. OTP text is left out.
 * Returns how many messages were exported.
 */
export async function exportSmsForDeveloper(db: SQLiteDatabase, which: 'unparsed' | 'all'): Promise<number> {
  const log = await listSmsLog(db, 5000);
  const chosen = which === 'unparsed' ? log.filter((m) => m.result === 'unparsed') : log;
  if (chosen.length === 0) return 0;
  const messages = [];
  for (const m of chosen) {
    const body = m.reason === 'otp' ? null : (m.body ?? (m.smsId !== null && SmsReader ? await SmsReader.readMessage(m.smsId).catch(() => null) : null));
    const now = !body ? null : m.source === 'notification' ? (parseStoredNotification(m.sender, body, m.receivedAt)?.result ?? null) : parseSms({ sender: m.sender, body, receivedAt: m.receivedAt });
    messages.push({
      source: m.source,
      sender: m.sender,
      senderCode: m.senderCode,
      receivedAt: new Date(m.receivedAt).toISOString(),
      status: m.status,
      result: m.result,
      reason: m.reason,
      confidence: m.confidence,
      parserVersion: m.parserVersion,
      parsed: m.parsed,
      picks: m.picks,
      body,
      currentParse: now ? { kind: now.kind, reason: now.kind === 'parsed' ? null : now.reason, txn: now.kind === 'parsed' ? now.txn : null } : null,
    });
  }
  // Device file locations mean nothing off the phone; everything else helps reproduce what this phone does.
  const { profilePhotoUri: _photo, backupFolderUri: _folder, ...settings } = await getSettings(db);
  const [accounts, expense, income, hints, merchants] = await Promise.all([
    listAccounts(db),
    listCategories(db, 'expense'),
    listCategories(db, 'income'),
    listAccountHints(db),
    listMerchantMemory(db),
  ]);
  const data = {
    app: APP_VERSION,
    parserVersion: SMS_PARSER_VERSION,
    exportedAt: new Date().toISOString(),
    settings,
    accounts: accounts.map((a) => ({ id: a.id, name: a.name, type: a.type, customTypeId: a.customTypeId })),
    categories: [...expense, ...income].map((c) => ({
      id: c.id,
      kind: c.kind,
      name: c.name,
      icon: c.icon,
      subcategories: c.subcategories.map((s) => ({ id: s.id, name: s.name })),
    })),
    learnedAccounts: hints,
    learnedMerchants: merchants.map((m) => ({ merchant: m.key, categoryId: m.categoryId, categoryName: m.categoryName })),
    messages,
  };
  await shareJson(`spendtrak-sms-${which}`, data);
  return messages.length;
}

/** Shares the notifications recorded from the chosen apps as JSON, masked, as samples for the notification parser. */
export async function exportNotificationsForDeveloper(): Promise<number> {
  const kept = NotificationReader?.readQueue() ?? [];
  if (kept.length === 0) return 0;
  const labels = new Map(CAPTURE_APPS.map((a) => [a.pkg, a.label]));
  await shareJson('spendtrak-notifications', {
    app: APP_VERSION,
    exportedAt: new Date().toISOString(),
    notifications: kept.map((n) => ({
      pkg: n.pkg,
      app: labels.get(n.pkg) ?? n.pkg,
      postedAt: new Date(n.postedAt).toISOString(),
      title: redactNotification(n.title),
      text: redactNotification(n.text),
      bigText: redactNotification(n.bigText),
    })),
  });
  return kept.length;
}

async function shareJson(name: string, data: unknown) {
  const now = new Date();
  const file = new File(Paths.cache, `${name}-${toDateKey(now)}-${toTimeKey(now).replace(':', '')}.json`);
  file.create({ overwrite: true });
  await file.write(JSON.stringify(data, null, 2));
  await withLockSuppressed(() => Sharing.shareAsync(file.uri, { mimeType: 'application/json' }));
}
