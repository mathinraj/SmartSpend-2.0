/**
 * The Android app is on Google Play. The signed APK (same signing key) downloads in one click through
 * /download/android, which redirects to the latest release; the site never links to the repository.
 */
export const ANDROID_PLAY_URL = 'https://play.google.com/store/apps/details?id=com.mathinraj.spendtrak';
export const ANDROID_APK_URL = '/download/android';
export const ANDROID_APK_UNIVERSAL_URL = '/download/android?variant=universal';
export const ANDROID_REQUIREMENTS = 'Free · Android 7.0 or newer';
/** next/image quality for the app screenshots: indistinguishable from 75 at their size, ~30% smaller. Listed in next.config `qualities`. */
export const SHOT_QUALITY = 60;

export const ANDROID_HIGHLIGHTS = [
  { icon: 'fa-solid fa-arrows-rotate', text: 'Syncs automatically with this web app through your Google Drive' },
  { icon: 'fa-solid fa-fingerprint', text: 'Fingerprint, face, PIN or password lock' },
  { icon: 'fa-solid fa-bell', text: 'Reminders and bill alerts as real phone notifications' },
  { icon: 'fa-solid fa-plane-slash', text: 'A native app that works fully offline' },
];

export const ANDROID_FEATURES = [
  { icon: '☁️', title: 'Automatic Google Drive sync', desc: 'Every change is saved to your own Google Drive within seconds and shows up here on the web, and the other way round. Prefer control? Switch to manual backup.' },
  { icon: '🔐', title: 'Real app lock', desc: 'Unlock with your fingerprint or face, or a PIN or password. Balances can stay hidden until you peek.' },
  { icon: '🔔', title: 'Notifications that work', desc: 'Daily, weekly or repeating reminders with Do Not Disturb hours, plus alerts before planned payments are due.' },
  { icon: '📊', title: 'Every web feature', desc: 'Accounts, analytics, splits, planned payments, categories with any emoji, calendar view and running balances — all there.' },
  { icon: '📤', title: 'Export to your phone', desc: 'Save data backups, Excel, PDF or CSV straight to Downloads/spendtrak-backup, or share them to any app.' },
  { icon: '🕘', title: 'Restore earlier versions', desc: 'Daily copies of the last 7 days are kept in your Drive, so a mistake is always one tap from undone.' },
];

export const ANDROID_INSTALL_STEPS = [
  { title: 'Open Google Play', desc: 'Tap "Get it on Google Play" on this page, or search for SpendTrak in the Play Store on your phone.' },
  { title: 'Install it', desc: 'Tap Install. Updates then arrive through Google Play, like any other app.' },
  { title: 'Bring your data', desc: 'In the app, open Settings → Google Drive and sign in with the same Google account you use here.' },
  { title: 'Prefer an APK?', desc: 'Download it directly from this page. It uses the same signing key as the Google Play version, so one can update the other and your data stays.' },
];
