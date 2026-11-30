import * as Sentry from '@sentry/react-native';
import { Platform } from 'react-native';

import { analyticsChoice, subscribeAnalyticsChoice } from '@/lib/analytics';
import { PLAY_BUILD } from '@/lib/distribution';

/**
 * Crash reports (Sentry), under the same switch as anonymous usage: they start once sharing is on and
 * stop when it's turned off. Reports carry the error, its stack and device basics only. No breadcrumbs
 * (they would record screen text, typed values and URLs), screenshots, view hierarchy or user.
 */

const DSN = process.env.EXPO_PUBLIC_SENTRY_DSN;
export const crashReportsAvailable = !!DSN && !__DEV__;

let started = false;

function start() {
  // The export also loads the root layout in Node (to list routes), where the analytics state can't be read.
  if (started || !crashReportsAvailable || Platform.OS !== 'android' || analyticsChoice() !== 'granted') return;
  started = true;
  Sentry.init({
    dsn: DSN,
    environment: PLAY_BUILD ? 'play' : 'github',
    sendDefaultPii: false,
    attachScreenshot: false,
    attachViewHierarchy: false,
    tracesSampleRate: 0,
    maxBreadcrumbs: 0,
    beforeBreadcrumb: () => null,
    enableNetworkEventBreadcrumbs: false,
    enableActivityLifecycleBreadcrumbs: false,
    enableAppLifecycleBreadcrumbs: false,
    enableSystemEventBreadcrumbs: false,
    enableAppComponentBreadcrumbs: false,
    beforeSend(event) {
      delete event.user;
      delete event.request;
      delete event.extra;
      return event;
    },
  });
}

function stop() {
  if (!started) return;
  started = false;
  void Sentry.close();
}

let watching = false;

/** Call once at startup; follows the usage-sharing choice from then on. */
export function startCrashReports() {
  start();
  if (watching) return;
  watching = true;
  subscribeAnalyticsChoice(() => (analyticsChoice() === 'granted' ? start() : stop()));
}
