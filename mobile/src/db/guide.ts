import type { SQLiteDatabase } from 'expo-sqlite';

import { getSyncState } from '@/db/sync';

/** What a new user has set up so far, ignoring sample data, for the "Get started" guide on Home. */
export interface GuideProgress {
  account: boolean;
  transaction: boolean;
  budget: boolean;
  planned: boolean;
  backup: boolean;
}

const own = async (db: SQLiteDatabase, table: string) =>
  ((await db.getFirstAsync<{ n: number }>(`SELECT COUNT(*) AS n FROM ${table} WHERE id NOT LIKE 'sample_%'`))?.n ?? 0) > 0;

export async function getGuideProgress(db: SQLiteDatabase): Promise<GuideProgress> {
  const [account, transaction, budget, planned, sync, lastBackup] = await Promise.all([
    own(db, 'accounts'),
    own(db, 'transactions'),
    own(db, 'budgets'),
    own(db, 'planned_payments'),
    getSyncState(db),
    db.getFirstAsync<{ value: string }>("SELECT value FROM settings WHERE key = 'lastBackupAt'"),
  ]);
  const backedUp = lastBackup?.value != null && JSON.parse(lastBackup.value) !== null;
  return { account, transaction, budget, planned, backup: Boolean(sync?.account) || backedUp };
}
