import type { SQLiteDatabase } from 'expo-sqlite';

import { seedDefaultCategories } from '@/db/migrations';

/**
 * Deletes every record and setting and restores the default categories, leaving the app as on first
 * launch (onboarding shows again because `settings.onboarded` is gone).
 */
export async function resetAllData(db: SQLiteDatabase) {
  await db.withTransactionAsync(async () => {
    // `WHERE 1` keeps SQLite from truncating the table in one step, which would skip the change events
    // that `useDbQuery` listens to.
    await db.execAsync(`
      DELETE FROM budgets WHERE 1;
      DELETE FROM split_entries WHERE 1;
      DELETE FROM planned_payments WHERE 1;
      DELETE FROM transactions WHERE 1;
      DELETE FROM accounts WHERE 1;
      DELETE FROM subcategories WHERE 1;
      DELETE FROM categories WHERE 1;
      DELETE FROM settings WHERE 1;
      DELETE FROM deleted_records WHERE 1;
      DELETE FROM sync_state WHERE 1;
      DELETE FROM sms_messages WHERE 1;
      DELETE FROM sms_account_hints WHERE 1;
      DELETE FROM merchant_categories WHERE 1;
      DELETE FROM sms_state WHERE 1;
    `);
    await seedDefaultCategories(db);
  });
}
