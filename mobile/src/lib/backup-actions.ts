import Constants from 'expo-constants';
import { Directory, File, Paths } from 'expo-file-system';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import type { SQLiteDatabase } from 'expo-sqlite';

import { buildBackup, buildTransactionsCsv, importBackup, InvalidBackupError, type ImportSummary } from '@/db/backup';
import { buildReport } from '@/db/reports';
import { getSettings, updateSettings } from '@/db/settings';
import { t, tKey } from '@/i18n';
import { track } from '@/lib/analytics';
import { showDialog } from '@/lib/dialog';
import { toDateKey, toTimeKey } from '@/lib/format';
import { withLockSuppressed } from '@/lib/lock';
import { buildXlsx, renderReportHtml } from '@/lib/report-files';

export type ExportFormat = 'backup' | 'excel' | 'pdf' | 'csv';
export type ExportDestination = 'files' | 'share';

export const EXPORT_FORMATS: Record<ExportFormat, { label: string; noun: string; mimeType: string }> = {
  backup: { label: tKey('Data backup'), noun: tKey('data backup'), mimeType: 'application/json' },
  excel: {
    label: tKey('Excel workbook'),
    noun: tKey('Excel workbook'),
    mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  },
  pdf: { label: tKey('PDF report'), noun: tKey('PDF report'), mimeType: 'application/pdf' },
  csv: { label: tKey('CSV file'), noun: tKey('CSV file'), mimeType: 'text/csv' },
};

export const BACKUP_FOLDER = 'spendtrak-backup';
/** Opens the folder picker in Downloads. Android doesn't allow picking Downloads itself, only a folder in it. */
const DOWNLOADS_URI = 'content://com.android.externalstorage.documents/document/primary%3ADownload';

function reportError(title: string, error: unknown) {
  showDialog(title, error instanceof Error ? error.message : String(error));
}

/** Writes the chosen export to a file in the cache and returns it. */
async function createExportFile(db: SQLiteDatabase, format: ExportFormat): Promise<File> {
  const now = new Date();
  // Date and time keep several exports from the same day apart and sorted.
  const date = `${toDateKey(now)}-${toTimeKey(now).replace(':', '')}`;
  if (format === 'backup') {
    const file = new File(Paths.cache, `spendtrak-backup-${date}.json`);
    file.create({ overwrite: true });
    await file.write(JSON.stringify(await buildBackup(db, Constants.expoConfig?.version ?? 'unknown'), null, 2));
    return file;
  }
  if (format === 'csv') {
    const file = new File(Paths.cache, `spendtrak-transactions-${date}.csv`);
    file.create({ overwrite: true });
    await file.write(await buildTransactionsCsv(db));
    return file;
  }
  if (format === 'excel') {
    const file = new File(Paths.cache, `spendtrak-report-${date}.xlsx`);
    file.create({ overwrite: true });
    await file.write(buildXlsx(await buildReport(db)));
    return file;
  }
  // Expo Go prints into a folder this app can't read back, so take the bytes instead of moving the file.
  const { base64 } = await Print.printToFileAsync({ html: renderReportHtml(await buildReport(db)), base64: true });
  if (!base64) throw new Error(t('The PDF could not be created.'));
  const file = new File(Paths.cache, `spendtrak-report-${date}.pdf`);
  file.create({ overwrite: true });
  await file.write(base64, { encoding: 'base64' });
  return file;
}

/** The folder at `uri` if it still exists and SpendTrak can still reach it. */
export function existingFolder(uri: string | null): Directory | null {
  if (!uri) return null;
  try {
    const dir = new Directory(uri);
    return dir.exists ? dir : null;
  } catch {
    return null;
  }
}

/**
 * The remembered backup folder, or one the user picks now (Android's folder picker, opened in Downloads).
 * A `spendtrak-backup` folder is created inside the picked folder unless that's what they picked.
 * Returns `null` if they cancel.
 */
async function backupFolder(db: SQLiteDatabase, forcePick: boolean): Promise<Directory | null> {
  const settings = await getSettings(db);
  const remembered = forcePick ? null : existingFolder(settings.backupFolderUri);
  if (remembered) return remembered;

  let picked: Directory;
  try {
    picked = await withLockSuppressed(() => Directory.pickDirectoryAsync(DOWNLOADS_URI));
  } catch {
    return null;
  }
  const folder =
    picked.name === BACKUP_FOLDER
      ? picked
      : ((picked.list().find((item) => item instanceof Directory && item.name === BACKUP_FOLDER) as Directory | undefined) ??
        picked.createDirectory(BACKUP_FOLDER));
  await updateSettings(db, { backupFolderUri: folder.uri });
  return folder;
}

/** Lets the user pick (or change) the backup folder. Returns null if they cancel. */
export function chooseBackupFolder(db: SQLiteDatabase): Promise<Directory | null> {
  return backupFolder(db, true);
}

async function saveToFolder(db: SQLiteDatabase, file: File, mimeType: string, forcePick = false): Promise<string | null> {
  const folder = await backupFolder(db, forcePick);
  if (!folder) return null;
  try {
    const target = folder.createFile(file.name, mimeType);
    await target.write(await file.bytes());
    return target.name;
  } catch (error) {
    // The folder may have been deleted or its access revoked; ask once more before giving up.
    if (!forcePick) return saveToFolder(db, file, mimeType, true);
    throw error;
  }
}

/** Builds the export and either saves it to Downloads/spendtrak-backup or opens the share sheet. */
export async function runExport(db: SQLiteDatabase, format: ExportFormat, destination: ExportDestination) {
  const { label, noun, mimeType } = EXPORT_FORMATS[format];
  try {
    const file = await createExportFile(db, format);
    if (destination === 'share') {
      await withLockSuppressed(() => Sharing.shareAsync(file.uri, { mimeType, dialogTitle: t('Share {item}', { item: t(noun) }) }));
    } else {
      const saved = await saveToFolder(db, file, mimeType);
      if (!saved) return;
      showDialog(t('File saved'), t('{item} saved to {path}.', { item: t(label), path: `${BACKUP_FOLDER}/${saved}` }), undefined, { icon: 'folder' });
    }
    track('export_done', { format, destination });
    // Only the JSON backup can restore data, so it alone resets the backup reminder.
    if (format === 'backup') await updateSettings(db, { lastBackupAt: toDateKey(new Date()) });
  } catch (error) {
    reportError(t('Export failed'), error);
  }
}

/** Asks where the export should go, then runs it. */
export async function exportWithPrompt(db: SQLiteDatabase, format: ExportFormat) {
  const { noun } = EXPORT_FORMATS[format];
  const hasFolder = existingFolder((await getSettings(db)).backupFolderUri) !== null;
  showDialog(
    t('Export {item}', { item: t(noun) }),
    hasFolder
      ? t('Save it to your {folder} folder, or send it to another app.', { folder: BACKUP_FOLDER })
      : t(
          'Save it to Downloads/{folder}, or send it to another app. The first time, choose or create a folder named "{folder}" in Downloads and tap "Use this folder"; SpendTrak remembers it.',
          { folder: BACKUP_FOLDER }
        ),
    [
      { text: t('Save to Files'), onPress: () => runExport(db, format, 'files') },
      { text: t('Share to an app'), onPress: () => runExport(db, format, 'share') },
      { text: t('Cancel'), style: 'cancel' },
    ],
    { icon: 'upload' }
  );
}

function describe(summary: ImportSummary): string {
  return [
    t('{count} accounts', { count: summary.accounts }),
    t('{count} transactions', { count: summary.transactions }),
    t('{count} planned payments', { count: summary.plannedPayments }),
    t('{count} split entries', { count: summary.splitEntries }),
  ].join('\n');
}

async function importFile(db: SQLiteDatabase, file: File, mode: 'replace' | 'merge', source: 'file' | 'daily') {
  let data: unknown;
  try {
    data = JSON.parse(await file.text());
  } catch {
    throw new InvalidBackupError(t('Choose a SpendTrak data backup file (.json).'));
  }
  const summary = await importBackup(db, data, mode);
  track('backup_imported', { mode, source });
  showDialog(mode === 'replace' ? t('Backup restored') : t('Backup merged'), `${t('Added:')}\n${describe(summary)}`);
}

async function runImport(db: SQLiteDatabase, mode: 'replace' | 'merge') {
  try {
    const picked = await withLockSuppressed(() => File.pickFileAsync({ mimeTypes: '*/*' }));
    if (picked.canceled) return;
    await importFile(db, picked.result, mode, 'file');
  } catch (error) {
    reportError(t('Import failed'), error);
  }
}

/** Asks how to restore one of the daily backups, then restores it. */
export function restoreDailyBackupWithPrompt(db: SQLiteDatabase, file: File, label: string) {
  const run = (mode: 'replace' | 'merge') => importFile(db, file, mode, 'daily').catch((error) => reportError(t('Import failed'), error));
  showDialog(
    t('Restore the backup from {date}?', { date: label }),
    t('Merge adds only records you don’t have now. Replace deletes your current accounts, transactions, planned payments, and splits first.'),
    [
      { text: t('Merge'), onPress: () => void run('merge') },
      { text: t('Replace all'), style: 'destructive', onPress: () => void run('replace') },
      { text: t('Cancel'), style: 'cancel' },
    ],
    { icon: 'history' }
  );
}

/** Asks how to import, then lets the user pick a data backup (.json) from this app or the web app. */
export function importBackupWithPrompt(db: SQLiteDatabase) {
  showDialog(
    t('Import a data backup'),
    t(
      'Choose a .json file made with Export → Data backup (here or in the web app). Merge adds only new records. Replace deletes your current accounts, transactions, planned payments, and splits first.'
    ),
    [
      { text: t('Merge'), onPress: () => runImport(db, 'merge') },
      { text: t('Replace all'), style: 'destructive', onPress: () => runImport(db, 'replace') },
      { text: t('Cancel'), style: 'cancel' },
    ],
    { icon: 'download' }
  );
}
