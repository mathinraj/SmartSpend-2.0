import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/ui/button';
import { Chip, ChipGroup } from '@/components/ui/chip';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { Field, Input } from '@/components/ui/text-field';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { translateBuiltIn, useT } from '@/i18n';
import type { Category } from '@/types/models';

export interface CategoryChoice {
  categoryId: string;
  subcategoryId: string | null;
}

export interface CategoryRuleSheetProps {
  title: string;
  categories: Category[];
  value: CategoryChoice | null;
  /** Set to show a merchant name box, for the user's own rules. */
  keyword?: string;
  onSave: (choice: CategoryChoice, keyword: string) => void;
  /** A second action under Save, e.g. "Delete rule" or "Use the default". */
  extra?: { label: string; destructive?: boolean; onPress: () => void };
  onClose: () => void;
}

/** A bottom sheet to pick a category or subcategory for a merchant rule. */
export function CategoryRuleSheet({ title, categories, value, keyword, onSave, extra, onClose }: CategoryRuleSheetProps) {
  const colors = useTheme();
  const t = useT();
  const insets = useSafeAreaInsets();
  const [choice, setChoice] = useState<CategoryChoice | null>(value);
  const [text, setText] = useState(keyword ?? '');
  const askKeyword = keyword !== undefined;
  const canSave = choice !== null && (!askKeyword || text.trim().length > 0);
  const picked = categories.find((c) => c.id === choice?.categoryId);

  const tile = (c: Category) => {
    const selected = c.id === choice?.categoryId;
    return (
      <View key={c.id} style={styles.cell}>
        <Pressable
          accessibilityRole="radio"
          accessibilityState={{ selected }}
          accessibilityLabel={translateBuiltIn(c.name)}
          onPress={() => setChoice(selected ? choice : { categoryId: c.id, subcategoryId: null })}
          style={({ pressed }) => [
            styles.tile,
            { borderColor: selected ? colors.primary : 'transparent', backgroundColor: selected ? `${colors.primary}14` : 'transparent' },
            pressed && styles.pressed,
          ]}>
          <View style={[styles.bubble, { backgroundColor: `${c.color}33` }]}>
            <Text style={styles.emoji}>{c.icon}</Text>
            {selected ? (
              <View style={[styles.tick, { backgroundColor: colors.primary, borderColor: colors.card }]}>
                <Icon name="check" size={12} color={colors.onPrimary} />
              </View>
            ) : null}
          </View>
          <Text variant="caption" tone={selected ? 'primary' : 'default'} style={styles.tileLabel} numberOfLines={2}>
            {translateBuiltIn(c.name)}
          </Text>
        </Pressable>
      </View>
    );
  };

  return (
    <Modal transparent visible animationType="slide" statusBarTranslucent navigationBarTranslucent onRequestClose={onClose}>
      <KeyboardAvoidingView behavior="padding" style={styles.root}>
        <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel={t('Close')} />
        <View style={[styles.sheet, { backgroundColor: colors.card, paddingBottom: insets.bottom + Spacing.md }]}>
          <View style={[styles.grab, { backgroundColor: colors.border }]} />
          <View style={styles.header}>
            <Text variant="heading" style={styles.flex}>
              {title}
            </Text>
            <Pressable accessibilityRole="button" onPress={onClose} hitSlop={12}>
              <Text variant="bodyStrong" tone="primary">
                {t('Cancel')}
              </Text>
            </Pressable>
          </View>
          {askKeyword ? (
            <View style={styles.padded}>
              <Field label={t('When the merchant name has')}>
                <Input value={text} onChangeText={setText} placeholder={t('e.g. Uber')} autoFocus={!keyword} maxLength={40} autoCapitalize="none" />
              </Field>
            </View>
          ) : null}
          <Text variant="label" tone="secondary" style={styles.padded}>
            {t('Category')}
          </Text>
          <ScrollView style={styles.list} contentContainerStyle={styles.listContent} keyboardShouldPersistTaps="handled">
            <View accessibilityRole="radiogroup" style={styles.grid}>
              {categories.map(tile)}
            </View>
            {picked && picked.subcategories.length > 0 ? (
              <View style={styles.subs}>
                <Text variant="label" tone="secondary">
                  {t('Subcategory')}
                </Text>
                <ChipGroup>
                  <Chip label={t('All')} emoji={picked.icon} selected={choice?.subcategoryId === null} onPress={() => setChoice({ categoryId: picked.id, subcategoryId: null })} />
                  {picked.subcategories.map((s) => (
                    <Chip
                      key={s.id}
                      label={translateBuiltIn(s.name)}
                      selected={choice?.subcategoryId === s.id}
                      onPress={() => setChoice({ categoryId: picked.id, subcategoryId: s.id })}
                    />
                  ))}
                </ChipGroup>
              </View>
            ) : null}
          </ScrollView>
          <View style={[styles.padded, styles.footer]}>
            <Button label={t('Save')} icon="check" disabled={!canSave} onPress={() => choice && onSave(choice, text.trim())} />
            {extra ? <Button label={extra.label} variant={extra.destructive ? 'destructive' : 'secondary'} onPress={extra.onPress} /> : null}
          </View>
        </View>
      </KeyboardAvoidingView>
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
    maxHeight: '85%',
    borderTopLeftRadius: Radius.xl,
    borderTopRightRadius: Radius.xl,
    borderCurve: 'continuous',
    paddingTop: Spacing.sm,
    gap: Spacing.sm,
  },
  grab: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: 2,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingHorizontal: Spacing.lg,
  },
  padded: {
    paddingHorizontal: Spacing.lg,
  },
  flex: {
    flex: 1,
  },
  list: {
    flexShrink: 1,
  },
  listContent: {
    paddingHorizontal: Spacing.md,
    paddingBottom: Spacing.sm,
    gap: Spacing.md,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  cell: {
    // Three across keeps one-word names like "Entertainment" (and longer Tamil ones) from breaking mid-word.
    width: '33.333%',
    padding: Spacing.xs,
  },
  tile: {
    alignItems: 'center',
    gap: Spacing.xs,
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.xs,
    borderWidth: 2,
    borderRadius: Radius.lg,
    borderCurve: 'continuous',
  },
  pressed: {
    opacity: 0.6,
  },
  bubble: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emoji: {
    fontSize: 24,
    lineHeight: 30,
  },
  tick: {
    position: 'absolute',
    right: -4,
    bottom: -4,
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tileLabel: {
    textAlign: 'center',
  },
  subs: {
    gap: Spacing.sm,
    paddingHorizontal: Spacing.xs,
  },
  footer: {
    gap: Spacing.sm,
    paddingTop: Spacing.sm,
  },
});
