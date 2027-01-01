import { requireOptionalNativeModule } from 'expo';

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
  installedApps(packages: string[]): string[];
  fetchActive(packages: string[]): KeptNotification[] | null;
}

/** The local module in `modules/notification-reader` (Android only); null on iOS, web, and builds without it. */
export const NotificationReader = requireOptionalNativeModule<NotificationReaderModule>('NotificationReader');

/**
 * `adb shell cmd notification post -t '<title>' <package> '<text>'` posts as the shell. Allowed from
 * Developer options, the tag (here a package name) stands in for that app.
 */
export const ADB_TEST_PACKAGE = 'com.android.shell';
