import { addDatabaseChangeListener, useSQLiteContext } from 'expo-sqlite';
import { useEffect } from 'react';

import { checkBudgetAlerts } from '@/lib/budget-alerts';

/**
 * Checks budgets after expenses change, from any source: typed in, SMS import, a planned payment, or
 * Drive sync. Budget edits only update what's been alerted, without notifying.
 */
export function useBudgetAlerts() {
  const db = useSQLiteContext();
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let notify = false;
    const schedule = (withNotify: boolean) => {
      notify ||= withNotify;
      clearTimeout(timer);
      // Wait for a burst of writes (an import, a sync) to finish.
      timer = setTimeout(() => {
        const run = notify;
        notify = false;
        checkBudgetAlerts(db, { notify: run }).catch((error) => console.warn('Budget check failed', error));
      }, 1500);
    };
    schedule(true);
    const subscription = addDatabaseChangeListener((event) => {
      if (event.tableName === 'transactions') schedule(true);
      else if (event.tableName === 'budgets') schedule(false);
    });
    return () => {
      clearTimeout(timer);
      subscription.remove();
    };
  }, [db]);
}
