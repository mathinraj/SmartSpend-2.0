import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';

import { t } from '@/i18n';
import {
  activeAnnouncements,
  markNotified,
  markSeen,
  openAnnouncementLink,
  refreshAnnouncements,
  wasNotified,
  wasSeen,
} from '@/lib/announcements';
import { showDialog } from '@/lib/dialog';
import { notifyNow } from '@/lib/notifications';
import type { Settings } from '@/types/models';

/**
 * Checks the announcements list shortly after launch and when the app comes back, then shows each matching
 * popup once (one per visit) and sends untimed notifications once. Timed ones are scheduled by `syncReminders`.
 */
export function useAnnouncements(settings: Settings) {
  const latest = useRef(settings);
  useEffect(() => {
    latest.current = settings;
  }, [settings]);

  useEffect(() => {
    const check = async () => {
      await refreshAnnouncements();
      const current = latest.current;
      if (!current.onboarded) return;
      const list = activeAnnouncements(current);
      for (const a of list) {
        // With a popup too, the popup already tells them; a timed one is scheduled instead.
        if (!a.notification || a.notifyAt || wasNotified(a.id)) continue;
        markNotified(a.id);
        if (!a.popup) await notifyNow(a.title, a.body, a.action?.url ?? '', { announcement: true });
      }
      const popup = list.find((a) => a.popup && !wasSeen(a.id));
      if (!popup) return;
      markSeen(popup.id);
      const { action } = popup;
      showDialog(
        popup.title,
        popup.body,
        action
          ? [
              { text: t('Close'), style: 'cancel' },
              { text: action.label, onPress: () => openAnnouncementLink(action.url) },
            ]
          : [{ text: t('OK') }],
        { icon: 'sparkles' }
      );
    };
    const run = () => void check().catch((error) => console.warn('Could not check announcements', error));
    const timer = setTimeout(run, 4_000);
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') run();
    });
    return () => {
      clearTimeout(timer);
      subscription.remove();
    };
  }, []);
}
