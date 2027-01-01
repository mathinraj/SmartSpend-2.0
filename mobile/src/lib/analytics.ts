import * as Crypto from 'expo-crypto';
import { File, Paths } from 'expo-file-system';
import type { SQLiteDatabase } from 'expo-sqlite';
import { useSyncExternalStore } from 'react';
import { AppState, Platform } from 'react-native';

import { loadSampleData } from '@/db/sample-data';
import { type AnalyticsIdentity, olderIdentity, type QueuedEvent, settledEvents, uuidv7 } from '@/lib/analytics-core';
import { APP_VERSION } from '@/lib/updates';

/**
 * Anonymous feature-usage analytics, sent to PostHog (EU). Never put amounts, names, notes, merchants,
 * account names or message text in properties: only event names, fixed labels and bucketed counts.
 * See docs/roadmap.md, "Feature usage analytics".
 */

const TOKEN = process.env.EXPO_PUBLIC_POSTHOG_KEY;
const ENDPOINT = 'https://eu.i.posthog.com/i/v1/analytics/events';
const SDK_INFO = `spendtrak-android/${APP_VERSION}`;
// Debug builds log events instead of sending them, so testing doesn't pollute the numbers.
const SEND = !!TOKEN && !__DEV__;
const MAX_QUEUE = 300;
const MAX_BATCH = 50;
const FLUSH_DELAY_MS = 20_000;

/**
 * Sharing is on once the user has seen the notice (`AnalyticsChoice`), until they turn it off in Settings.
 * Until then (`undecided`) nothing is sent; events wait in memory only.
 */
export type AnalyticsChoice = 'granted' | 'denied' | 'undecided';

interface State extends Partial<AnalyticsIdentity> {
  consent?: 'granted' | 'denied';
  /** Older builds stored the choice as an opt-out flag. */
  optOut?: boolean;
  /** `YYYY-MM-DD` of the last `daily_summary`. */
  lastDaily?: string;
}

// Plain files in the app's private storage: not in the database (so sync, backups and resets never
// touch them) and not in Android backups (so each install keeps its own ID).
const stateFile = () => new File(Paths.document, 'analytics-state.json');
const queueFile = () => new File(Paths.document, 'analytics-queue.json');

function readJson<T>(file: File, fallback: T): T {
  try {
    return file.exists ? (JSON.parse(file.textSync()) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(file: File, value: unknown) {
  try {
    if (!file.exists) file.create();
    file.writeSync(JSON.stringify(value));
  } catch {
    // Analytics must never break the app.
  }
}

let state: State | null = null;
let queue: QueuedEvent[] | null = null;
let flushTimer: ReturnType<typeof setTimeout> | null = null;
let sending = false;

function getState(): State {
  state ??= readJson<State>(stateFile(), {});
  return state;
}

function setState(patch: State) {
  state = { ...getState(), ...patch };
  writeJson(stateFile(), state);
}

function getQueue(): QueuedEvent[] {
  queue ??= readJson<QueuedEvent[]>(queueFile(), []);
  return queue;
}

function setQueue(next: QueuedEvent[]) {
  queue = next.slice(-MAX_QUEUE);
  writeJson(queueFile(), queue);
}

const newId = () => uuidv7(Crypto.getRandomBytes(16));

export const analyticsAvailable = !!TOKEN;

/** The anonymous install ID, made on first use. */
export function analyticsIdentity(): AnalyticsIdentity {
  const s = getState();
  if (s.id && s.since) return { id: s.id, since: s.since };
  const created = { id: newId(), since: new Date().toISOString() };
  setState(created);
  return created;
}

/** Adopts the ID from the Drive sync file if it's older, so web and phone count as one person. */
export function adoptAnalyticsIdentity(remote: unknown) {
  const local = analyticsIdentity();
  const keep = olderIdentity(local, remote);
  if (keep.id !== local.id) setState(keep);
}

const choiceListeners = new Set<() => void>();

export function subscribeAnalyticsChoice(listener: () => void) {
  choiceListeners.add(listener);
  return () => {
    choiceListeners.delete(listener);
  };
}

export function analyticsChoice(): AnalyticsChoice {
  const s = getState();
  if (s.consent) return s.consent;
  if (s.optOut === true) return 'denied';
  if (s.optOut === false) return 'granted';
  return 'undecided';
}

export function useAnalyticsChoice(): AnalyticsChoice {
  return useSyncExternalStore(subscribeAnalyticsChoice, analyticsChoice);
}

/** Events recorded before the user chose; sent if they say yes, dropped if they say no. */
let pending: QueuedEvent[] = [];
const MAX_PENDING = 50;

/** Saying no sends nothing more and drops everything not yet sent. */
export function setAnalyticsConsent(granted: boolean, from: 'onboarding' | 'settings') {
  if (granted) {
    setState({ consent: 'granted', optOut: undefined });
    const waiting = pending;
    pending = [];
    if (SEND && waiting.length > 0) setQueue([...getQueue(), ...waiting]);
    track('analytics_opted_in', { from });
  } else {
    pending = [];
    setQueue([]);
    if (flushTimer) clearTimeout(flushTimer);
    flushTimer = null;
    setState({ consent: 'denied', optOut: undefined });
  }
  choiceListeners.forEach((l) => l());
}

/** Records an event. `props` must only hold fixed labels, booleans and bucketed counts. */
export function track(event: string, props: QueuedEvent['properties'] = {}) {
  const choice = analyticsChoice();
  if (!TOKEN || choice === 'denied') return;
  const entry: QueuedEvent = {
    event,
    uuid: newId(),
    distinct_id: analyticsIdentity().id,
    timestamp: new Date().toISOString(),
    options: { process_person_profile: false },
    properties: {
      ...props,
      platform: 'android',
      app_version: APP_VERSION,
      android_api: Number(Platform.Version),
      language: Intl.DateTimeFormat().resolvedOptions().locale,
    },
  };
  if (!SEND) {
    console.log('[analytics]', choice === 'undecided' ? '(held until the notice is seen)' : '', event, JSON.stringify(entry.properties));
    return;
  }
  if (choice === 'undecided') {
    pending = [...pending, entry].slice(-MAX_PENDING);
    return;
  }
  setQueue([...getQueue(), entry]);
  if (getQueue().length >= MAX_BATCH) void flush();
  else scheduleFlush();
}

function scheduleFlush() {
  if (flushTimer) return;
  flushTimer = setTimeout(() => {
    flushTimer = null;
    void flush();
  }, FLUSH_DELAY_MS);
}

/** Sends queued events. Only events PostHog asks to retry stay in the queue. */
export async function flush() {
  if (!SEND || sending || getQueue().length === 0) return;
  const batch = getQueue().slice(0, MAX_BATCH);
  sending = true;
  let status = 0;
  let results: Record<string, { result?: string }> | undefined;
  try {
    const now = new Date().toISOString();
    const res = await fetch(ENDPOINT, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${TOKEN}`,
        'Content-Type': 'application/json',
        'User-Agent': SDK_INFO,
        'PostHog-Sdk-Info': SDK_INFO,
        'PostHog-Request-Id': newId(),
        'PostHog-Attempt': '1',
        'PostHog-Request-Timestamp': now,
      },
      body: JSON.stringify({ created_at: now, batch }),
    });
    status = res.status;
    if (res.ok) results = ((await res.json().catch(() => ({}))) as { results?: typeof results }).results;
  } catch {
    // Offline: status stays 0, so the batch is kept for later.
  } finally {
    sending = false;
  }
  const settled = settledEvents(batch, status, results);
  setQueue(getQueue().filter((e) => !settled.has(e.uuid)));
  if (getQueue().length > 0 && settled.size > 0) scheduleFlush();
}

/** True once per calendar day (and records that day), for `daily_summary`. */
export function claimDailySummary(today: string): boolean {
  if (!TOKEN || analyticsChoice() !== 'granted' || getState().lastDaily === today) return false;
  setState({ lastDaily: today });
  return true;
}

/** Loads the demo data and records where it was loaded from. */
export function loadSample(db: SQLiteDatabase, from: 'experimental' | 'home' | 'accounts' | 'guide' | 'onboarding') {
  track('sample_data', { action: 'loaded', from });
  return loadSampleData(db);
}

let started = false;

/** Sends when the app goes to the background. Safe to call more than once. */
export function startAnalytics() {
  if (started || !SEND) return;
  started = true;
  AppState.addEventListener('change', (next) => {
    if (next === 'background') void flush();
  });
  void flush();
}
