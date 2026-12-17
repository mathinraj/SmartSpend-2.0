import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/ui/button';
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

  const option = (c: Category, subId: string | null, label: string, sub: boolean) => {
    const selected = choice?.categoryId === c.id && choice.subcategoryId === subId;
    return (
      <Pressable
        key={`${c.id}|${subId ?? ''}`}
        accessibilityRole="radio"
        accessibilityState={{ selected }}
        onPress={() => setChoice({ categoryId: c.id, subcategoryId: subId })}
        style={[styles.option, sub && styles.sub, selected && { backgroundColor: `${colors.primary}1A` }]}>
        {sub ? null : <Text style={styles.emoji}>{c.icon}</Text>}
        <Text variant={sub ? 'body' : 'bodyStrong'} style={styles.flex} numberOfLines={1}>
          {label}
        </Text>
        {selected ? <Icon name="check" size={20} color={colors.primary} /> : null}
      </Pressable>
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
            {categories.map((c) => (
              <View key={c.id}>
                {option(c, null, translateBuiltIn(c.name), false)}
                {c.subcategories.map((s) => option(c, s.id, translateBuiltIn(s.name), true))}
              </View>
            ))}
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
    paddingHorizontal: Spacing.sm,
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    minHeight: 46,
    paddingHorizontal: Spacing.md,
    borderRadius: Radius.md,
  },
  sub: {
    minHeight: 40,
    paddingLeft: Spacing.md + 32 + Spacing.md,
  },
  emoji: {
    fontSize: 20,
    lineHeight: 26,
    width: 32,
    textAlign: 'center',
  },
  footer: {
    gap: Spacing.sm,
    paddingTop: Spacing.sm,
  },
});
