/**
 * Finding and restoring a previous backup during onboarding, WhatsApp style: a backup still on this
 * phone is offered straight away; one in the Downloads backup folder or a single file can be picked.
 */
import { Directory, File } from 'expo-file-system';
import type { SQLiteDatabase } from 'expo-sqlite';

import { importBackup } from '@/db/backup';
import { updateSettings } from '@/db/settings';
import { t } from '@/i18n';
import { track } from '@/lib/analytics';
import { BACKUP_FOLDER } from '@/lib/backup-actions';
import { listDailyBackups } from '@/lib/daily-backup';
import { newestBackupsFirst } from '@/lib/daily-backup-files';
import { withLockSuppressed } from '@/lib/lock';

/** Opens the folder picker at Downloads/spendtrak-backup (or Downloads, if that folder isn't there). */
const BACKUP_FOLDER_URI = `content://com.android.externalstorage.documents/document/primary%3ADownload%2F${BACKUP_FOLDER}`;

export interface FoundBackup {
  data: Record<string, unknown>;
  /** When the backup was made (ISO), if the file says. */
  madeAt: string | null;
  accounts: number;
  transactions: number;
  /** The folder it came from, remembered for daily backups once restored. */
  folderUri: string | null;
}

export class NotABackupError extends Error {}

async function read(file: File, folderUri: string | null): Promise<FoundBackup> {
  let data: unknown;
  try {
    data = JSON.parse(await file.text());
  } catch {
    throw new NotABackupError(t('Choose a SpendTrak data backup file (.json).'));
  }
  if (typeof data !== 'object' || data === null || (!Array.isArray((data as Record<string, unknown>).accounts) && !(data as Record<string, unknown>)._app)) {
    throw new NotABackupError(t('Choose a SpendTrak data backup file (.json).'));
  }
  const record = data as Record<string, unknown>;
  const madeAt = typeof record._exportedAt === 'string' && !Number.isNaN(Date.parse(record._exportedAt)) ? record._exportedAt : null;
  const count = (key: string) => (Array.isArray(record[key]) ? (record[key] as unknown[]).length : 0);
  return { data: record, madeAt, accounts: count('accounts'), transactions: count('transactions'), folderUri };
}

/** The newest daily backup still in the app's storage (left by a reset, or restored with the app's files). */
export async function findBackupOnPhone(db: SQLiteDatabase): Promise<FoundBackup | null> {
  try {
    const [newest] = await listDailyBackups(db);
    return newest ? await read(newest.file, null) : null;
  } catch {
    return null;
  }
}

/**
 * Lets the user pick their backup folder and returns the newest backup in it. Returns `null` if they
 * cancel, and throws `NotABackupError` if the folder has none.
 */
export async function findBackupInFolder(): Promise<FoundBackup | null> {
  let picked: Directory;
  try {
    picked = await withLockSuppressed(() => Directory.pickDirectoryAsync(BACKUP_FOLDER_URI));
  } catch {
    return null;
  }
  // Picking Downloads itself is common; look inside its spendtrak-backup folder too.
  const inner = picked.list().find((item): item is Directory => item instanceof Directory && item.name === BACKUP_FOLDER);
  const folder = picked.name === BACKUP_FOLDER || !inner ? picked : inner;
  const files = folder.list().filter((item): item is File => item instanceof File);
  const [newest] = newestBackupsFirst(files.map((f) => f.name));
  if (!newest) throw new NotABackupError(t('There’s no SpendTrak backup in that folder.'));
  return read(files.find((f) => f.name === newest)!, folder.uri);
}

/** Lets the user pick one backup file. Returns `null` if they cancel. */
export async function pickBackupFile(): Promise<FoundBackup | null> {
  const picked = await withLockSuppressed(() => File.pickFileAsync({ mimeTypes: '*/*' }));
  if (picked.canceled) return null;
  return read(picked.result, null);
}

/** Replaces this phone's (empty) data with the backup and finishes onboarding. */
export async function restoreAndFinish(db: SQLiteDatabase, backup: FoundBackup, source: 'phone' | 'folder' | 'file') {
  await importBackup(db, backup.data, 'replace');
  track('onboarding_restored', { source });
  await finishRestored(db, backup.folderUri ? { backupFolderUri: backup.folderUri } : {});
}

/**
 * Ends onboarding for someone whose data came back from a backup or Google Drive. `onboardedAt` stays
 * unset: it's what shows new users the getting-started checklist and the quick currency button.
 */
export async function finishRestored(db: SQLiteDatabase, extra: { backupFolderUri?: string } = {}) {
  await updateSettings(db, { ...extra, onboarded: true, guideDismissed: true });
}

/** Accounts and transactions of the user's own (not sample data), to tell whether a Drive sync brought anything. */
export async function countOwnData(db: SQLiteDatabase): Promise<number> {
  const row = await db.getFirstAsync<{ n: number }>(
    "SELECT (SELECT COUNT(*) FROM accounts WHERE id NOT LIKE 'sample_%') + (SELECT COUNT(*) FROM transactions WHERE id NOT LIKE 'sample_%') AS n"
  );
  return row?.n ?? 0;
}
