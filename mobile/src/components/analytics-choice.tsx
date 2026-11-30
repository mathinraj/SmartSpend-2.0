import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Text } from '@/components/ui/text';
import { Spacing } from '@/constants/theme';
import { setAnalyticsConsent } from '@/lib/analytics';

/** Asks once whether to share anonymous usage. Both answers carry equal weight. */
export function AnalyticsChoice({ from }: { from: 'onboarding' | 'home' }) {
  return (
    <Card style={styles.card}>
      <Text variant="bodyStrong">Help improve SpendTrak?</Text>
      <Text variant="caption" tone="secondary">
        Share anonymous feature usage, like which screens get used. Never amounts, names, notes or messages. You can
        change this anytime in Settings.
      </Text>
      <View style={styles.buttons}>
        <View style={styles.flex}>
          <Button label="Share" size="small" variant="secondary" onPress={() => setAnalyticsConsent(true, from)} />
        </View>
        <View style={styles.flex}>
          <Button label="Don't share" size="small" variant="secondary" onPress={() => setAnalyticsConsent(false, from)} />
        </View>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: Spacing.sm,
  },
  buttons: {
    flexDirection: 'row',
    gap: Spacing.md,
    marginTop: Spacing.xs,
  },
  flex: {
    flex: 1,
  },
});
