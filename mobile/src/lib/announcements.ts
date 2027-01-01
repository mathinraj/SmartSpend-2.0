import { File, Paths } from 'expo-file-system';
import type { Href } from 'expo-router';
import { useSyncExternalStore } from 'react';
import { Linking } from 'react-native';

import { currentLanguage } from '@/i18n';
import {
  announcementMatches,
  localText,
  parseAnnouncements,
  type Announcement,
  type AnnouncementContext,
} from '@/lib/announcements-core';
import { PLAY_BUILD } from '@/lib/distribution';
import { router } from '@/lib/router';
import { autoCaptureOn } from '@/lib/sms/scan';
import { APP_VERSION } from '@/lib/updates';
import type { Settings } from '@/types/models';

/** Edited by committing to GitHub; the format is described in `announcements-core.ts`. Nothing is sent with the request. */
export const ANNOUNCEMENTS_URL = 'https://raw.githubusercontent.com/mathinraj/mathinraj/refs/heads/main/promotions/announcements.json';
const FETCH_INTERVAL = 6 * 60 * 60 * 1000;
const DAY = 24 * 60 * 60 * 1000;

/** The last copy of the file plus what this phone has already shown. A plain file: per phone, never synced or backed up. */
interface State {
  fetchedAt: number;
  items: Announcement[];
  seen: string[];
  notified: string[];
}

export interface ShownAnnouncement {
  id: string;
  title: string;
  body: string;
  action?: { label: string; url: string };
  popup: boolean;
  notification: boolean;
  notifyAt?: number;
}

const stateFile = () => new File(Paths.document, 'announcements.json');
let state: State | null = null;
let version = 0;
const listeners = new Set<() => void>();

function load(): State {
  if (state) return state;
  try {
    const file = stateFile();
    if (file.exists) state = JSON.parse(file.textSync()) as State;
  } catch {
    // A broken file just fetches again and may repeat an announcement.
  }
  state = { fetchedAt: 0, items: [], seen: [], notified: [], ...state };
  return state;
}

function save(next: State, changedList = false) {
  state = next;
  try {
    const file = stateFile();
    if (!file.exists) file.create();
    file.writeSync(JSON.stringify(next));
  } catch {
    // Kept in memory for this session.
  }
  if (changedList) {
    version++;
    listeners.forEach((l) => l());
  }
}

/** Changes when a new copy of the list arrives, so scheduled notifications can follow it. */
export function useAnnouncementsVersion(): number {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => version
  );
}

/** Downloads the list at most every few hours. Offline or a bad file keeps the last good copy. */
export async function refreshAnnouncements(): Promise<void> {
  const current = load();
  if (Date.now() - current.fetchedAt < FETCH_INTERVAL) return;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15_000);
  try {
    const response = await fetch(ANNOUNCEMENTS_URL, { signal: controller.signal, headers: { 'Cache-Control': 'no-cache' } });
    if (!response.ok) return;
    let data: unknown = null;
    try {
      data = JSON.parse(await response.text());
    } catch {
      // Not JSON (still being edited): treat as empty.
    }
    const items = parseAnnouncements(data);
    const changed = JSON.stringify(items) !== JSON.stringify(current.items);
    save({ ...current, fetchedAt: Date.now(), items }, changed);
  } catch {
    // Offline; try again next time.
  } finally {
    clearTimeout(timer);
  }
}

function context(settings: Settings): AnnouncementContext {
  const since = settings.onboardedAt ? Date.parse(settings.onboardedAt) : NaN;
  return {
    version: APP_VERSION,
    build: PLAY_BUILD ? 'play' : 'github',
    language: currentLanguage(),
    traky: autoCaptureOn(settings),
    daysSinceInstall: Number.isFinite(since) ? Math.floor((Date.now() - since) / DAY) : null,
  };
}

/** The cached announcements meant for this phone right now, in its language. */
export function activeAnnouncements(settings: Settings): ShownAnnouncement[] {
  const ctx = context(settings);
  const now = Date.now();
  return load()
    .items.filter((a) => announcementMatches(a, ctx, now))
    .map((a) => ({
      id: a.id,
      title: localText(a.title, ctx.language),
      body: localText(a.body, ctx.language),
      action: a.action && { label: localText(a.action.label, ctx.language), url: a.action.url },
      popup: a.popup,
      notification: a.notification,
      notifyAt: a.notifyAt,
    }));
}

export const wasSeen = (id: string) => load().seen.includes(id);
export const wasNotified = (id: string) => load().notified.includes(id);
export const markSeen = (id: string) => save({ ...load(), seen: [...load().seen, id] });
export const markNotified = (id: string) => save({ ...load(), notified: [...load().notified, id] });

/** Opens an announcement's button or notification: an app route, or an https page in the browser. */
export function openAnnouncementLink(url: string) {
  if (url.startsWith('https://')) Linking.openURL(url).catch(() => {});
  else if (url.startsWith('/')) router.push(url as Href);
}
