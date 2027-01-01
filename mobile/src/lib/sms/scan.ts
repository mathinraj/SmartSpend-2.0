import * as Linking from 'expo-linking';
import type { SQLiteDatabase } from 'expo-sqlite';
import { PermissionsAndroid, Platform } from 'react-native';

import { getSettings, updateSettings } from '@/db/settings';
import { getSmsState, pruneSms, setSmsState } from '@/db/sms';
import { track } from '@/lib/analytics';
import { bucket } from '@/lib/analytics-core';
import { withLockSuppressed } from '@/lib/lock';
import { autoAddReady, ingestMessages, ingestNotifications, reparseStored, type IngestResult } from '@/lib/sms/ingest';
import { SmsReader } from '@/lib/sms/native';
import { CAPTURE_APPS } from '@/lib/sms/notification-parser';
import { ADB_TEST_PACKAGE, NotificationReader } from '@/lib/sms/notification-reader';
import type { Settings } from '@/types/models';
import { SMS_PARSER_VERSION } from '@/lib/sms/parser';

const DAY = 86_400_000;
const PAGE = 500;
const MAX_PAGES = 10;

/** SMS import works on this build and phone (Android with the native module). */
export const smsImportAvailable = Platform.OS === 'android' && SmsReader !== null;

export function hasSmsPermission(): boolean {
  return SmsReader?.hasPermission() ?? false;
}

export type PermissionOutcome = 'granted' | 'denied' | 'blocked';

/**
 * Asks for READ_SMS and RECEIVE_SMS (one dialog). `blocked` means Android didn't show a dialog: the user
 * refused before with "Don't ask again", or (Android 15+, apps not installed from a store) SMS access is a
 * restricted setting that must be allowed from App info first.
 */
export async function requestSmsPermission(): Promise<PermissionOutcome> {
  const { READ_SMS, RECEIVE_SMS } = PermissionsAndroid.PERMISSIONS;
  const result = await withLockSuppressed(() => PermissionsAndroid.requestMultiple([READ_SMS, RECEIVE_SMS]));
  if (result[READ_SMS] === PermissionsAndroid.RESULTS.GRANTED) return 'granted';
  return result[READ_SMS] === PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN ? 'blocked' : 'denied';
}

/** Tells the native receiver whether to post "new bank transaction" notifications. */
export function configureSmsAlerts(enabled: boolean, notify: boolean) {
  SmsReader?.configureAlerts(enabled, notify, Linking.createURL('sms'));
}

/** Turns SMS import on, importing the last `days` of messages on the first scan. */
export async function enableSmsImport(db: SQLiteDatabase, days: number) {
  await setSmsState(db, 'importFrom', String(Date.now() - days * DAY));
  await updateSettings(db, { smsImportEnabled: true });
  const settings = await getSettings(db);
  configureSmsAlerts(true, settings.smsNotify);
  track('sms_import_enabled', { days });
}

export async function disableSmsImport(db: SQLiteDatabase) {
  await updateSettings(db, { smsImportEnabled: false });
  configureSmsAlerts(false, false);
  track('sms_import_disabled');
}

let running: { db: SQLiteDatabase; scan: Promise<IngestResult | null> } | null = null;

/**
 * Reads new bank messages into the review list. Safe to call often; concurrent calls share one scan.
 * A scan on another connection isn't shared: when Android recreates the app, the old one gets closed.
 */
export function scanSmsInbox(db: SQLiteDatabase): Promise<IngestResult | null> {
  if (running?.db === db) return running.scan;
  const current = {
    db,
    scan: runScan(db).finally(() => {
      if (running === current) running = null;
    }),
  };
  running = current;
  return current.scan;
}

async function runScan(db: SQLiteDatabase): Promise<IngestResult | null> {
  const settings = await getSettings(db);
  const readSms = settings.smsImportEnabled && (SmsReader?.hasPermission() ?? false);
  const readNotifications = settings.notifyCaptureEnabled && NotificationReader !== null;
  if (!readSms && !readNotifications) return null;

  if (Number((await getSmsState(db, 'parserVersion')) ?? 0) < SMS_PARSER_VERSION) {
    await reparseStored(db);
    await setSmsState(db, 'parserVersion', String(SMS_PARSER_VERSION));
  }

  const options = { ignoredSenders: settings.smsIgnoredSenders, autoAdd: settings.smsAutoAdd };
  const total: IngestResult = { pending: 0, autoAdded: 0, senders: {} };
  if (readSms) {
    const lastScan = Number((await getSmsState(db, 'lastScanAt')) ?? 0);
    const importFrom = Number((await getSmsState(db, 'importFrom')) ?? 0);
    // Re-read the last day each time: messages can land in the inbox a little out of order.
    let since = lastScan > 0 ? lastScan - DAY : importFrom || Date.now() - 7 * DAY;
    let newest = lastScan;
    for (let page = 0; page < MAX_PAGES; page++) {
      const messages = await SmsReader!.readInbox(since, PAGE);
      if (messages.length === 0) break;
      addResult(total, await ingestMessages(db, messages, options));
      newest = Math.max(newest, messages[messages.length - 1].date);
      if (messages.length < PAGE) break;
      since = messages[messages.length - 1].date;
    }
    await setSmsState(db, 'lastScanAt', String(Math.max(newest, Date.now() - DAY)));
  }
  if (readNotifications) {
    // The native queue keeps notifications for 7 days (for the developer export too); read each once.
    const readUntil = Number((await getSmsState(db, 'notificationsReadUntil')) ?? 0);
    const fresh = NotificationReader!.readQueue()
      .filter((n) => n.postedAt > readUntil)
      .sort((a, b) => a.postedAt - b.postedAt);
    if (fresh.length > 0) {
      addResult(total, await ingestNotifications(db, fresh, options));
      await setSmsState(db, 'notificationsReadUntil', String(fresh[fresh.length - 1].postedAt));
    }
  }
  // Items read earlier may be ready now that more has been learned.
  total.autoAdded += await autoAddReady(db);
  await pruneSms(db);
  trackScan(total);
  return total;
}

function addResult(total: IngestResult, result: IngestResult) {
  total.pending += result.pending;
  total.autoAdded += result.autoAdded;
  for (const [code, c] of Object.entries(result.senders)) {
    total.senders[code] ??= { parsed: 0, unparsed: 0 };
    total.senders[code].parsed += c.parsed;
    total.senders[code].unparsed += c.unparsed;
  }
}

/** Tells the native listener whether to keep notifications, and from which apps. */
export function configureNotificationCapture(enabled: boolean, apps: string[]) {
  NotificationReader?.configure(enabled, apps);
}

/** Auto-capture is on: bank SMS, app notifications, or both. */
export function autoCaptureOn(settings: Pick<Settings, 'smsImportEnabled' | 'notifyCaptureEnabled'>): boolean {
  return settings.smsImportEnabled || settings.notifyCaptureEnabled;
}

/**
 * Reads the notifications on screen now from the supported apps (and adb test ones, when allowed) into the
 * review list, including ones posted before capture was on. Null without notification access.
 */
export async function fetchOnScreenNotifications(db: SQLiteDatabase): Promise<{ found: number; result: IngestResult } | null> {
  const settings = await getSettings(db);
  const packages = [...CAPTURE_APPS.map((a) => a.pkg), ...settings.notifyApps.filter((p) => p === ADB_TEST_PACKAGE)];
  const found = NotificationReader?.fetchActive(packages) ?? null;
  if (!found) return null;
  found.sort((a, b) => a.postedAt - b.postedAt);
  const result = await ingestNotifications(db, found, { ignoredSenders: settings.smsIgnoredSenders, autoAdd: settings.smsAutoAdd });
  return { found: found.length, result };
}

/** One summary per scan, plus parse counts per bank (sender codes aren't personal; message counts only). */
function trackScan(total: IngestResult) {
  const senders = Object.entries(total.senders);
  if (senders.length === 0 && total.autoAdded === 0) return;
  track('sms_scanned', { new_pending: bucket(total.pending), auto_added: bucket(total.autoAdded), senders: bucket(senders.length) });
  for (const [code, c] of senders) track('sms_sender_stats', { sender_code: code, parsed: c.parsed, unparsed: c.unparsed });
}
