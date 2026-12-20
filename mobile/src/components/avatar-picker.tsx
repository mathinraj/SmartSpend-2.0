import { useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { AvatarSvg } from '@/components/avatar-svg';
import { Chip, ChipRow } from '@/components/ui/chip';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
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

/** Avatar groups by ID prefix (`bear-3` is in `bear`), in the order the chips show them. */
const GROUPS = [
  { id: 'all', label: tKey('All') },
  { id: 'person', label: tKey('People') },
  { id: 'smile', label: tKey('Smiles') },
  { id: 'lorelei', label: tKey('Sketches') },
  { id: 'calm', label: tKey('Calm') },
  { id: 'toon', label: tKey('Toons') },
  { id: 'bear', label: tKey('Bears') },
  { id: 'cat', label: tKey('Cats') },
  { id: 'dog', label: tKey('Dogs') },
  { id: 'critter', label: tKey('Critters') },
  { id: 'shape', label: tKey('Shapes') },
  { id: 'line', label: tKey('Lines') },
  { id: 'marble', label: tKey('Marbles') },
  { id: 'bot', label: tKey('Bots') },
  { id: 'letter', label: tKey('Letters') },
] as const;

type GroupId = (typeof GROUPS)[number]['id'];

/** Rows in the grid; it scrolls sideways, so the picker stays short however many avatars there are. */
const ROWS = 3;

const groupOf = (id: string | null): GroupId => GROUPS.find((g) => g.id !== 'all' && id?.startsWith(`${g.id}-`))?.id ?? 'all';

/**
 * The built-in avatars in a three-row grid that scrolls sideways, filtered by group chips, optionally starting
 * with a "+" tile for a photo; the choice gets a ring.
 */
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
  // Opens on the current avatar's group, so the choice is in view.
  const [group, setGroup] = useState<GroupId>(() => groupOf(selected));
  // Each animated avatar is a WebView; dozens at once under "All" make scrolling slow, so only a single group animates.
  const shown = AVATARS.filter((a) => group === 'all' || a.id.startsWith(`${group}-`));
  return (
    <View style={styles.root}>
      <ChipRow>
        {GROUPS.map((g) => (
          <Chip key={g.id} label={t(g.label)} size="small" selected={g.id === group} onPress={() => setGroup(g.id)} />
        ))}
      </ChipRow>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} nestedScrollEnabled>
        <View style={[styles.grid, { height: ROWS * (size + 10) + (ROWS - 1) * Spacing.sm }]} accessibilityRole="radiogroup">
          {onAddPhoto ? (
            <Pressable
              accessibilityRole="radio"
              accessibilityState={{ selected: !!photoSelected, disabled: photoBusy }}
              accessibilityLabel={photoUri ? t('Your photo') : t('Add your own photo')}
              disabled={photoBusy}
              onPress={onAddPhoto}
              style={({ pressed }) => [styles.option, ring(!!photoSelected), (pressed || photoBusy) && styles.pressed]}>
              {photoUri ? (
                <Image source={{ uri: photoUri }} style={circle} accessibilityIgnoresInvertColors />
              ) : (
                <View style={[circle, styles.add, { borderColor: colors.primary, backgroundColor: `${colors.primary}14` }]}>
                  <Icon name="add" size={size * 0.42} color={colors.primary} />
                </View>
              )}
            </Pressable>
          ) : null}
          {shown.map((a) => {
            const on = !photoSelected && a.id === selected;
            return (
              <Pressable
                key={a.id}
                accessibilityRole="radio"
                accessibilityState={{ selected: on }}
                accessibilityLabel={t('Avatar {number}', { number: AVATARS.indexOf(a) + 1 })}
                onPress={() => onSelect(a.id)}
                style={({ pressed }) => [styles.option, ring(on), pressed && styles.pressed]}>
                <View style={circle}>
                  <AvatarSvg xml={a.xml} size={size} animate={group !== 'all'} />
                </View>
              </Pressable>
            );
          })}
        </View>
      </ScrollView>
      {group === 'all' || group === 'toon' ? (
        <Text variant="caption" tone="muted">
          {t('Toon avatars by Johan Melin (CC BY 4.0). Others by DiceBear, Zoish and Lisa Wischofsky (CC0).')}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    gap: Spacing.md,
  },
  grid: {
    flexDirection: 'column',
    flexWrap: 'wrap',
    alignContent: 'flex-start',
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
