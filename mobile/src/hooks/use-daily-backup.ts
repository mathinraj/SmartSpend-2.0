import { useSQLiteContext } from 'expo-sqlite';
import { useEffect } from 'react';
import { AppState } from 'react-native';

import { runDailyBackup } from '@/lib/daily-backup';

/** Waits after launch so the backup doesn't compete with the first screens. */
const LAUNCH_DELAY = 8_000;

/** Takes the daily backup soon after launch and again whenever the app is left. Mount once. */
export function useDailyBackup() {
  const db = useSQLiteContext();

  useEffect(() => {
    const timer = setTimeout(() => void runDailyBackup(db), LAUNCH_DELAY);
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'background') void runDailyBackup(db);
    });
    return () => {
      clearTimeout(timer);
      subscription.remove();
    };
  }, [db]);
}
