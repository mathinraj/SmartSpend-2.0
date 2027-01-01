import { requireOptionalNativeModule } from 'expo';

import { CAPTURE_APPS } from '@/lib/sms/notification-parser';

/** One notification kept by the native listener. */
export interface KeptNotification {
  pkg: string;
  title: string;
  text: string;
  bigText: string;
  /** Epoch milliseconds. */
  postedAt: number;
}

interface NotificationReaderModule {
  hasAccess(): boolean;
  openAccessSettings(): boolean;
  configure(enabled: boolean, packages: string[]): void;
  readQueue(): KeptNotification[];
  clearQueue(): void;
}

/** The local module in `modules/notification-reader` (Android only); null on iOS, web, and builds without it. */
export const NotificationReader = requireOptionalNativeModule<NotificationReaderModule>('NotificationReader');

/**
 * Apps whose notifications can be recorded from Developer options: the ones SpendTrak reads, plus ones
 * still waiting for samples (package names to confirm on real phones).
 */
export const RECORD_APPS: { pkg: string; label: string }[] = [
  ...CAPTURE_APPS.map(({ pkg, label }) => ({ pkg, label })),
  { pkg: 'com.phonepe.app', label: 'PhonePe' },
  { pkg: 'in.org.npci.upiapp', label: 'BHIM' },
  { pkg: 'com.dreamplug.androidapp', label: 'CRED' },
  { pkg: 'com.csam.icici.bank.imobile', label: 'ICICI iMobile' },
  { pkg: 'com.axis.mobile', label: 'Axis Mobile' },
  { pkg: 'com.snapwork.hdfc', label: 'HDFC Bank' },
  { pkg: 'com.sbi.lotusintouch', label: 'YONO SBI' },
  // `adb shell cmd notification post` posts as the shell; only debug builds may listen to it.
  ...(__DEV__ ? [{ pkg: 'com.android.shell', label: 'adb (debug)' }] : []),
];
