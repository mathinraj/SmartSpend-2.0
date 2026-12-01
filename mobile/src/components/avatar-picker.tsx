import { Pressable, StyleSheet, View } from 'react-native';
import { SvgXml } from 'react-native-svg';

import { AVATARS } from '@/constants/avatars';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useT } from '@/i18n';

export interface AvatarPickerProps {
  selected: string | null;
  onSelect: (id: string) => void;
  /** Avatar diameter; the grid wraps to fit. */
  size?: number;
}

/** A wrapping grid of the built-in avatars; the selected one gets a ring. */
export function AvatarPicker({ selected, onSelect, size = 64 }: AvatarPickerProps) {
  const colors = useTheme();
  const t = useT();
  return (
    <View style={styles.grid} accessibilityRole="radiogroup">
      {AVATARS.map((a, i) => {
        const on = a.id === selected;
        return (
          <Pressable
            key={a.id}
            accessibilityRole="radio"
            accessibilityState={{ selected: on }}
            accessibilityLabel={t('Avatar {number}', { number: i + 1 })}
            onPress={() => onSelect(a.id)}
            style={({ pressed }) => [
              styles.option,
              { width: size + 10, height: size + 10, borderRadius: (size + 10) / 2, borderColor: on ? colors.primary : 'transparent' },
              pressed && styles.pressed,
            ]}>
            <View style={{ width: size, height: size, borderRadius: size / 2, overflow: 'hidden' }}>
              <SvgXml xml={a.xml} width={size} height={size} />
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: Spacing.sm,
  },
  option: {
    borderWidth: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    opacity: 0.7,
  },
});
