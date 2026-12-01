import { Stack, useLocalSearchParams } from 'expo-router';

import { CategoryForm } from '@/components/category-form';
import { useT } from '@/i18n';

export default function NewCategoryScreen() {
  const t = useT();
  const params = useLocalSearchParams<{ kind?: string }>();
  const kind = params.kind === 'income' ? 'income' : 'expense';
  return (
    <>
      <Stack.Screen options={{ title: kind === 'income' ? t('Add income category') : t('Add expense category') }} />
      <CategoryForm kind={kind} />
    </>
  );
}
