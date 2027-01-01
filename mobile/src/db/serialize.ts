import type { SQLiteDatabase } from 'expo-sqlite';

const QUEUED = Symbol('transactions queued');

/**
 * expo-sqlite runs every transaction on the one connection, so two started at the same moment (the SMS scan
 * and a settings change, say) fail with "cannot start a transaction within a transaction". This makes them
 * wait their turn. Transactions still must not nest: a nested one would now wait forever instead of failing.
 */
export function queueTransactions(db: SQLiteDatabase) {
  const marked = db as SQLiteDatabase & { [QUEUED]?: true };
  if (marked[QUEUED]) return;
  marked[QUEUED] = true;
  const run = db.withTransactionAsync.bind(db);
  let queue: Promise<unknown> = Promise.resolve();
  db.withTransactionAsync = (task) => {
    const next = queue.then(() => run(task));
    queue = next.catch(() => undefined);
    return next;
  };
}
