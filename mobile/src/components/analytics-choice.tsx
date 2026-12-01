import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { Card } from '@/components/ui/card';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useT } from '@/i18n';
import { setAnalyticsConsent } from '@/lib/analytics';

/**
 * Tells the user that anonymous usage is shared and where to turn it off. Nothing is sent until they've
 * seen it: on the welcome screen "Get started" acknowledges it, on Home the close button or the
 * Settings link does.
 */
export function AnalyticsChoice({ from }: { from: 'onboarding' | 'home' }) {
  const colors = useTheme();
  const t = useT();
  return (
    <Card style={styles.card}>
      <View style={styles.header}>
        <Text variant="bodyStrong" style={styles.flex}>
          {t('Help improve SpendTrak')}
        </Text>
        {from === 'home' ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('OK, share anonymous usage')}
            hitSlop={12}
            onPress={() => setAnalyticsConsent(true, from)}>
            <Icon name="close" size={20} color={colors.textSecondary} />
          </Pressable>
        ) : null}
      </View>
      <Text variant="caption" tone="secondary">
        {t(
          'SpendTrak shares anonymous usage and crash reports, like which features get used. Never amounts, names, notes or messages. You can turn this off anytime in Settings.'
        )}
      </Text>
      {from === 'home' ? (
        <Pressable
          accessibilityRole="button"
          hitSlop={8}
          style={styles.link}
          onPress={() => {
            setAnalyticsConsent(true, from);
            router.push('/settings');
          }}>
          <Text variant="caption" tone="primary" style={styles.linkText}>
            {t('Turn off in Settings')}
          </Text>
        </Pressable>
      ) : null}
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
  link: {
    alignSelf: 'flex-start',
  },
  linkText: {
    fontWeight: '700',
  },
});
