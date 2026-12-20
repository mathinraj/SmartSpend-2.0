import { useState } from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';
import { SvgXml } from 'react-native-svg';

import { Chip, ChipRow } from '@/components/ui/chip';
import { Icon } from '@/components/ui/icon';
import { AVATARS } from '@/constants/avatars';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { tKey, useT } from '@/i18n';

export interface AvatarPickerProps {
  selected: string | null;
  onSelect: (id: string) => void;
  /** Avatar diameter; the grid wraps to fit. */
  size?: number;
  /** Adds a "+" tile after the avatars for the user's own photo. */
  onAddPhoto?: () => void;
  /** The photo chosen with the "+" tile, shown in it once picked. */
  photoUri?: string | null;
  /** Whether that photo is the current choice (it gets the ring). */
  photoSelected?: boolean;
  /** Disables the "+" tile while a photo is being prepared. */
  photoBusy?: boolean;
}

/** Avatar groups by ID prefix (`face-3` is in `face`), in the order the chips show them. */
const GROUPS = [
  { id: 'all', label: tKey('All') },
  { id: 'person', label: tKey('People') },
  { id: 'face', label: tKey('Faces') },
  { id: 'doodle', label: tKey('Doodles') },
  { id: 'smile', label: tKey('Smiles') },
  { id: 'pixel', label: tKey('Pixel') },
] as const;

/** A wrapping grid of the built-in avatars, optionally ending with a "+" tile for a photo; the choice gets a ring. */
export function AvatarPicker({ selected, onSelect, size = 64, onAddPhoto, photoUri, photoSelected, photoBusy }: AvatarPickerProps) {
  const colors = useTheme();
  const t = useT();
  const ring = (on: boolean) => ({
    width: size + 10,
    height: size + 10,
    borderRadius: (size + 10) / 2,
    borderColor: on ? colors.primary : 'transparent',
  });
  const circle = { width: size, height: size, borderRadius: size / 2, overflow: 'hidden' as const };
  const [group, setGroup] = useState<(typeof GROUPS)[number]['id']>('all');
  return (
    <View style={styles.root}>
      <ChipRow>
        {GROUPS.map((g) => (
          <Chip key={g.id} label={t(g.label)} size="small" selected={g.id === group} onPress={() => setGroup(g.id)} />
        ))}
      </ChipRow>
      <View style={styles.grid} accessibilityRole="radiogroup">
        {AVATARS.map((a, i) => {
          if (group !== 'all' && !a.id.startsWith(`${group}-`)) return null;
          const on = !photoSelected && a.id === selected;
          return (
            <Pressable
              key={a.id}
              accessibilityRole="radio"
              accessibilityState={{ selected: on }}
              accessibilityLabel={t('Avatar {number}', { number: i + 1 })}
              onPress={() => onSelect(a.id)}
              style={({ pressed }) => [styles.option, ring(on), pressed && styles.pressed]}>
              <View style={circle}>
                <SvgXml xml={a.xml} width={size} height={size} />
              </View>
            </Pressable>
          );
        })}
        {onAddPhoto ? (
          <Pressable
            accessibilityRole="radio"
            accessibilityState={{
              selected: !!photoSelected,
              disabled: photoBusy,
            }}
            accessibilityLabel={photoUri ? t('Your photo') : t('Add your own photo')}
            disabled={photoBusy}
            onPress={onAddPhoto}
            style={({ pressed }) => [styles.option, ring(!!photoSelected), (pressed || photoBusy) && styles.pressed]}>
            {photoUri ? (
              <Image source={{ uri: photoUri }} style={circle} accessibilityIgnoresInvertColors />
            ) : (
              <View
                style={[
                  circle,
                  styles.add,
                  {
                    borderColor: colors.primary,
                    backgroundColor: `${colors.primary}14`,
                  },
                ]}>
                <Icon name="add" size={size * 0.42} color={colors.primary} />
              </View>
            )}
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    gap: Spacing.md,
  },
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
  add: {
    borderWidth: 2,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
