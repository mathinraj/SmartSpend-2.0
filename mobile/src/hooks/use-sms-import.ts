import { useSQLiteContext } from 'expo-sqlite';
import { useEffect } from 'react';
import { AppState } from 'react-native';

import { autoCaptureOn, configureNotificationCapture, configureSmsAlerts, hasSmsPermission, scanSmsInbox, smsImportAvailable } from '@/lib/sms/scan';
import type { Settings } from '@/types/models';

/** Reads new bank messages and app notifications on launch and on returning to the app, while Auto-capture is on. Mount once. */
export function useSmsImport(settings: Settings) {
  const db = useSQLiteContext();
  const sms = smsImportAvailable && settings.smsImportEnabled;
  const capture = smsImportAvailable && settings.notifyCaptureEnabled;
  const enabled = smsImportAvailable && autoCaptureOn(settings);
  const apps = settings.notifyApps.join(',');

  useEffect(() => {
    if (!smsImportAvailable) return;
    configureSmsAlerts(sms && hasSmsPermission(), settings.smsNotify);
  }, [sms, settings.smsNotify]);

  useEffect(() => {
    if (!smsImportAvailable) return;
    configureNotificationCapture(capture, apps ? apps.split(',') : []);
  }, [capture, apps]);

  useEffect(() => {
    if (!enabled) return;
    const scan = () => scanSmsInbox(db).catch((error) => console.warn('SMS scan failed', error));
    void scan();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void scan();
    });
    return () => subscription.remove();
  }, [db, enabled, capture]);
}
