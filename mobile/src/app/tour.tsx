import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { FeatureTour } from '@/components/feature-tour';
import { useTheme } from '@/hooks/use-theme';
import { useT } from '@/i18n';
import { router } from '@/lib/router';

/** The onboarding feature tour, opened again from Settings → About. */
export default function TourScreen() {
  const colors = useTheme();
  const insets = useSafeAreaInsets();
  const t = useT();
  return (
    <View style={{ flex: 1, backgroundColor: colors.background, paddingBottom: insets.bottom }}>
      <FeatureTour from="settings" doneLabel={t('Done')} onDone={() => router.back()} />
    </View>
  );
}
