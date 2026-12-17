import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Card } from '@/components/ui/card';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export interface ExpandableProps {
  title: string;
  subtitle?: string;
  /** Shown before the title, usually the current choice. */
  leading?: ReactNode;
  open: boolean;
  onToggle: () => void;
  children: ReactNode;
}

/** A one-line row that opens to show its choices below it, so long pickers don't fill the screen. */
export function Expandable({ title, subtitle, leading, open, onToggle, children }: ExpandableProps) {
  const colors = useTheme();
  return (
    <Card flush>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        onPress={onToggle}
        android_ripple={{ color: colors.border }}
        style={styles.row}>
        {leading}
        <View style={styles.text}>
          <Text variant="bodyStrong">{title}</Text>
          {subtitle ? (
            <Text variant="caption" tone="secondary" numberOfLines={1}>
              {subtitle}
            </Text>
          ) : null}
        </View>
        <Icon name={open ? 'chevronUp' : 'chevronDown'} size={22} color={colors.textSecondary} />
      </Pressable>
      {open ? <View style={[styles.body, { borderTopColor: colors.border }]}>{children}</View> : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    minHeight: 56,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
  },
  text: {
    flex: 1,
  },
  body: {
    borderTopWidth: StyleSheet.hairlineWidth,
    padding: Spacing.lg,
    gap: Spacing.md,
  },
});
