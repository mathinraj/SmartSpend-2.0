import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { Card } from '@/components/ui/card';
import { Text, type TextTone } from '@/components/ui/text';
import { Spacing } from '@/constants/theme';

export function StatCard({
  label,
  value,
  tone = 'default',
  hint,
  hintTone = 'secondary',
}: {
  label: string;
  value: string;
  tone?: TextTone;
  /** A short line under the value, e.g. the change since last month. */
  hint?: string;
  hintTone?: TextTone;
}) {
  return (
    <Card style={styles.stat}>
      <Text variant="label" tone="secondary" numberOfLines={1}>
        {label}
      </Text>
      <Text variant="bodyStrong" tone={tone} numeric numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
      {hint ? (
        <Text variant="caption" tone={hintTone} numberOfLines={1}>
          {hint}
        </Text>
      ) : null}
    </Card>
  );
}

/** Equal-width stat cards in one row. */
export function StatRow({ children }: { children: ReactNode }) {
  return <View style={styles.row}>{children}</View>;
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  stat: {
    flex: 1,
    padding: Spacing.md,
    gap: Spacing.xs,
  },
});
