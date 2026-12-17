import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { FormScreen } from '@/components/ui/form-screen';
import { Icon } from '@/components/ui/icon';
import { DraggableList } from '@/components/ui/draggable-list';
import { Text } from '@/components/ui/text';
import { Expandable } from '@/components/ui/expandable';
import { Field, Input } from '@/components/ui/text-field';
import { CATEGORY_COLORS, CATEGORY_ICONS } from '@/constants/categories';
import { Radius, Spacing } from '@/constants/theme';
import {
  createCategory,
  deleteCategory,
  getCategoryUsage,
  listCategories,
  updateCategory,
  type CategoryInput,
} from '@/db/categories';
import { useDbQuery } from '@/hooks/use-db-query';
import { useTheme } from '@/hooks/use-theme';
import { translateBuiltIn, useT } from '@/i18n';
import { track } from '@/lib/analytics';
import { showDialog } from '@/lib/dialog';
import { generateId } from '@/lib/id';
import type { Category, CategoryKind } from '@/types/models';
import { router } from '@/lib/router';

interface DraftSubcategory {
  /** Stable React key; new rows have no `id` until saved. */
  key: string;
  id?: string;
  name: string;
}

const normalize = (name: string) => name.trim().toLowerCase();

export interface CategoryFormProps {
  kind: CategoryKind;
  /** The category being edited; omit to create a new one. */
  initial?: Category;
}

export function CategoryForm({ kind, initial }: CategoryFormProps) {
  const t = useT();
  const db = useSQLiteContext();
  const colors = useTheme();
  const siblings = useDbQuery(listCategories, ['categories'], kind);

  const [name, setName] = useState(initial?.name ?? '');
  const [icon, setIcon] = useState(initial?.icon ?? '📦');
  const [color, setColor] = useState(initial?.color ?? '#6C5CE7');
  const [subs, setSubs] = useState<DraftSubcategory[]>(
    () => initial?.subcategories.map((s) => ({ key: s.id, id: s.id, name: s.name })) ?? []
  );
  const [focusKey, setFocusKey] = useState<string | null>(null);
  const [customEmoji, setCustomEmoji] = useState<string | null>(null);
  const [iconsOpen, setIconsOpen] = useState(false);
  const [colorsOpen, setColorsOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  if (!siblings) return null;

  const icons = CATEGORY_ICONS.includes(icon) ? CATEGORY_ICONS : [icon, ...CATEGORY_ICONS];
  const keptSubs = subs.filter((s) => s.name.trim());
  const nameTaken = siblings.some((c) => c.id !== initial?.id && normalize(c.name) === normalize(name));
  const subNamesClash = new Set(keptSubs.map((s) => normalize(s.name))).size < keptSubs.length;
  const problem = !name.trim()
    ? t('Enter a name')
    : nameTaken
      ? t('You already have “{name}”', { name: name.trim() })
      : subNamesClash
        ? t('Subcategory names must be different')
        : null;

  function updateSub(key: string, patch: Partial<DraftSubcategory>) {
    setSubs((list) => list.map((s) => (s.key === key ? { ...s, ...patch } : s)));
  }

  function moveSub(from: number, to: number) {
    setSubs((list) => {
      const next = [...list];
      const [moved] = next.splice(from, 1);
      next.splice(to, 0, moved);
      return next;
    });
  }

  const typedEmoji = customEmoji?.trim() ?? '';
  // Accept anything from the emoji keyboard (including flags and joined sequences) but not plain text.
  const emojiValid = typedEmoji !== '' && typedEmoji.length <= 16 && !/[A-Za-z0-9\s]/.test(typedEmoji);

  function useCustomEmoji() {
    if (!emojiValid) return;
    setIcon(typedEmoji);
    setCustomEmoji(null);
    setIconsOpen(false);
  }

  function addSub() {
    const key = generateId();
    setSubs((list) => [...list, { key, name: '' }]);
    setFocusKey(key);
  }

  async function save() {
    if (problem || saving) return;
    setSaving(true);
    const input: CategoryInput = {
      name: name.trim(),
      icon,
      color,
      subcategories: kind === 'expense' ? keptSubs.map((s) => ({ id: s.id, name: s.name.trim() })) : [],
    };
    try {
      if (initial) await updateCategory(db, initial.id, input);
      else {
        await createCategory(db, kind, input);
        track('category_added', { kind });
      }
      router.back();
    } catch (error) {
      setSaving(false);
      showDialog(t('Could not save'), error instanceof Error ? error.message : String(error));
    }
  }

  async function confirmDelete() {
    if (!initial) return;
    if (siblings!.length <= 1) {
      showDialog(
        t("Can't delete {name}", { name: translateBuiltIn(initial.name) }),
        kind === 'income' ? t('Keep at least one income category.') : t('Keep at least one expense category.')
      );
      return;
    }
    const usage = await getCategoryUsage(db, initial.id);
    const transactions =
      usage.transactions === 1 ? t('1 transaction') : t('{count} transactions', { count: usage.transactions });
    const plannedPayments =
      usage.plannedPayments === 1 ? t('1 planned payment') : t('{count} planned payments', { count: usage.plannedPayments });
    const message =
      usage.transactions > 0 && usage.plannedPayments > 0
        ? t('{transactions} and {plannedPayments} use it. They are kept and will show as uncategorized.', { transactions, plannedPayments })
        : usage.transactions > 0 || usage.plannedPayments > 0
          ? t('{items} use it. They are kept and will show as uncategorized.', {
              items: usage.transactions > 0 ? transactions : plannedPayments,
            })
          : t('Nothing uses this category yet.');
    showDialog(t('Delete {name}?', { name: translateBuiltIn(initial.name) }), message, [
      { text: t('Cancel'), style: 'cancel' },
      {
        text: t('Delete'),
        style: 'destructive',
        onPress: () => {
          router.back();
          deleteCategory(db, initial.id);
        },
      },
    ]);
  }

  return (
    <FormScreen
      footer={
        <Button
          label={problem ?? (initial ? t('Save changes') : t('Add category'))}
          icon={problem ? undefined : 'check'}
          disabled={!!problem || saving}
          onPress={save}
        />
      }>
      <Field label={t('Name and icon')}>
        <View style={styles.nameRow}>
          <Input
            style={styles.flex}
            value={name}
            onChangeText={setName}
            placeholder={kind === 'expense' ? t('e.g. Pets') : t('e.g. Dividends')}
            autoFocus={!initial}
            maxLength={30}
            accessibilityLabel={t('Name')}
          />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('Icon {emoji}', { emoji: icon })}
            accessibilityState={{ expanded: iconsOpen }}
            onPress={() => setIconsOpen(!iconsOpen)}
            style={[styles.iconButton, { backgroundColor: `${color}26`, borderColor: iconsOpen ? colors.primary : colors.border }]}>
            <Text style={styles.iconEmoji}>{icon}</Text>
            <Icon name={iconsOpen ? 'chevronUp' : 'chevronDown'} size={18} color={colors.textSecondary} />
          </Pressable>
        </View>
        {iconsOpen ? (
          <View style={[styles.panel, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={styles.grid}>
              {icons.map((emoji) => {
                const selected = emoji === icon;
                return (
                  <Pressable
                    key={emoji}
                    accessibilityRole="button"
                    accessibilityLabel={t('Icon {emoji}', { emoji })}
                    accessibilityState={{ selected }}
                    onPress={() => {
                      setIcon(emoji);
                      setIconsOpen(false);
                    }}
                    style={[
                      styles.iconCell,
                      {
                        backgroundColor: selected ? `${colors.primary}1F` : colors.background,
                        borderColor: selected ? colors.primary : colors.border,
                      },
                    ]}>
                    <Text style={styles.iconEmoji}>{emoji}</Text>
                  </Pressable>
                );
              })}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('Use another emoji')}
                onPress={() => setCustomEmoji(customEmoji === null ? '' : null)}
                style={[
                  styles.iconCell,
                  {
                    backgroundColor: customEmoji !== null ? `${colors.primary}1F` : colors.background,
                    borderColor: customEmoji !== null ? colors.primary : colors.border,
                    borderStyle: 'dashed',
                  },
                ]}>
                <Icon name="add" size={22} color={colors.primary} />
              </Pressable>
            </View>
            {customEmoji !== null ? (
              <View style={styles.subRow}>
                <Input
                  style={styles.flex}
                  value={customEmoji}
                  onChangeText={setCustomEmoji}
                  placeholder={t('Type or paste an emoji')}
                  autoFocus
                  maxLength={16}
                  returnKeyType="done"
                  onSubmitEditing={useCustomEmoji}
                  accessibilityLabel={t('Custom emoji')}
                />
                <Button label={t('Use')} icon="check" size="small" disabled={!emojiValid} onPress={useCustomEmoji} />
              </View>
            ) : null}
          </View>
        ) : null}
      </Field>

      <Expandable
        title={t('Color')}
        leading={<View style={[styles.swatchPreview, { backgroundColor: color }]} />}
        open={colorsOpen}
        onToggle={() => setColorsOpen(!colorsOpen)}>
        <View style={styles.grid}>
          {CATEGORY_COLORS.map((c) => {
            const selected = c === color;
            return (
              <Pressable
                key={c}
                accessibilityRole="button"
                accessibilityLabel={t('Color {color}', { color: c })}
                accessibilityState={{ selected }}
                onPress={() => {
                  setColor(c);
                  setColorsOpen(false);
                }}
                style={[styles.swatch, { backgroundColor: c }, selected && { borderColor: colors.text }]}>
                {selected ? <Icon name="check" size={18} color="#FFFFFF" /> : null}
              </Pressable>
            );
          })}
        </View>
      </Expandable>

      {kind === 'expense' ? (
        <Field
          label={t('Subcategories')}
          hint={
            initial
              ? t('Optional. Removing one keeps its transactions under {name}.', { name: translateBuiltIn(initial.name) })
              : t('Optional, e.g. Food › Groceries.')
          }>
          <DraggableList
            items={subs}
            keyOf={(s) => s.key}
            labelOf={(s, i) => s.name.trim() || t('subcategory {number}', { number: i + 1 })}
            onReorder={moveSub}
            renderItem={(s, i, handle) => (
              <View style={styles.subRow}>
                {handle}
                <Input
                  style={styles.flex}
                  value={s.name}
                  onChangeText={(text) => updateSub(s.key, { name: text })}
                  placeholder={t('Subcategory name')}
                  autoFocus={s.key === focusKey}
                  maxLength={30}
                  accessibilityLabel={t('Subcategory {number}', { number: i + 1 })}
                />
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t('Remove {name}', { name: s.name.trim() || t('subcategory {number}', { number: i + 1 }) })}
                  onPress={() => setSubs((list) => list.filter((x) => x.key !== s.key))}
                  hitSlop={6}
                  style={styles.remove}>
                  <Icon name="close" size={20} color={colors.danger} />
                </Pressable>
              </View>
            )}
          />
          <View style={styles.inlineAction}>
            <Button label={t('Add subcategory')} icon="add" size="small" variant="secondary" onPress={addSub} />
          </View>
        </Field>
      ) : null}

      {initial ? <Button label={t('Delete category')} icon="delete" variant="destructive" onPress={confirmDelete} /> : null}
    </FormScreen>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  iconButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    height: 50,
    paddingLeft: Spacing.md,
    paddingRight: Spacing.sm,
    borderRadius: Radius.md,
    borderWidth: 1.5,
  },
  panel: {
    marginTop: Spacing.sm,
    padding: Spacing.md,
    gap: Spacing.md,
    borderRadius: Radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
  },
  swatchPreview: {
    width: 28,
    height: 28,
    borderRadius: Radius.pill,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  iconCell: {
    width: 48,
    height: 48,
    borderRadius: Radius.md,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconEmoji: {
    fontSize: 22,
    lineHeight: 28,
  },
  swatch: {
    width: 40,
    height: 40,
    borderRadius: Radius.pill,
    borderWidth: 3,
    borderColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
  },
  subRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  remove: {
    width: 32,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inlineAction: {
    alignSelf: 'flex-start',
  },
});
