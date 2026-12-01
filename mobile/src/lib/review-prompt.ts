import { File, Paths } from 'expo-file-system';
import type { SQLiteDatabase } from 'expo-sqlite';
import * as StoreReview from 'expo-store-review';

import { countOwnTransactions } from '@/db/transactions';
import { track } from '@/lib/analytics';
import { PLAY_BUILD } from '@/lib/distribution';
import { withLockSuppressed } from '@/lib/lock';

/**
 * Asks Google Play to show its rating sheet after a new transaction is saved, once the user clearly
 * uses the app, at most every few months. Play may still decide not to show it.
 */

const MIN_TRANSACTIONS = 10;
const ASK_AGAIN_AFTER_MS = 120 * 24 * 60 * 60 * 1000;
/** Let the screen that just finished close first, so the sheet never interrupts a task. */
const DELAY_MS = 1500;

const stateFile = () => new File(Paths.document, 'review-prompt.json');

function lastAskedAt(): number {
  try {
    const file = stateFile();
    return file.exists ? Number((JSON.parse(file.textSync()) as { askedAt?: number }).askedAt) || 0 : 0;
  } catch {
    return 0;
  }
}

function rememberAsked() {
  try {
    const file = stateFile();
    if (!file.exists) file.create();
    file.writeSync(JSON.stringify({ askedAt: Date.now() }));
  } catch {
    // Worst case the prompt is tried again later; Play rate-limits it anyway.
  }
}

export async function maybeAskForReview(db: SQLiteDatabase) {
  if (!PLAY_BUILD || Date.now() - lastAskedAt() < ASK_AGAIN_AFTER_MS) return;
  try {
    if ((await countOwnTransactions(db)) < MIN_TRANSACTIONS) return;
    if (!(await StoreReview.isAvailableAsync())) return;
    rememberAsked();
    setTimeout(() => {
      track('review_prompt');
      void withLockSuppressed(() => StoreReview.requestReview()).catch(() => {});
    }, DELAY_MS);
  } catch {
    // Never let the prompt get in the way.
  }
}
