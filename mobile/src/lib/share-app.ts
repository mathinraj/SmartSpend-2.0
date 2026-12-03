import { Share } from 'react-native';

import { t } from '@/i18n';
import { track } from '@/lib/analytics';
import { PLAY_BUILD, PLAY_STORE_URL } from '@/lib/distribution';
import { RELEASES_PAGE } from '@/lib/updates';

export const WEB_APP_HOST = 'spendtrak.vercel.app';
export const WEB_APP_URL = `https://${WEB_APP_HOST}`;

/** Opens the share sheet with a short pitch and the Android and web links. */
export async function shareApp(from: 'settings' | 'shortcut') {
  const pitch = t('I track my spending with SpendTrak: no login, no ads, and my data stays on my phone.');
  const message = `${pitch}\n\nAndroid: ${PLAY_BUILD ? PLAY_STORE_URL : RELEASES_PAGE}\nWeb: ${WEB_APP_URL}`;
  const result = await Share.share({ message }, { dialogTitle: t('Share SpendTrak') });
  if (result.action === Share.sharedAction) track('app_shared', { from });
}
