import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Text } from '@/components/ui/text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useT } from '@/i18n';

export interface BulkPickerOption {
  id: string;
  label: string;
  emoji: string;
}

export interface BulkPickerProps {
  title: string;
  subtitle: string;
  options: BulkPickerOption[];
  onPick: (id: string) => void;
  onClose: () => void;
}

/** A bottom sheet for picking one account or category for all the selected bank messages. */
export function BulkPicker({ title, subtitle, options, onPick, onClose }: BulkPickerProps) {
  const colors = useTheme();
  const t = useT();
  const insets = useSafeAreaInsets();
  return (
    <Modal transparent visible animationType="slide" statusBarTranslucent navigationBarTranslucent onRequestClose={onClose}>
      <View style={styles.root}>
        <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel={t('Close')} />
        <View style={[styles.sheet, { backgroundColor: colors.card, paddingBottom: insets.bottom + Spacing.md }]}>
          <View style={[styles.grab, { backgroundColor: colors.border }]} />
          <View style={styles.header}>
            <View style={styles.flex}>
              <Text variant="heading">{title}</Text>
              <Text variant="caption" tone="secondary">
                {subtitle}
              </Text>
            </View>
            <Pressable accessibilityRole="button" onPress={onClose} hitSlop={12}>
              <Text variant="bodyStrong" tone="primary">
                {t('Cancel')}
              </Text>
            </Pressable>
          </View>
          <ScrollView contentContainerStyle={styles.list}>
            {options.map((o, i) => (
              <Pressable
                key={o.id}
                accessibilityRole="button"
                onPress={() => onPick(o.id)}
                android_ripple={{ color: colors.border }}
                style={[styles.option, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border }]}>
                <Text style={styles.emoji}>{o.emoji}</Text>
                <Text variant="bodyStrong" style={styles.flex} numberOfLines={1}>
                  {o.label}
                </Text>
              </Pressable>
            ))}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(20, 16, 60, 0.35)',
  },
  sheet: {
    maxHeight: '70%',
    borderTopLeftRadius: Radius.xl,
    borderTopRightRadius: Radius.xl,
    borderCurve: 'continuous',
    paddingTop: Spacing.sm,
  },
  grab: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: 2,
    marginBottom: Spacing.sm,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.md,
  },
  flex: {
    flex: 1,
  },
  list: {
    paddingHorizontal: Spacing.lg,
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    minHeight: 52,
  },
  emoji: {
    fontSize: 22,
    lineHeight: 28,
    width: 32,
    textAlign: 'center',
  },
});
