import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';

import { CategoryRuleSheet, type CategoryChoice } from '@/components/sms/category-rule-sheet';
import { Card } from '@/components/ui/card';
import { Icon } from '@/components/ui/icon';
import { ListRow } from '@/components/ui/list-row';
import { Screen } from '@/components/ui/screen';
import { SectionHeader } from '@/components/ui/section-header';
import { SwitchRow } from '@/components/ui/switch-row';
import { Text } from '@/components/ui/text';
import { ensureUncategorized, listCategories } from '@/db/categories';
import { updateSettings } from '@/db/settings';
import { deleteMerchantMemory, listMerchantMemory, setMerchantCategory } from '@/db/sms';
import { useDbQuery } from '@/hooks/use-db-query';
import { useSettings } from '@/hooks/use-settings';
import { useTheme } from '@/hooks/use-theme';
import { translateBuiltIn, useT } from '@/i18n';
import { track } from '@/lib/analytics';
import { generateId } from '@/lib/id';
import { BUILT_IN_RULES, type BuiltInRule } from '@/lib/sms/categorize';
import { autoAddReady } from '@/lib/sms/ingest';
import type { CategoryRule } from '@/types/models';

type Editing =
  | { kind: 'rule'; rule: CategoryRule | null }
  | { kind: 'builtIn'; rule: BuiltInRule }
  | { kind: 'learned'; key: string; value: CategoryChoice };

/** Settings → Bank SMS import → Auto-categorize: how bank messages get their category. */
export default function SmsRulesScreen() {
  const db = useSQLiteContext();
  const colors = useTheme();
  const t = useT();
  const settings = useSettings();
  const categories = useDbQuery(listCategories, ['categories', 'subcategories'], 'expense');
  const learned = useDbQuery(listMerchantMemory, ['merchant_categories', 'categories']);
  const [editing, setEditing] = useState<Editing | null>(null);

  if (!settings || !categories || !learned) return null;
  const rules = settings.smsCategoryRules;
  const overrides = settings.smsRuleOverrides;

  function label(choice: CategoryChoice | null | undefined): string {
    const category = categories!.find((c) => c.id === choice?.categoryId);
    if (!category) return t('Deleted category');
    const sub = category.subcategories.find((s) => s.id === choice?.subcategoryId);
    return `${category.icon} ${translateBuiltIn(category.name)}${sub ? ` › ${translateBuiltIn(sub.name)}` : ''}`;
  }

  function saveRule(existing: CategoryRule | null, choice: CategoryChoice, keyword: string) {
    const rule: CategoryRule = { id: existing?.id ?? generateId(), keyword, ...choice };
    const next = existing ? rules.map((r) => (r.id === existing.id ? rule : r)) : [...rules, rule];
    void updateSettings(db, { smsCategoryRules: next });
    track('sms_rule', { action: existing ? 'edited' : 'added' });
    setEditing(null);
  }

  function setOverride(rule: BuiltInRule, choice: CategoryChoice | null) {
    const { [rule.id]: _previous, ...rest } = overrides;
    const isDefault = !choice || (choice.categoryId === rule.categoryId && choice.subcategoryId === rule.subcategoryId);
    void updateSettings(db, { smsRuleOverrides: isDefault ? rest : { ...rest, [rule.id]: choice } });
    track('sms_rule', { action: isDefault ? 'builtin_reset' : 'builtin_changed' });
    setEditing(null);
  }

  return (
    <Screen variant="stack">
      <Card flush>
        <SwitchRow
          title={t('Auto-categorize bank messages')}
          subtitle={t('Pick a category from the merchant name, so most messages are ready to add in one tap.')}
          value={settings.smsAutoCategorize}
          onValueChange={(smsAutoCategorize) => updateSettings(db, { smsAutoCategorize })}
        />
        <SwitchRow
          divider
          title={t('Put the rest in Uncategorized')}
          subtitle={t('When no category is found, add it to “Uncategorized” straight away (once its account is known). Sort them out later in History.')}
          value={settings.smsUncategorizedFallback}
          onValueChange={async (on) => {
            if (on) await ensureUncategorized(db);
            await updateSettings(db, { smsUncategorizedFallback: on });
            if (on) await autoAddReady(db);
            track('sms_rule', { action: on ? 'fallback_on' : 'fallback_off' });
          }}
        />
      </Card>

      {settings.smsAutoCategorize ? (
        <>
          <SectionHeader title={t('Your rules')} />
          <Text variant="caption" tone="secondary">
            {t('Checked first. For example, “Uber” → Daily commute instead of Taxi.')}
          </Text>
          <Card flush>
            {rules.map((r, i) => (
              <ListRow
                key={r.id}
                divider={i > 0}
                leading={<Icon name="sparkles" color={colors.primary} />}
                title={`“${r.keyword}”`}
                subtitle={label(r)}
                onPress={() => setEditing({ kind: 'rule', rule: r })}
              />
            ))}
            <ListRow
              divider={rules.length > 0}
              leading={<Icon name="add" color={colors.primary} />}
              title={t('Add a rule')}
              onPress={() => setEditing({ kind: 'rule', rule: null })}
            />
          </Card>

          {learned.length > 0 ? (
            <>
              <SectionHeader title={t('Learned from you')} />
              <Text variant="caption" tone="secondary">
                {t('What you picked before for these merchants. Tap to change or forget one.')}
              </Text>
              <Card flush>
                {learned.map((m, i) => (
                  <ListRow
                    key={m.key}
                    divider={i > 0}
                    title={m.key}
                    subtitle={m.categoryName ? `${m.categoryIcon ?? ''} ${translateBuiltIn(m.categoryName)}` : t('Deleted category')}
                    onPress={() => setEditing({ kind: 'learned', key: m.key, value: { categoryId: m.categoryId, subcategoryId: null } })}
                  />
                ))}
              </Card>
            </>
          ) : null}

          <SectionHeader title={t('Built-in')} />
          <Text variant="caption" tone="secondary">
            {t('Common merchants SpendTrak knows. Tap a group to send it to another category.')}
          </Text>
          <Card flush>
            {BUILT_IN_RULES.map((r, i) => {
              const override = overrides[r.id];
              return (
                <ListRow
                  key={r.id}
                  divider={i > 0}
                  title={previewNames(r)}
                  subtitle={override ? `${label(override)} · ${t('changed')}` : label(r)}
                  onPress={() => setEditing({ kind: 'builtIn', rule: r })}
                />
              );
            })}
          </Card>
        </>
      ) : null}

      {editing ? renderEditor(editing) : null}
    </Screen>
  );

  function renderEditor(editing: Editing) {
    if (editing.kind === 'rule') {
      const existing = editing.rule;
      return (
        <CategoryRuleSheet
          title={existing ? t('Edit rule') : t('New rule')}
          categories={categories!}
          value={existing}
          keyword={existing?.keyword ?? ''}
          onSave={(choice, keyword) => saveRule(existing, choice, keyword)}
          extra={
            existing
              ? {
                  label: t('Delete rule'),
                  destructive: true,
                  onPress: () => {
                    void updateSettings(db, { smsCategoryRules: rules.filter((r) => r.id !== existing.id) });
                    setEditing(null);
                  },
                }
              : undefined
          }
          onClose={() => setEditing(null)}
        />
      );
    }
    if (editing.kind === 'builtIn') {
      const { rule } = editing;
      return (
        <CategoryRuleSheet
          title={previewNames(rule)}
          categories={categories!}
          value={overrides[rule.id] ?? rule}
          onSave={(choice) => setOverride(rule, choice)}
          extra={overrides[rule.id] ? { label: t('Use the default'), onPress: () => setOverride(rule, null) } : undefined}
          onClose={() => setEditing(null)}
        />
      );
    }
    return (
      <CategoryRuleSheet
        title={editing.key}
        categories={categories!}
        value={editing.value}
        onSave={(choice) => {
          void setMerchantCategory(db, editing.key, choice.categoryId, choice.subcategoryId);
          setEditing(null);
        }}
        extra={{
          label: t('Forget this merchant'),
          destructive: true,
          onPress: () => {
            void deleteMerchantMemory(db, editing.key);
            setEditing(null);
          },
        }}
        onClose={() => setEditing(null)}
      />
    );
  }
}

/** "Uber, Ola, Rapido +3". */
function previewNames(rule: BuiltInRule): string {
  const shown = rule.names.slice(0, 3).join(', ');
  return rule.names.length > 3 ? `${shown} +${rule.names.length - 3}` : shown;
}
