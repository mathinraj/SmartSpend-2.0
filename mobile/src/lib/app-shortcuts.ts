import * as QuickActions from 'expo-quick-actions';
import { type Href } from 'expo-router';
import { useEffect } from 'react';
import { Platform } from 'react-native';

import { useSettings } from '@/hooks/use-settings';
import { useT } from '@/i18n';
import { track } from '@/lib/analytics';
import { shareApp } from '@/lib/share-app';
import { autoCaptureOn, smsImportAvailable } from '@/lib/sms/scan';
import { router } from '@/lib/router';

const SHARE_ID = 'share';

/**
 * The shortcuts shown when the launcher icon is long-pressed (their icons come from
 * plugins/with-shortcut-icons.js). Kept in the app's language, with "Review bank SMS" while SMS import
 * is on. Use inside a nested layout: handling one navigates.
 */
export function useAppShortcuts() {
  const t = useT();
  const settings = useSettings();
  const smsOn = smsImportAvailable && !!settings && autoCaptureOn(settings);

  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const items: QuickActions.Action[] = [
      { id: 'add_expense', title: t('Add expense'), icon: 'shortcut_add', params: { href: '/transaction/new?type=expense' } },
      { id: 'add_income', title: t('Add income'), icon: 'shortcut_income', params: { href: '/transaction/new?type=income' } },
      smsOn
        ? { id: 'review_sms', title: t('Review bank SMS'), icon: 'shortcut_sms', params: { href: '/sms' } }
        : { id: 'analytics', title: t('Analytics'), icon: 'shortcut_analytics', params: { href: '/analytics' } },
      { id: SHARE_ID, title: t('Share SpendTrak'), icon: 'shortcut_share' },
    ];
    QuickActions.setItems(items).catch((error) => console.warn('Could not set app shortcuts', error));
  }, [t, smsOn]);

  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const handle = (action: QuickActions.Action) => {
      track('app_shortcut_used', { shortcut: action.id });
      if (action.id === SHARE_ID) {
        void shareApp('shortcut');
        return;
      }
      const href = action.params?.href;
      // Deferred so a cold start's first screen has mounted before navigating.
      if (typeof href === 'string') setTimeout(() => router.navigate(href as Href));
    };
    if (QuickActions.initial) handle(QuickActions.initial);
    const subscription = QuickActions.addListener(handle);
    return () => subscription.remove();
  }, []);
}
