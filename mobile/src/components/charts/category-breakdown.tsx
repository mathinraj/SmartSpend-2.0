import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { DonutChart } from '@/components/charts/donut-chart';
import { Card } from '@/components/ui/card';
import { Text } from '@/components/ui/text';
import { Radius, Spacing } from '@/constants/theme';
import type { CategoryTotal } from '@/db/transactions';
import { useTheme } from '@/hooks/use-theme';
import { translateBuiltIn, useT } from '@/i18n';
import { formatCurrency } from '@/lib/format';

export interface CategoryBreakdownProps {
  categories: CategoryTotal[];
  currency: string;
  /** Caption inside the donut, above the total. */
  centerLabel: string;
  /** The tapped category (`categoryId`, or `none` for uncategorized), highlighted in the donut. */
  selectedKey?: string | null;
  onSelect?: (key: string | null) => void;
}

/**
 * Donut of category shares with a ranked list and bars below. Tapping a slice or a row picks that
 * category, and tapping elsewhere in the card clears it; without `onSelect` the pick is kept here (it only
 * highlights).
 */
export function CategoryBreakdown({ categories, currency, centerLabel, selectedKey: controlledKey, onSelect: controlledSelect }: CategoryBreakdownProps) {
  const colors = useTheme();
  const t = useT();
  const [ownKey, setOwnKey] = useState<string | null>(null);
  const selectedKey = controlledSelect ? controlledKey : ownKey;
  const onSelect = controlledSelect ?? setOwnKey;
  const total = categories.reduce((sum, c) => sum + c.total, 0);
  const largest = categories[0]?.total ?? 0;
  const selected = categories.find((c) => (c.categoryId ?? 'none') === selectedKey);

  return (
    <Card>
      {/* A tap anywhere in the card off the ring and rows clears the pick. */}
      <Pressable accessible={false} disabled={!selectedKey} onPress={() => onSelect(null)} style={styles.card}>
      <View style={styles.donut}>
        <DonutChart
          selectedKey={selectedKey}
          onSelect={onSelect}
          segments={categories.map((c) => ({ key: c.categoryId ?? 'none', value: c.total, color: c.color }))}>
          <Text variant="caption" tone="secondary" numberOfLines={1} style={styles.donutTotal}>
            {selected ? `${selected.icon} ${translateBuiltIn(selected.name)}` : centerLabel}
          </Text>
          <Text variant="heading" numeric numberOfLines={1} adjustsFontSizeToFit style={styles.donutTotal}>
            {formatCurrency(selected ? selected.total : total, currency)}
          </Text>
          {selected && total > 0 ? (
            <Text variant="caption" tone="secondary" numeric numberOfLines={1} style={styles.donutTotal}>
              {t('{percent}% of {total}', { percent: ((selected.total / total) * 100).toFixed(1), total: formatCurrency(total, currency) })}
            </Text>
          ) : null}
        </DonutChart>
      </View>
      {categories.map((c) => {
        const key = c.categoryId ?? 'none';
        const isSelected = key === selectedKey;
        return (
          <Pressable
            key={key}
            accessibilityRole="button"
            accessibilityState={{ selected: isSelected }}
            onPress={() => onSelect(isSelected ? null : key)}
            style={[styles.row, isSelected && { backgroundColor: `${c.color}1F` }, selectedKey && !isSelected && styles.faded]}>
            <View style={styles.label}>
              <Text>{c.icon}</Text>
              <Text variant="bodyStrong" style={styles.flex} numberOfLines={1}>
                {translateBuiltIn(c.name)}
              </Text>
              <Text variant="caption" tone="secondary" numeric>
                {total > 0 ? `${Math.round((c.total / total) * 100)}%` : ''}
              </Text>
              <Text variant="bodyStrong" numeric>
                {formatCurrency(c.total, currency)}
              </Text>
            </View>
            <View style={[styles.track, { backgroundColor: colors.cardMuted }]}>
              <View
                style={[styles.bar, { backgroundColor: c.color, width: `${largest > 0 ? (c.total / largest) * 100 : 0}%` }]}
              />
            </View>
            </Pressable>
        );
      })}
      </Pressable>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: Spacing.lg,
  },
  flex: {
    flex: 1,
  },
  donut: {
    alignItems: 'center',
    paddingVertical: Spacing.sm,
  },
  donutTotal: {
    maxWidth: 130,
  },
  row: {
    gap: Spacing.sm,
    marginHorizontal: -Spacing.sm,
    padding: Spacing.sm,
    borderRadius: Radius.md,
  },
  faded: {
    opacity: 0.55,
  },
  label: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  track: {
    height: 8,
    borderRadius: Radius.pill,
    overflow: 'hidden',
  },
  bar: {
    height: '100%',
    borderRadius: Radius.pill,
  },
});
