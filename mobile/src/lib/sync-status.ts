import type { IconName } from '@/components/ui/icon';
import type { SyncState } from '@/db/sync';
import type { SyncStatus } from '@/lib/drive-sync';
import { t } from '@/i18n';
import { formatShortDate, toDateKey } from '@/lib/format';

/** "just now", "5 min ago", "today 14:05", or a date and time. */
export function formatSyncTime(iso: string): string {
  const then = new Date(iso);
  const minutes = Math.round((Date.now() - then.getTime()) / 60_000);
  if (minutes < 1) return t('just now');
  if (minutes < 60) return t('{count} min ago', { count: minutes });
  const time = then.toTimeString().slice(0, 5);
  return toDateKey(then) === toDateKey(new Date()) ? t('today {time}', { time }) : `${formatShortDate(toDateKey(then))} ${time}`;
}

/** The sync state in one line, for the Drive screen and the Settings row. */
export function describeSync(state: SyncState, status: SyncStatus): { icon: IconName; title: string; detail: string } {
  const manual = state.mode === 'manual';
  switch (status.phase) {
    case 'syncing':
      return { icon: 'sync', title: manual ? t('Backing up…') : t('Syncing…'), detail: t('Talking to Google Drive') };
    case 'offline':
      return { icon: 'cloudOff', title: t('Waiting for a connection'), detail: status.message ?? '' };
    case 'signin':
      return { icon: 'warning', title: t('Sign in again'), detail: t('Tap to reconnect your Google account') };
    case 'error':
      return { icon: 'warning', title: t('Sync problem'), detail: status.message ?? '' };
    case 'idle':
      return {
        icon: 'cloudDone',
        title: state.lastSyncAt
          ? manual
            ? t('Backed up {time}', { time: formatSyncTime(state.lastSyncAt) })
            : t('Synced {time}', { time: formatSyncTime(state.lastSyncAt) })
          : t('Not synced yet'),
        detail: manual ? t('Manual backup') : t('Syncing automatically'),
      };
  }
}
