import { Stack, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Card } from '@/components/ui/card';
import { Fab } from '@/components/ui/fab';
import { Avatar, ListRow } from '@/components/ui/list-row';
import { DraggableList, moveKey, usePendingOrder } from '@/components/ui/draggable-list';
import { Screen } from '@/components/ui/screen';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { Text } from '@/components/ui/text';
import { Spacing } from '@/constants/theme';
import { listCategories, moveCategory } from '@/db/categories';
import { useDbQuery } from '@/hooks/use-db-query';
import { tKey, translateBuiltIn, useT } from '@/i18n';
import type { Category, CategoryKind } from '@/types/models';
import { router } from '@/lib/router';

const KIND_OPTIONS: { value: CategoryKind; label: string }[] = [
  { value: 'expense', label: tKey('Expense') },
  { value: 'income', label: tKey('Income') },
];

function describeSubcategories(category: Category): string | null {
  const names = category.subcategories.map((s) => translateBuiltIn(s.name));
  if (names.length === 0) return null;
  return names.length <= 3 ? names.join(', ') : `${names.slice(0, 3).join(', ')} +${names.length - 3}`;
}

export default function CategoriesScreen() {
  const t = useT();
  const db = useSQLiteContext();
  const params = useLocalSearchParams<{ kind?: string }>();
  const [kind, setKind] = useState<CategoryKind>(params.kind === 'income' ? 'income' : 'expense');
  const [reordering, setReordering] = useState(false);
  const categories = useDbQuery(listCategories, ['categories', 'subcategories'], kind);
  const [shown, setOrder] = usePendingOrder(categories, (c) => c.id);

  return (
    <View style={styles.root} collapsable={false}>
      <Stack.Screen
        options={{
          headerRight: () => (
            <HeaderTextButton
              label={reordering ? t('Done') : t('Reorder')}
              onPress={() => setReordering((value) => !value)}
            />
          ),
        }}
      />
      <Screen variant="stack" hasFab={!reordering}>
        <SegmentedControl options={KIND_OPTIONS.map((o) => ({ ...o, label: t(o.label) }))} value={kind} onChange={setKind} />
        {reordering ? (
          <Text variant="caption" tone="secondary">
            {t('Hold ≡ and drag to change the order. It’s used everywhere you pick a category.')}
          </Text>
        ) : null}
        <Card flush>
          {reordering && shown ? (
            <DraggableList
              flush
              items={shown}
              keyOf={(c) => c.id}
              labelOf={(c) => translateBuiltIn(c.name)}
              onReorder={(from, to) => {
                setOrder(moveKey(shown.map((c) => c.id), from, to));
                void moveCategory(db, shown[from].id, to);
              }}
              renderItem={(c, i, handle) => (
                <ListRow
                  divider={i > 0}
                  leading={<Avatar emoji={c.icon} color={c.color} />}
                  title={translateBuiltIn(c.name)}
                  subtitle={kind === 'expense' ? (describeSubcategories(c) ?? t('No subcategories')) : null}
                  trailing={handle}
                />
              )}
            />
          ) : (
            shown?.map((c, i) => (
              <ListRow
                key={c.id}
                divider={i > 0}
                leading={<Avatar emoji={c.icon} color={c.color} />}
                title={translateBuiltIn(c.name)}
                subtitle={kind === 'expense' ? (describeSubcategories(c) ?? t('No subcategories')) : null}
                onPress={() => router.push(`/categories/${c.id}`)}
              />
            ))
          )}
        </Card>
      </Screen>
      {reordering ? null : (
        <Fab
          accessibilityLabel={kind === 'income' ? t('Add income category') : t('Add expense category')}
          onPress={() => router.push({ pathname: '/categories/new', params: { kind } })}
        />
      )}
    </View>
  );
}

function HeaderTextButton({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} hitSlop={8} style={styles.headerButton}>
      <Text variant="bodyStrong" tone="primary">
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  headerButton: {
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
  },
});
