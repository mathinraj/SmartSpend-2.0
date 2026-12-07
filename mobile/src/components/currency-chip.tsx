import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CurrencyList } from '@/components/currency-list';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { getCurrency } from '@/constants/currencies';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useT } from '@/i18n';

/** A small "🇮🇳 INR ▾" button for the currency, shown while a new user may still want to change it. */
export function CurrencyChip({ code, onPress }: { code: string; onPress: () => void }) {
  const colors = useTheme();
  const t = useT();
  const currency = getCurrency(code);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t('Currency: {name}. Change', { name: currency?.name ?? code })}
      onPress={onPress}
      hitSlop={6}
      style={({ pressed }) => [styles.chip, { backgroundColor: colors.card, borderColor: colors.border }, pressed && styles.pressed]}>
      <Text style={styles.flag}>{currency?.flag ?? '💱'}</Text>
      <Text variant="caption" style={styles.code}>
        {code}
      </Text>
      <Icon name="chevronDown" size={16} color={colors.textSecondary} />
    </Pressable>
  );
}

/** The currency list in a sheet, for onboarding, where the Currency screen isn't reachable yet. */
export function CurrencyPickerModal({ selected, onSelect, onClose }: { selected: string; onSelect: (code: string) => void; onClose: () => void }) {
  const colors = useTheme();
  const t = useT();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible animationType="slide" statusBarTranslucent navigationBarTranslucent onRequestClose={onClose}>
      <View style={[styles.sheet, { backgroundColor: colors.background, paddingTop: insets.top }]}>
        <View style={styles.header}>
          <Text variant="heading" style={styles.flexText}>
            {t('Currency')}
          </Text>
          <Pressable accessibilityRole="button" onPress={onClose} hitSlop={12}>
            <Text variant="bodyStrong" tone="primary">
              {t('Done')}
            </Text>
          </Pressable>
        </View>
        <CurrencyList
          style={styles.flexText}
          contentContainerStyle={{ paddingBottom: insets.bottom }}
          selected={selected}
          onSelect={(code) => {
            onSelect(code);
            onClose();
          }}
        />
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingLeft: Spacing.sm,
    paddingRight: Spacing.xs + 2,
    paddingVertical: 4,
    borderRadius: Radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
  },
  flag: {
    fontSize: 16,
    lineHeight: 20,
  },
  code: {
    fontWeight: '700',
  },
  pressed: {
    opacity: 0.7,
  },
  sheet: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
  },
  flexText: {
    flex: 1,
  },
});
