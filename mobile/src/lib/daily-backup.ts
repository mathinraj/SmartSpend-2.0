/**
 * Automatic daily backups: a data backup (.json, the same as Export → Data backup) written once a day
 * while the app is used, and rewritten when the app is left if the data changed since. The last 7 are kept.
 * They go to the chosen backup folder (Downloads/spendtrak-backup), which survives uninstalling the app,
 * or else to the app's own storage.
 */
import Constants from 'expo-constants';
import { Directory, File, Paths } from 'expo-file-system';
import type { SQLiteDatabase } from 'expo-sqlite';
import { useSyncExternalStore } from 'react';

import { buildBackup } from '@/db/backup';
import { getSettings, updateSettings } from '@/db/settings';
import { existingFolder } from '@/lib/backup-actions';
import { dailyBackupDate, dailyBackupName, staleDailyBackups } from '@/lib/daily-backup-files';
import { toDateKey } from '@/lib/format';

const APP_VERSION = Constants.expoConfig?.version ?? 'unknown';

export interface DailyBackup {
  date: string;
  file: File;
  /** `folder`: the chosen backup folder. `app`: the app's own storage, removed with the app. */
  where: 'folder' | 'app';
}

function appFolder(): Directory {
  const folder = new Directory(Paths.document, 'daily-backups');
  if (!folder.exists) folder.create();
  return folder;
}

function filesIn(folder: Directory): File[] {
  return folder.list().filter((item): item is File => item instanceof File);
}

/** What was last written this session, so leaving the app without changes doesn't rewrite the file. */
let written: { date: string; content: string } | null = null;
let running: Promise<DailyBackup['where'] | null> | null = null;

// The last failure, shown on the Backup & restore page.
let lastError: string | null = null;
const listeners = new Set<() => void>();
function setLastError(message: string | null) {
  lastError = message;
  listeners.forEach((listener) => listener());
}
export function useDailyBackupError(): string | null {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => lastError
  );
}

async function hasOwnData(db: SQLiteDatabase): Promise<boolean> {
  const row = await db.getFirstAsync<{ n: number }>(
    "SELECT (SELECT COUNT(*) FROM accounts WHERE id NOT LIKE 'sample_%') + (SELECT COUNT(*) FROM transactions WHERE id NOT LIKE 'sample_%') AS n"
  );
  return (row?.n ?? 0) > 0;
}

/**
 * Writes today's backup if daily backups are on, there's data of the user's own (not just sample data),
 * and it changed since the last write. `force` (Back up now) writes it regardless.
 * Returns where the file was written, or null if it wasn't.
 */
export function runDailyBackup(db: SQLiteDatabase, { force = false } = {}): Promise<DailyBackup['where'] | null> {
  running ??= write(db, force).finally(() => {
    running = null;
  });
  return running;
}

async function write(db: SQLiteDatabase, force: boolean): Promise<DailyBackup['where'] | null> {
  try {
    const settings = await getSettings(db);
    if (!force && (!settings.autoBackup || !(await hasOwnData(db)))) return null;

    const today = toDateKey(new Date());
    const { _exportedAt, ...data } = (await buildBackup(db, APP_VERSION)) as Record<string, unknown>;
    const content = JSON.stringify(data);
    if (!force && written?.date === today && written.content === content) return null;

    const folder = existingFolder(settings.backupFolderUri);
    const target = folder ?? appFolder();
    const name = dailyBackupName(today);
    // Delete and recreate: rewriting a file in a shared folder in place can leave old bytes at the end.
    filesIn(target)
      .find((f) => f.name === name)
      ?.delete();
    const file = folder ? folder.createFile(name, 'application/json') : new File(target, name);
    if (!folder) file.create();
    await file.write(JSON.stringify({ ...data, _exportedAt }));
    const stale = new Set(staleDailyBackups(filesIn(target).map((f) => f.name)));
    for (const old of filesIn(target)) if (stale.has(old.name)) old.delete();

    written = { date: today, content };
    setLastError(null);
    // Only a copy outside the app protects against losing the phone, so only that resets the backup reminder.
    await updateSettings(db, { autoBackupAt: new Date().toISOString(), ...(folder ? { lastBackupAt: today } : {}) });
    return folder ? 'folder' : 'app';
  } catch (error) {
    setLastError(error instanceof Error ? error.message : String(error));
    if (force) throw error;
    return null;
  }
}

/** The daily backups in the backup folder and the app's storage, newest first, one per day. */
export async function listDailyBackups(db: SQLiteDatabase): Promise<DailyBackup[]> {
  const settings = await getSettings(db);
  const byDate = new Map<string, DailyBackup>();
  const add = (files: File[], where: DailyBackup['where']) => {
    for (const file of files) {
      const date = dailyBackupDate(file.name);
      if (date && !byDate.has(date)) byDate.set(date, { date, file, where });
    }
  };
  const folder = existingFolder(settings.backupFolderUri);
  if (folder) {
    try {
      add(filesIn(folder), 'folder');
    } catch {
      // The folder can't be read any more; the app's own copies are still listed.
    }
  }
  add(filesIn(appFolder()), 'app');
  return [...byDate.values()].sort((a, b) => b.date.localeCompare(a.date));
}
