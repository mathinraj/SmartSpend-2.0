/** How many daily backups are kept; older ones are deleted after each new one. */
export const KEEP_DAILY_BACKUPS = 7;

const DAILY_RE = /^spendtrak-daily-(\d{4}-\d{2}-\d{2})\.json$/;
/** Made with Export → Data backup: `spendtrak-backup-2026-12-07-2141.json`. */
const EXPORT_RE = /^spendtrak-backup-(\d{4}-\d{2}-\d{2})-(\d{4})\.json$/;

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

/**
 * Sorts SpendTrak data backups (daily ones and exported ones) by when they were made, newest first.
 * A daily backup is rewritten through its day, so it counts as that day's latest. Other files are dropped.
 */
export function newestBackupsFirst(names: string[]): string[] {
  const stamp = (name: string) => {
    const daily = dailyBackupDate(name);
    if (daily) return `${daily}-2400`;
    const exported = EXPORT_RE.exec(name);
    return exported ? `${exported[1]}-${exported[2]}` : null;
  };
  return names
    .map((name) => ({ name, stamp: stamp(name) }))
    .filter((f): f is { name: string; stamp: string } => f.stamp !== null)
    .sort((a, b) => b.stamp.localeCompare(a.stamp))
    .map((f) => f.name);
}
