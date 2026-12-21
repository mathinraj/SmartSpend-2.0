import { Linking } from 'react-native';

import { t } from '@/i18n';
import { showDialog } from '@/lib/dialog';
import { APK_DOWNLOAD_URL, CHANGELOG_URL } from '@/lib/distribution';
import { APP_VERSION, checkForUpdates, type UpdateInfo } from '@/lib/updates';

/** Opens the link in the browser, which downloads the APK; Android then offers to install it over this version. */
export function downloadUpdate(update: UpdateInfo) {
  void Linking.openURL(update.apk?.url ?? APK_DOWNLOAD_URL);
}

export function showUpdateDialog(update: UpdateInfo) {
  showDialog(
    t('SpendTrak {version} is available', { version: update.version }),
    [
      update.note,
      t('You have version {version}. The download opens in your browser; tap it when it finishes to install. Your data stays.', {
        version: APP_VERSION,
      }),
    ]
      .filter(Boolean)
      .join('\n\n'),
    [
      { text: t('Later'), style: 'cancel' },
      { text: update.apk ? t('Download ({size} MB)', { size: update.apk.sizeMb }) : t('Download'), onPress: () => downloadUpdate(update) },
      { text: t("What's new"), onPress: () => void Linking.openURL(CHANGELOG_URL) },
    ],
    { icon: 'systemUpdate' }
  );
}

/** The Check for updates button: checks now and says what it found. */
export async function checkForUpdatesWithDialog() {
  const result = await checkForUpdates({ force: true });
  if (result.phase === 'available') showUpdateDialog(result.update);
  else if (result.phase === 'current') {
    showDialog(t("You're up to date"), t('SpendTrak {version} is the latest version.', { version: APP_VERSION }), undefined, { icon: 'check' });
  } else if (result.phase === 'error') {
    showDialog(t("Couldn't check for updates"), `${result.message} ${t('Check your connection and try again.')}`, [
      { text: t('Close'), style: 'cancel' },
      { text: t('Download'), onPress: () => void Linking.openURL(APK_DOWNLOAD_URL) },
    ]);
  }
}
