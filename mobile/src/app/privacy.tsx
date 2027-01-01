import { Linking } from 'react-native';

import { Card } from '@/components/ui/card';
import { Icon } from '@/components/ui/icon';
import { ListRow } from '@/components/ui/list-row';
import { Screen } from '@/components/ui/screen';
import { SectionHeader } from '@/components/ui/section-header';
import { SwitchRow } from '@/components/ui/switch-row';
import { Text } from '@/components/ui/text';
import { useTheme } from '@/hooks/use-theme';
import { useT } from '@/i18n';
import { analyticsAvailable, analyticsIdentity, setAnalyticsConsent, useAnalyticsChoice } from '@/lib/analytics';
import { WEB_APP_URL } from '@/lib/share-app';

/** Settings → Privacy: usage and crash report sharing, and the privacy policy. */
export default function PrivacyScreen() {
  const colors = useTheme();
  const t = useT();
  const analytics = useAnalyticsChoice();

  return (
    <Screen variant="stack">
      <Text tone="secondary">
        {t('Your accounts and transactions stay on this phone. They leave it only if you back them up to your own Google Drive.')}
      </Text>
      {analyticsAvailable ? (
        <>
          <SectionHeader title={t('Help improve SpendTrak')} />
          <Card flush>
            <SwitchRow
              leading={<Icon name="chart" color={colors.primary} />}
              title={t('Share usage and crash reports')}
              subtitle={`${t('Which features are used, rough counts, and what went wrong if the app crashes. Never amounts, names, notes or messages.')}${
                analytics === 'granted' ? `\n${t('Anonymous ID: {id}', { id: analyticsIdentity().id })}` : ''
              }`}
              value={analytics === 'granted'}
              onValueChange={(on) => setAnalyticsConsent(on, 'settings')}
            />
          </Card>
        </>
      ) : null}
      <Card flush>
        <ListRow
          leading={<Icon name="openInNew" color={colors.primary} />}
          title={t('Privacy policy')}
          subtitle={t('What SpendTrak stores, what it sends, and to whom')}
          onPress={() => void Linking.openURL(`${WEB_APP_URL}/privacy`)}
        />
      </Card>
    </Screen>
  );
}
