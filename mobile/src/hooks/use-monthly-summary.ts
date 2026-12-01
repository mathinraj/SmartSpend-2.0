import { addDatabaseChangeListener, useSQLiteContext } from 'expo-sqlite';
import { useEffect } from 'react';

import { scheduleMonthlySummary } from '@/lib/monthly-summary';

/** Keeps the monthly recap scheduled with current numbers: at launch and after transactions or settings change. */
export function useMonthlySummary() {
  const db = useSQLiteContext();
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const schedule = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        scheduleMonthlySummary(db).catch((error) => console.warn('Monthly summary failed', error));
      }, 2000);
    };
    schedule();
    const subscription = addDatabaseChangeListener((event) => {
      if (event.tableName === 'transactions' || event.tableName === 'settings') schedule();
    });
    return () => {
      clearTimeout(timer);
      subscription.remove();
    };
  }, [db]);
}
