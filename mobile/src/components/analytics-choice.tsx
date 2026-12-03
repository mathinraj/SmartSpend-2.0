import { StyleSheet } from 'react-native';

import { Card } from '@/components/ui/card';
import { Text } from '@/components/ui/text';
import { Spacing } from '@/constants/theme';
import { useT } from '@/i18n';

/**
 * Tells the user that anonymous usage is shared and where to turn it off. Shown only on the welcome
 * screen, where "Get started" acknowledges it; nothing is sent until then.
 */
export function AnalyticsChoice() {
  const t = useT();
  return (
    <Card style={styles.card}>
      <Text variant="bodyStrong">{t('Help improve SpendTrak')}</Text>
      <Text variant="caption" tone="secondary">
        {t(
          'SpendTrak shares anonymous usage and crash reports, like which features get used. Never amounts, names, notes or messages. You can turn this off anytime in Settings → Experimental features.'
        )}
      </Text>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: Spacing.sm,
  },
});
