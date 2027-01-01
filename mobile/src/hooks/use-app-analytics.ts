import { useSegments } from 'expo-router';
import type { SQLiteDatabase } from 'expo-sqlite';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';

import { claimDailySummary, startAnalytics, track } from '@/lib/analytics';
import { bucket } from '@/lib/analytics-core';
import { toDateKey } from '@/lib/format';
import type { Settings } from '@/types/models';

/** Coming back after this long counts as a new visit (`app_opened` with `launch: resume`). */
const RESUME_AFTER_MS = 30 * 60 * 1000;
const seenScreens = new Set<string>();

async function dailySummary(db: SQLiteDatabase, settings: Settings) {
  const row = await db.getFirstAsync<{ t: number; a: number; p: number; s: number; sms: number }>(
    `SELECT (SELECT COUNT(*) FROM transactions) AS t, (SELECT COUNT(*) FROM accounts) AS a,
            (SELECT COUNT(*) FROM planned_payments) AS p, (SELECT COUNT(*) FROM split_entries) AS s,
            (SELECT COUNT(*) FROM transactions WHERE source = 'sms') AS sms`
  );
  const features = [
    settings.lockEnabled && 'app_lock',
    settings.lockBiometric && 'fingerprint',
    settings.smsImportEnabled && 'sms_import',
    settings.notifyCaptureEnabled && 'notification_capture',
    settings.smsAutoAdd && 'sms_auto_add',
    settings.reminders.some((r) => r.enabled) && 'reminders',
    settings.dueReminders && 'payment_due_reminders',
    settings.hideBalances && 'hide_balances',
    settings.theme !== 'system' && `theme_${settings.theme}`,
  ].filter((f): f is string => !!f);
  return {
    txn_count: bucket(row?.t ?? 0),
    accounts_count: bucket(row?.a ?? 0),
    planned_count: bucket(row?.p ?? 0),
    split_entries: bucket(row?.s ?? 0),
    sms_txn_count: bucket(row?.sms ?? 0),
    features_on: features,
    currency: settings.currency,
  };
}

/** App opens, screens and a once-a-day summary (see `@/lib/analytics`). */
export function useAppAnalytics(settings: Settings) {
  const db = useSQLiteContext();
  const segments = useSegments() as string[];
  const settingsRef = useRef(settings);
  useEffect(() => {
    settingsRef.current = settings;
  });

  useEffect(() => {
    startAnalytics();
    track('app_opened', { launch: 'cold', onboarded: settingsRef.current.onboarded });
    let leftAt: number | null = null;
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'background') {
        leftAt = Date.now();
      } else if (state === 'active' && leftAt !== null) {
        if (Date.now() - leftAt >= RESUME_AFTER_MS) track('app_opened', { launch: 'resume', onboarded: settingsRef.current.onboarded });
        leftAt = null;
      }
    });
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    if (!settings.onboarded || !claimDailySummary(toDateKey(new Date()))) return;
    dailySummary(db, settingsRef.current)
      .then((props) => track('daily_summary', props))
      .catch(() => {});
  }, [db, settings.onboarded]);

  useEffect(() => {
    if (!settings.onboarded) return;
    // Route templates such as `account/[id]`, never the actual IDs or names in the URL.
    const screen = segments.filter((s) => !s.startsWith('(')).join('/') || 'home';
    if (seenScreens.has(screen)) return;
    seenScreens.add(screen);
    track('screen_viewed', { screen });
  }, [segments, settings.onboarded]);
}
