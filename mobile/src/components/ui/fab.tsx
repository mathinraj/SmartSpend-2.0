import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { Icon, type IconName } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { BottomTabInset, MaxContentWidth, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export interface FabProps {
  onPress: () => void;
  accessibilityLabel: string;
  icon?: IconName;
  /** Text next to the icon, turning the round button into a wider pill, e.g. for new users. */
  label?: string;
}

/** Floating action button for tab screens; positioned clear of the tab bar. */
export function Fab({ onPress, accessibilityLabel, icon = 'add', label }: FabProps) {
  const colors = useTheme();
  const { width } = useWindowDimensions();

  return (
    <View
      style={[
        styles.container,
        {
          // On wide screens, line up with the right edge of the centered content.
          right: Math.max(0, (width - MaxContentWidth) / 2) + Spacing.lg,
          bottom: BottomTabInset + Spacing.lg,
          backgroundColor: colors.primary,
          boxShadow: '0 6px 16px rgba(108, 92, 231, 0.35)',
        },
      ]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        onPress={onPress}
        android_ripple={{ color: 'rgba(255, 255, 255, 0.3)' }}
        style={[styles.button, label ? styles.extended : null]}>
        <Icon name={icon} size={28} color={colors.onPrimary} />
        {label ? (
          <Text variant="bodyStrong" tone="onPrimary">
            {label}
          </Text>
        ) : null}
      </Pressable>
    </View>
  );
}

/** Bottom padding for scrollable content on screens that show a `Fab`, so the last row isn't covered. */
export const FAB_CLEARANCE = 56 + Spacing.lg;

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    borderRadius: Radius.lg,
    borderCurve: 'continuous',
    overflow: 'hidden',
  },
  button: {
    width: 56,
    height: 56,
    alignItems: 'center',
    justifyContent: 'center',
  },
  extended: {
    width: 'auto',
    flexDirection: 'row',
    gap: Spacing.sm,
    paddingLeft: Spacing.md,
    paddingRight: Spacing.lg,
  },
});
