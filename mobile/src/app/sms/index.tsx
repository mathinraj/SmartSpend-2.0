import { Stack } from 'expo-router';

import { SmsReviewList } from '@/components/sms/sms-review-list';
import { IconButton } from '@/components/ui/button';
import { useT } from '@/i18n';
import { router } from '@/lib/router';

/** Bank messages waiting to become transactions, opened from Settings and the "new bank transaction" notification. */
export default function SmsReviewScreen() {
  const t = useT();
  return (
    <>
      <Stack.Screen
        options={{
          headerRight: () => <IconButton icon="settings" accessibilityLabel={t('SMS import settings')} onPress={() => router.push('/sms/settings')} />,
        }}
      />
      <SmsReviewList variant="stack" />
    </>
  );
}
