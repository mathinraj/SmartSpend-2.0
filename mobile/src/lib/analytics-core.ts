/**
 * Pure parts of the analytics client (no Expo imports), so they run in unit tests. The web app has the
 * same logic in `src/utils/analytics.js`; keep the two in step.
 */

export interface QueuedEvent {
  event: string;
  uuid: string;
  distinct_id: string;
  timestamp: string;
  options: { process_person_profile: false };
  properties: Record<string, string | number | boolean | string[]>;
}

export interface AnalyticsIdentity {
  id: string;
  /** ISO time the ID was created; the older ID wins when devices meet through Drive sync. */
  since: string;
}

/** UUIDv7 (millisecond timestamp, then random bits), as PostHog recommends for event IDs. */
export function uuidv7(random: Uint8Array, nowMs = Date.now()): string {
  const bytes = Uint8Array.from(random.subarray(0, 16));
  let ms = nowMs;
  for (let i = 5; i >= 0; i--) {
    bytes[i] = ms % 256;
    ms = Math.floor(ms / 256);
  }
  bytes[6] = (bytes[6] & 0x0f) | 0x70;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

/** Counts are only ever sent as ranges. */
export function bucket(n: number): string {
  if (!Number.isFinite(n) || n <= 0) return '0';
  if (n === 1) return '1';
  if (n <= 5) return '2-5';
  if (n <= 10) return '6-10';
  if (n <= 50) return '11-50';
  if (n <= 200) return '51-200';
  if (n <= 1000) return '201-1000';
  return '1000+';
}

/** The identity to keep after reading one from the sync file: the older of the two. */
export function olderIdentity(local: AnalyticsIdentity, remote: unknown): AnalyticsIdentity {
  if (typeof remote !== 'object' || remote === null) return local;
  const { id, since } = remote as Record<string, unknown>;
  if (typeof id !== 'string' || typeof since !== 'string' || id.length === 0 || id.length > 100) return local;
  return since < local.since ? { id, since } : local;
}

/**
 * Which events to drop from the queue after a send attempt. A `200` drops everything PostHog didn't ask
 * to retry; temporary failures keep the whole batch; other errors can't succeed later, so they drop it.
 */
export function settledEvents(batch: QueuedEvent[], status: number, results: Record<string, { result?: string }> | undefined): Set<string> {
  const settled = new Set(batch.map((e) => e.uuid));
  if (status >= 200 && status < 300) {
    for (const e of batch) if (results?.[e.uuid]?.result === 'retry') settled.delete(e.uuid);
  } else if (status === 0 || status === 404 || status === 408 || status === 429 || status >= 500) {
    settled.clear();
  }
  return settled;
}
