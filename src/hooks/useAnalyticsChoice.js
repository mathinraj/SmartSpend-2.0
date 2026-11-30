'use client';

import { useSyncExternalStore } from 'react';
import { analyticsChoice, subscribeAnalyticsChoice } from '../utils/analytics';

/** 'granted', 'denied' or 'undecided'; updates when the choice changes anywhere in the app. */
export function useAnalyticsChoice() {
  return useSyncExternalStore(subscribeAnalyticsChoice, analyticsChoice, () => 'undecided');
}
