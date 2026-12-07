/** How many daily backups are kept; older ones are deleted after each new one. */
export const KEEP_DAILY_BACKUPS = 7;

const DAILY_RE = /^spendtrak-daily-(\d{4}-\d{2}-\d{2})\.json$/;

/** File name of the daily backup for `date` (`YYYY-MM-DD`). One file per day, replaced through the day. */
export function dailyBackupName(date: string): string {
  return `spendtrak-daily-${date}.json`;
}

/** The `YYYY-MM-DD` date of a daily backup file name, or null for any other file. */
export function dailyBackupDate(name: string): string | null {
  return DAILY_RE.exec(name)?.[1] ?? null;
}

/** Daily backup names to delete so only the newest `keep` remain. Other files in the folder are left alone. */
export function staleDailyBackups(names: string[], keep = KEEP_DAILY_BACKUPS): string[] {
  return names
    .filter((name) => dailyBackupDate(name) !== null)
    .sort((a, b) => b.localeCompare(a))
    .slice(keep);
}
