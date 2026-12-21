import { Share } from 'react-native';

import { t } from '@/i18n';
import { track } from '@/lib/analytics';
import { PLAY_STORE_URL, WEB_APP_URL } from '@/lib/distribution';

export { WEB_APP_HOST, WEB_APP_URL } from '@/lib/distribution';

/** Opens the share sheet with a short pitch and the Android and web links (Google Play, from either build). */
export async function shareApp(from: 'settings' | 'shortcut') {
  const pitch = t('I track my spending with SpendTrak: no login, no ads, and my data stays on my phone.');
  const message = `${pitch}\n\nAndroid: ${PLAY_STORE_URL}\nWeb: ${WEB_APP_URL}`;
  const result = await Share.share({ message }, { dialogTitle: t('Share SpendTrak') });
  if (result.action === Share.sharedAction) track('app_shared', { from });
}
