import { useState } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useT } from '@/i18n';

export const PIN_LENGTH = 4;

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'bio', '0', 'back'] as const;

export interface PinPadProps {
  title: string;
  subtitle?: string;
  error?: string | null;
  /** Called with the full PIN; the pad clears itself afterwards. */
  onComplete: (pin: string) => void;
  /** Shows a fingerprint key in the bottom-left corner. */
  onBiometric?: () => void;
}

export function PinPad({ title, subtitle, error, onComplete, onBiometric }: PinPadProps) {
  const colors = useTheme();
  const t = useT();
  const [pin, setPin] = useState('');

  function press(key: (typeof KEYS)[number]) {
    if (key === 'bio') {
      onBiometric?.();
      return;
    }
    if (key === 'back') {
      setPin((p) => p.slice(0, -1));
      return;
    }
    const next = pin + key;
    if (next.length < PIN_LENGTH) {
      setPin(next);
      return;
    }
    setPin('');
    onComplete(next);
  }

  // A phone in landscape is too short for the keypad under the title, so they go side by side.
  const { width, height } = useWindowDimensions();
  const sideways = width > height && height < 560;
  const keySize = sideways ? 60 : KEY_SIZE;
  const keyStyle = { width: keySize, height: keySize };

  return (
    <View style={sideways ? styles.sideways : styles.container}>
      <View style={styles.container}>
        <View style={styles.header}>
          <Text variant="title" style={styles.center}>
            {title}
          </Text>
          {subtitle ? (
            <Text tone="secondary" style={styles.center}>
              {subtitle}
            </Text>
          ) : null}
        </View>

        <View style={styles.dots} accessibilityLabel={t('{entered} of {total} digits entered', { entered: pin.length, total: PIN_LENGTH })}>
          {Array.from({ length: PIN_LENGTH }, (_, i) => (
            <View
              key={i}
              style={[
                styles.dot,
                { borderColor: error ? colors.danger : colors.primary },
                i < pin.length && { backgroundColor: error ? colors.danger : colors.primary },
              ]}
            />
          ))}
        </View>
        <Text variant="bodyStrong" tone="danger" style={[styles.center, styles.error]}>
          {error ?? ' '}
        </Text>
      </View>

      <View style={[styles.grid, { width: keySize * 3 + Spacing.xl * 2 }, sideways && { rowGap: Spacing.sm }]}>
        {KEYS.map((key) => {
          if (key === 'bio' && !onBiometric) return <View key={key} style={[styles.key, keyStyle]} />;
          return (
            <View key={key} style={[styles.keyClip, key !== 'bio' && key !== 'back' && { backgroundColor: colors.card }]}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={key === 'back' ? t('Delete') : key === 'bio' ? t('Use fingerprint') : key}
                onPress={() => press(key)}
                android_ripple={{ color: colors.border }}
                style={[styles.key, keyStyle]}>
                {key === 'back' ? (
                  <Icon name="backspace" size={26} color={colors.textSecondary} />
                ) : key === 'bio' ? (
                  <Icon name="fingerprint" size={30} color={colors.primary} />
                ) : (
                  <Text style={[styles.digit, { color: colors.text }]}>{key}</Text>
                )}
              </Pressable>
            </View>
          );
        })}
      </View>
    </View>
  );
}

const KEY_SIZE = 72;

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    gap: Spacing.lg,
  },
  sideways: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.xxl * 2,
  },
  header: {
    gap: Spacing.xs,
    paddingHorizontal: Spacing.xl,
  },
  center: {
    textAlign: 'center',
  },
  dots: {
    flexDirection: 'row',
    gap: Spacing.lg,
    marginTop: Spacing.md,
  },
  dot: {
    width: 16,
    height: 16,
    borderRadius: Radius.pill,
    borderWidth: 2,
  },
  error: {
    minHeight: 21,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.xl,
    rowGap: Spacing.lg,
  },
  keyClip: {
    borderRadius: Radius.pill,
    overflow: 'hidden',
  },
  key: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  digit: {
    fontSize: 28,
    lineHeight: 34,
    fontWeight: '500',
  },
});
