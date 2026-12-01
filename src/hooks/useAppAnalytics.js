'use client';

import { useEffect, useRef } from 'react';
import { bucket, startAnalytics, track } from '../utils/analytics';
import { hasBiometric, LOCK_KEY } from '../utils/appLock';

const RESUME_AFTER_MS = 30 * 60 * 1000;
const DAILY_KEY = 'spendtraq_analytics_daily';
const SESSION_KEY = 'spendtraq_analytics_session';

function today() {
  return new Date().toISOString().slice(0, 10);
}

function dailySummary(state) {
  const { settings, accounts, transactions, plannedPayments, splitLedger } = state;
  const features = [
    settings.plannedEnabled && 'planned',
    settings.splitEnabled && 'splits',
    !!localStorage.getItem(LOCK_KEY) && 'app_lock',
    hasBiometric() && 'fingerprint',
    !!settings.gdriveEmail && 'drive_sync',
    (settings.reminders || []).some((r) => r.enabled) && 'reminders',
    settings.hideBalances && 'hide_balances',
    settings.theme === 'dark' && 'dark_mode',
  ].filter(Boolean);
  return {
    txn_count: bucket(transactions.length),
    accounts_count: bucket(accounts.length),
    planned_count: bucket(plannedPayments?.length ?? 0),
    split_entries: bucket(splitLedger?.length ?? 0),
    features_on: features,
    currency: settings.currency,
  };
}

/** App opens, screens and a once-a-day summary. Nothing is sent while the landing page is showing. */
export function useAppAnalytics(state, pathname) {
  const onboardStep = state.settings.onboardStep;
  const active = onboardStep >= 1;
  const stateRef = useRef(state);
  stateRef.current = state;

  useEffect(() => {
    if (!active) return;
    startAnalytics();
    // Once per browser session (tab), so reloading a page isn't counted as another visit.
    if (!sessionStorage.getItem(SESSION_KEY)) {
      sessionStorage.setItem(SESSION_KEY, '1');
      track('app_opened', { launch: 'cold', onboarded: stateRef.current.settings.onboardStep >= 3 });
    }
    let hiddenAt = null;
    function onVisibility() {
      if (document.visibilityState === 'hidden') {
        hiddenAt = Date.now();
      } else if (hiddenAt !== null && Date.now() - hiddenAt >= RESUME_AFTER_MS) {
        track('app_opened', { launch: 'resume', onboarded: stateRef.current.settings.onboardStep >= 3 });
        hiddenAt = null;
      }
    }
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [active]);

  useEffect(() => {
    if (onboardStep < 3 || localStorage.getItem(DAILY_KEY) === today()) return;
    localStorage.setItem(DAILY_KEY, today());
    track('daily_summary', dailySummary(stateRef.current));
  }, [onboardStep]);

  useEffect(() => {
    if (onboardStep < 3) return;
    const screen = pathname === '/' ? 'home' : pathname.replace(/^\//, '').split('/')[0];
    const seenKey = `spendtraq_screen_${screen}`;
    if (sessionStorage.getItem(seenKey)) return;
    sessionStorage.setItem(seenKey, '1');
    track('screen_viewed', { screen });
  }, [pathname, onboardStep]);
}
