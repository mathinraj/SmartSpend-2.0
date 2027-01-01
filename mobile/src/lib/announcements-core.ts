/**
 * Announcements published as a JSON file (see `ANNOUNCEMENTS_URL` in `announcements.ts`): a popup and/or a
 * notification, shown once, to the phones matching its criteria. Pure, so `node:test` covers it.
 *
 * {
 *   "announcements": [{
 *     "id": "new-year-2027",                       // unique; each id is shown once per phone
 *     "title": { "en": "Happy New Year! 🎉", "hi": "…", "ta": "…" },   // or one string for every language
 *     "body": { "en": "…" },
 *     "start": "2026-12-31T00:00:00+05:30",        // optional window
 *     "end": "2027-01-07T00:00:00+05:30",
 *     "show": ["popup", "notification"],           // default ["popup"]
 *     "notifyAt": "2027-01-01T00:00:00+05:30",     // optional; without it the notification goes out when seen
 *     "action": { "label": { "en": "See budgets" }, "url": "/budgets" },   // an app route or an https link
 *     "when": { "minVersion": "2.7.1", "maxVersion": "2.9.0", "builds": ["github", "play"],
 *               "languages": ["en", "ta"], "traky": true, "minDaysSinceInstall": 0, "maxDaysSinceInstall": 30 }
 *   }]
 * }
 */

export type LocalText = string | Partial<Record<string, string>>;

export interface AnnouncementCriteria {
  minVersion?: string;
  maxVersion?: string;
  builds?: ('play' | 'github')[];
  languages?: string[];
  /** Traky (bank SMS or app notifications) on, or off. */
  traky?: boolean;
  minDaysSinceInstall?: number;
  maxDaysSinceInstall?: number;
}

export interface Announcement {
  id: string;
  title: LocalText;
  body: LocalText;
  /** Epoch ms. */
  start?: number;
  end?: number;
  popup: boolean;
  notification: boolean;
  notifyAt?: number;
  action?: { label: LocalText; url: string };
  when: AnnouncementCriteria;
}

export interface AnnouncementContext {
  version: string;
  build: 'play' | 'github';
  language: string;
  traky: boolean;
  /** Null when the install date isn't known. */
  daysSinceInstall: number | null;
}

const isText = (v: unknown): v is LocalText =>
  (typeof v === 'string' && v.trim() !== '') || (!!v && typeof v === 'object' && Object.values(v).some((s) => typeof s === 'string' && s.trim() !== ''));

const time = (v: unknown): number | undefined => {
  const ms = typeof v === 'string' ? Date.parse(v) : NaN;
  return Number.isFinite(ms) ? ms : undefined;
};

const num = (v: unknown): number | undefined => (typeof v === 'number' && Number.isFinite(v) ? v : undefined);

/** The valid announcements in the file's data; anything malformed is left out rather than failing the rest. */
export function parseAnnouncements(data: unknown): Announcement[] {
  const list = Array.isArray(data) ? data : data && typeof data === 'object' ? (data as { announcements?: unknown }).announcements : null;
  if (!Array.isArray(list)) return [];
  const out: Announcement[] = [];
  for (const raw of list) {
    if (!raw || typeof raw !== 'object') continue;
    const a = raw as Record<string, unknown>;
    if (typeof a.id !== 'string' || !a.id.trim() || !isText(a.title) || !isText(a.body)) continue;
    const show = Array.isArray(a.show) ? a.show : ['popup'];
    const action = a.action as { label?: unknown; url?: unknown } | undefined;
    // Only app routes and https pages: nothing from the file can open other apps' intents.
    const url = typeof action?.url === 'string' && (/^\/[\w/-]*$/.test(action.url) || action.url.startsWith('https://')) ? action.url : null;
    const w = (a.when && typeof a.when === 'object' ? a.when : {}) as Record<string, unknown>;
    out.push({
      id: a.id,
      title: a.title,
      body: a.body,
      start: time(a.start),
      end: time(a.end),
      popup: show.includes('popup'),
      notification: show.includes('notification'),
      notifyAt: time(a.notifyAt),
      action: url && isText(action?.label) ? { label: action.label, url } : undefined,
      when: {
        minVersion: typeof w.minVersion === 'string' ? w.minVersion : undefined,
        maxVersion: typeof w.maxVersion === 'string' ? w.maxVersion : undefined,
        builds: Array.isArray(w.builds) ? (w.builds.filter((b) => b === 'play' || b === 'github') as ('play' | 'github')[]) : undefined,
        languages: Array.isArray(w.languages) ? w.languages.filter((l): l is string => typeof l === 'string') : undefined,
        traky: typeof w.traky === 'boolean' ? w.traky : undefined,
        minDaysSinceInstall: num(w.minDaysSinceInstall),
        maxDaysSinceInstall: num(w.maxDaysSinceInstall),
      },
    });
  }
  return out;
}

/** -1, 0 or 1 for dotted versions ("2.7.10" > "2.7.9"). */
export function compareVersions(a: string, b: string): number {
  const pa = a.split('.').map((n) => Number.parseInt(n, 10) || 0);
  const pb = b.split('.').map((n) => Number.parseInt(n, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const d = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (d !== 0) return d < 0 ? -1 : 1;
  }
  return 0;
}

/** Whether `a` is for this phone right now. */
export function announcementMatches(a: Announcement, ctx: AnnouncementContext, now: number): boolean {
  if (a.start !== undefined && now < a.start) return false;
  if (a.end !== undefined && now >= a.end) return false;
  const w = a.when;
  if (w.minVersion && compareVersions(ctx.version, w.minVersion) < 0) return false;
  if (w.maxVersion && compareVersions(ctx.version, w.maxVersion) > 0) return false;
  if (w.builds?.length && !w.builds.includes(ctx.build)) return false;
  if (w.languages?.length && !w.languages.includes(ctx.language)) return false;
  if (w.traky !== undefined && w.traky !== ctx.traky) return false;
  if (w.minDaysSinceInstall !== undefined && (ctx.daysSinceInstall === null || ctx.daysSinceInstall < w.minDaysSinceInstall)) return false;
  if (w.maxDaysSinceInstall !== undefined && (ctx.daysSinceInstall === null || ctx.daysSinceInstall > w.maxDaysSinceInstall)) return false;
  return true;
}

/** The text in `language`, else English, else any. */
export function localText(text: LocalText, language: string): string {
  if (typeof text === 'string') return text;
  return text[language] ?? text.en ?? Object.values(text).find((s) => typeof s === 'string') ?? '';
}
