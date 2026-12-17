import type { SQLiteDatabase } from 'expo-sqlite';

import { removeSampleData } from '@/db/sample-data';
import { t } from '@/i18n';
import { track } from '@/lib/analytics';
import { showDialog } from '@/lib/dialog';

/** Asks before deleting the sample data; the user's own data stays. */
export function confirmRemoveSample(db: SQLiteDatabase, from: 'home' | 'settings') {
  showDialog(
    t('Remove sample data?'),
    t('The demo accounts, transactions, planned payments, and split entries will be deleted. Your own data stays.'),
    [
      { text: t('Cancel'), style: 'cancel' },
      {
        text: t('Remove'),
        style: 'destructive',
        onPress: () => {
          track('sample_data', { action: 'removed', from });
          void removeSampleData(db);
        },
      },
    ]
  );
}
