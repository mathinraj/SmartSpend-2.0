import { Pressable, StyleSheet, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { setAnalyticsConsent } from '@/lib/analytics';

/**
 * Tells the user that anonymous usage is shared, with a way out. Nothing is sent until they've seen it:
 * on the welcome screen "Get started" acknowledges it, on Home the close button does.
 */
export function AnalyticsChoice({ from }: { from: 'onboarding' | 'home' }) {
  const colors = useTheme();
  return (
    <Card style={styles.card}>
      <View style={styles.header}>
        <Text variant="bodyStrong" style={styles.flex}>
          Help improve SpendTrak
        </Text>
        {from === 'home' ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="OK, share anonymous usage"
            hitSlop={12}
            onPress={() => setAnalyticsConsent(true, from)}>
            <Icon name="close" size={20} color={colors.textSecondary} />
          </Pressable>
        ) : null}
      </View>
      <Text variant="caption" tone="secondary">
        SpendTrak shares anonymous usage and crash reports, like which features get used. Never amounts, names, notes
        or messages. You can turn this off anytime in Settings.
      </Text>
      <View style={styles.button}>
        <Button label="Don't share" size="small" variant="secondary" onPress={() => setAnalyticsConsent(false, from)} />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: Spacing.sm,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  flex: {
    flex: 1,
  },
  button: {
    alignSelf: 'flex-start',
    marginTop: Spacing.xs,
  },
});
