// Anonymous feature-usage analytics, sent to PostHog (EU) through our own /ingest rewrite.
// Never put amounts, names, notes, merchants, account names or other free text in properties:
// only event names, fixed labels and bucketed counts. See docs/roadmap.md, "Feature usage analytics".

const TOKEN = process.env.NEXT_PUBLIC_POSTHOG_KEY;
const ENDPOINT = '/ingest/i/v1/analytics/events';
const SDK_INFO = 'spendtrak-web/1';
// Vercel sets this to 'production' or 'preview'; anything else is a local build.
const CHANNEL = process.env.NEXT_PUBLIC_VERCEL_ENV || 'local';
// Development builds log events instead of sending them, so testing doesn't pollute the numbers.
const SEND = !!TOKEN && process.env.NODE_ENV === 'production';

const STATE_KEY = 'spendtraq_analytics';
const QUEUE_KEY = 'spendtraq_analytics_queue';
const MAX_QUEUE = 300;
// keepalive requests are limited to 64 KB, so batches stay small.
const MAX_BATCH = 40;
const FLUSH_DELAY_MS = 20_000;

let flushTimer = null;
let sending = false;

function now() {
  return new Date().toISOString();
}

/** UUIDv7: a millisecond timestamp followed by random bits, as PostHog recommends for event IDs. */
export function uuidv7() {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  let ms = Date.now();
  for (let i = 5; i >= 0; i--) {
    bytes[i] = ms % 256;
    ms = Math.floor(ms / 256);
  }
  bytes[6] = (bytes[6] & 0x0f) | 0x70;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

/** Counts are only ever sent as ranges. */
export function bucket(n) {
  if (!Number.isFinite(n) || n <= 0) return '0';
  if (n === 1) return '1';
  if (n <= 5) return '2-5';
  if (n <= 10) return '6-10';
  if (n <= 50) return '11-50';
  if (n <= 200) return '51-200';
  if (n <= 1000) return '201-1000';
  return '1000+';
}

function readState() {
  try {
    return JSON.parse(localStorage.getItem(STATE_KEY) || '{}');
  } catch {
    return {};
  }
}

function writeState(patch) {
  const next = { ...readState(), ...patch };
  localStorage.setItem(STATE_KEY, JSON.stringify(next));
  return next;
}

/** The anonymous install ID (and when it was created), made on first use. */
export function analyticsIdentity() {
  if (typeof window === 'undefined') return null;
  const state = readState();
  if (state.id) return { id: state.id, since: state.since };
  const created = writeState({ id: uuidv7(), since: now() });
  return { id: created.id, since: created.since };
}

/**
 * Called with the ID found in the Drive sync file. The older ID wins, so the web app and the phone
 * end up sending events as one anonymous person.
 */
export function adoptAnalyticsIdentity(remote) {
  if (typeof window === 'undefined' || !remote || typeof remote.id !== 'string' || typeof remote.since !== 'string') return;
  if (remote.id.length > 100) return;
  const local = analyticsIdentity();
  if (local.id === remote.id || !(remote.since < local.since)) return;
  writeState({ id: remote.id, since: remote.since });
}

/**
 * 'granted', 'denied' or 'undecided'. Nothing is sent until the user says yes; events from before the
 * choice wait in memory only.
 */
export function analyticsChoice() {
  if (typeof window === 'undefined') return 'undecided';
  const state = readState();
  if (state.consent === 'granted' || state.consent === 'denied') return state.consent;
  // Older builds stored the choice as an opt-out flag.
  if (state.optOut === true) return 'denied';
  if (state.optOut === false) return 'granted';
  return 'undecided';
}

const choiceListeners = new Set();

export function subscribeAnalyticsChoice(listener) {
  choiceListeners.add(listener);
  return () => choiceListeners.delete(listener);
}

export function analyticsAvailable() {
  return !!TOKEN;
}

let pending = [];
const MAX_PENDING = 50;

/** Saying no sends nothing more and drops everything not yet sent. `from` is where the choice was made. */
export function setAnalyticsConsent(granted, from) {
  if (granted) {
    writeState({ consent: 'granted', optOut: undefined });
    const waiting = pending;
    pending = [];
    if (SEND && waiting.length > 0) writeQueue([...readQueue(), ...waiting]);
    track('analytics_opted_in', { from });
  } else {
    pending = [];
    localStorage.removeItem(QUEUE_KEY);
    if (flushTimer) clearTimeout(flushTimer);
    flushTimer = null;
    writeState({ consent: 'denied', optOut: undefined });
  }
  choiceListeners.forEach((l) => l());
}

function readQueue() {
  try {
    const queue = JSON.parse(localStorage.getItem(QUEUE_KEY) || '[]');
    return Array.isArray(queue) ? queue : [];
  } catch {
    return [];
  }
}

function writeQueue(queue) {
  if (queue.length === 0) localStorage.removeItem(QUEUE_KEY);
  else localStorage.setItem(QUEUE_KEY, JSON.stringify(queue.slice(-MAX_QUEUE)));
}

function deviceType() {
  return window.matchMedia('(min-width: 1024px)').matches ? 'desktop' : 'mobile';
}

/** Records an event. `props` must only hold fixed labels, booleans and bucketed counts. */
export function track(event, props = {}) {
  if (typeof window === 'undefined' || !TOKEN) return;
  const choice = analyticsChoice();
  if (choice === 'denied') return;
  const { id } = analyticsIdentity();
  const entry = {
    event,
    uuid: uuidv7(),
    distinct_id: id,
    timestamp: now(),
    options: { process_person_profile: false },
    properties: {
      ...props,
      platform: 'web',
      channel: CHANNEL,
      device: deviceType(),
      language: navigator.language || 'unknown',
      standalone: window.matchMedia('(display-mode: standalone)').matches,
    },
  };
  if (!SEND) {
    console.debug('[analytics]', choice === 'undecided' ? '(held until the user chooses)' : '', event, entry.properties);
    return;
  }
  if (choice === 'undecided') {
    pending = [...pending, entry].slice(-MAX_PENDING);
    return;
  }
  writeQueue([...readQueue(), entry]);
  scheduleFlush();
}

function scheduleFlush() {
  if (flushTimer) return;
  flushTimer = setTimeout(() => {
    flushTimer = null;
    flush();
  }, FLUSH_DELAY_MS);
}

/** Sends queued events. Only events PostHog asks to retry stay in the queue. */
export async function flush({ keepalive = false } = {}) {
  if (!SEND || sending || typeof window === 'undefined') return;
  const queue = readQueue();
  if (queue.length === 0) return;
  const batch = queue.slice(0, MAX_BATCH);
  sending = true;
  try {
    const res = await fetch(ENDPOINT, {
      method: 'POST',
      keepalive,
      headers: {
        Authorization: `Bearer ${TOKEN}`,
        'Content-Type': 'application/json',
        'PostHog-Sdk-Info': SDK_INFO,
        'PostHog-Request-Id': uuidv7(),
        'PostHog-Attempt': '1',
        'PostHog-Request-Timestamp': now(),
      },
      body: JSON.stringify({ created_at: now(), batch }),
    });
    const sent = new Set(batch.map((e) => e.uuid));
    if (res.ok) {
      const { results = {} } = await res.json().catch(() => ({}));
      for (const e of batch) if (results[e.uuid]?.result === 'retry') sent.delete(e.uuid);
    } else if (res.status === 404 || res.status === 408 || res.status === 429 || res.status >= 500) {
      sent.clear(); // temporary: keep everything for the next attempt
    }
    // Anything else (400, 401, 402, 413, 415) won't succeed on retry, so it's dropped.
    writeQueue(readQueue().filter((e) => !sent.has(e.uuid)));
    if (readQueue().length > 0 && sent.size > 0) scheduleFlush();
  } catch {
    // Offline: the queue is kept and sent later.
  } finally {
    sending = false;
  }
}

let started = false;

/** Sends when the page is hidden (tab switch, close) and on reconnect. Safe to call more than once. */
export function startAnalytics() {
  if (started || typeof window === 'undefined' || !SEND) return;
  started = true;
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') flush({ keepalive: true });
  });
  window.addEventListener('online', () => flush());
  flush();
}

/** Maps a state change to an analytics event, or null. `state` is the state before the action. */
export function eventForAction(action, state) {
  const p = action.payload;
  switch (action.type) {
    case 'NEXT_ONBOARD_STEP':
      return state.settings.onboardStep === 0 ? ['onboarding_step', { step: 'started' }] : ['onboarding_step', { step: 'name_skipped' }];
    case 'SET_PROFILE_NAME':
      return ['onboarding_step', { step: 'name' }];
    case 'SET_CURRENCY':
      return state.settings.onboardStep < 3 ? ['onboarding_done', { currency: p }] : ['currency_changed', { currency: p }];
    case 'ADD_TRANSACTION':
      return ['transaction_added', { type: p?.type ?? 'unknown', source: p?.isSplit ? 'split' : 'manual' }];
    case 'MARK_PLANNED_PAID':
      // The expense itself arrives as its own ADD_TRANSACTION.
      return ['planned_payment_paid', {}];
    case 'ADD_ACCOUNT':
      return ['account_added', { type: p?.type ?? 'unknown' }];
    case 'ADD_CATEGORY':
    case 'ADD_INCOME_CATEGORY':
      return ['category_added', { kind: action.type === 'ADD_CATEGORY' ? 'expense' : 'income' }];
    case 'ADD_PLANNED_PAYMENT':
      return ['planned_payment_added', { frequency: p?.frequency ?? 'unknown' }];
    case 'ADD_SPLIT_ENTRIES':
    case 'ADD_SPLIT_OWE':
      return ['split_added', {}];
    case 'RECORD_SETTLEMENT':
      return ['split_settled', {}];
    case 'LOAD_SAMPLE_DATA':
      return ['sample_data', { action: 'loaded' }];
    case 'REMOVE_SAMPLE_DATA':
      return ['sample_data', { action: 'removed' }];
    case 'IMPORT_DATA':
      return ['backup_imported', { mode: 'replace' }];
    case 'MERGE_IMPORT_DATA':
      return ['backup_imported', { mode: 'merge' }];
    case 'RESET_DATA':
      return ['data_reset', {}];
    case 'UPDATE_SETTINGS':
      return settingsEvent(p || {}, state.settings);
    default:
      return null;
  }
}

const FEATURE_SETTINGS = {
  plannedEnabled: 'planned',
  splitEnabled: 'splits',
  trackPaymentApp: 'payment_app',
  hideBalances: 'hide_balances',
  dndEnabled: 'do_not_disturb',
  plannedReminders: 'payment_due_reminders',
  excludeCCFromBalance: 'exclude_cards',
  confirmDelete: 'confirm_delete',
};

function settingsEvent(patch, before) {
  if (patch.appLockEnabled === true && !before.appLockEnabled) return ['app_lock_enabled', {}];
  if (patch.gdriveEmail && !before.gdriveEmail) return ['drive_sync_enabled', {}];
  if (Array.isArray(patch.reminders) && patch.reminders.length > (before.reminders || []).length) return ['reminder_set', {}];
  if (patch.theme && patch.theme !== before.theme) return ['feature_toggled', { feature: 'dark_mode', on: patch.theme === 'dark' }];
  if (patch.homeView && patch.homeView !== before.homeView) return ['feature_toggled', { feature: 'balance_on_top', on: patch.homeView === 'balance' }];
  for (const [key, feature] of Object.entries(FEATURE_SETTINGS)) {
    if (key in patch && !!patch[key] !== !!before[key]) return ['feature_toggled', { feature, on: !!patch[key] }];
  }
  return null;
}
