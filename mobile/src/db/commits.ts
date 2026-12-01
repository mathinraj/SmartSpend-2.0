/**
 * Writes inside `withExclusiveTransactionAsync` run on a second connection, and SQLite reports each row
 * change before the transaction commits, so `useDbQuery` re-runs while the rows are still invisible to
 * the main connection. Call `announceCommit()` once such a transaction has finished so screens reload.
 */
const listeners = new Set<() => void>();

export function announceCommit() {
  listeners.forEach((listener) => listener());
}

export function onCommit(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
