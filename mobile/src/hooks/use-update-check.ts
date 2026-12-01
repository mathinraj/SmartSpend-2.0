import { useEffect } from 'react';
import { AppState } from 'react-native';

import { PLAY_BUILD } from '@/lib/distribution';
import { checkForUpdates } from '@/lib/updates';

/** Quietly checks GitHub for a newer release shortly after launch and when the app comes back (at most every few hours). */
export function useUpdateCheck() {
  useEffect(() => {
    if (PLAY_BUILD) return;
    const timer = setTimeout(() => void checkForUpdates(), 5_000);
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void checkForUpdates();
    });
    return () => {
      clearTimeout(timer);
      subscription.remove();
    };
  }, []);
}
