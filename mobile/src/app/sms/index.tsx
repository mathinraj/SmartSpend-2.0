import { Stack } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState, type ReactNode } from 'react';
import { BackHandler, Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown, FadeOutDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BetaBadge } from '@/components/sms/beta-badge';
import { BulkPicker } from '@/components/sms/bulk-picker';
import { SmsReviewCard } from '@/components/sms/sms-review-card';
import { Button, IconButton } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Icon, type IconName } from '@/components/ui/icon';
import { Screen } from '@/components/ui/screen';
import { Text } from '@/components/ui/text';
import { Radius, Spacing } from '@/constants/theme';
import { listAccounts } from '@/db/accounts';
import { listCategories } from '@/db/categories';
import { useDbQuery } from '@/hooks/use-db-query';
import { useSettings } from '@/hooks/use-settings';
import { useTheme } from '@/hooks/use-theme';
import { translateBuiltIn, useT } from '@/i18n';
import { accountEmoji } from '@/lib/accounts';
import { showDialog } from '@/lib/dialog';
import { track } from '@/lib/analytics';
import { bucket } from '@/lib/analytics-core';
import { updateSettings } from '@/db/settings';
import { dismissSms } from '@/db/sms';
import { autoAddReady } from '@/lib/sms/ingest';
import { addAllReady, addSelected, bulkCategoryKind, loadSmsReview, type SmsOverride } from '@/lib/sms/review';
import { scanSmsInbox } from '@/lib/sms/scan';
import { router } from '@/lib/router';

/** Bank messages waiting to become transactions. Opened from Home, Settings, and the "new bank transaction" notification. */
export default function SmsReviewScreen() {
  const t = useT();
  const db = useSQLiteContext();
  const colors = useTheme();
  const settings = useSettings();
  const items = useDbQuery(loadSmsReview, ['sms_messages', 'accounts', 'categories', 'subcategories', 'sms_account_hints', 'merchant_categories', 'transactions']);
  const accounts = useDbQuery(listAccounts, ['accounts']);
  const expenseCategories = useDbQuery(listCategories, ['categories', 'subcategories'], 'expense');
  const incomeCategories = useDbQuery(listCategories, ['categories', 'subcategories'], 'income');
  const [adding, setAdding] = useState(false);
  const [scanning, setScanning] = useState(false);
  // Selecting several messages to ignore, categorize or add together.
  const [selecting, setSelecting] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(() => new Set());
  const [overrides, setOverrides] = useState<Record<string, SmsOverride>>({});
  // The picks from before this selection started, restored by Cancel.
  const [savedOverrides, setSavedOverrides] = useState<Record<string, SmsOverride>>({});
  const [picker, setPicker] = useState<'account' | 'category' | null>(null);

  useEffect(() => {
    if (!selecting) return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      stopSelecting();
      return true;
    });
    return () => subscription.remove();
  }, [selecting]);

  if (!settings || !items || !accounts || !expenseCategories || !incomeCategories) return null;

  if (!settings.smsImportEnabled) {
    return (
      <Screen variant="stack">
        <EmptyState
          emoji="✉️"
          title={t('SMS import is off')}
          message={t('Turn it on to add transactions from your bank messages.')}
          actions={<Button label={t('Set up SMS import')} onPress={() => router.replace('/sms/settings')} />}
        />
      </Screen>
    );
  }

  const ready = items.filter((i) => i.message.status === 'pending' && i.suggestion.ready);
  const pending = items.filter((i) => i.message.status === 'pending');
  const waiting = pending.length;
  const chosen = pending.filter((i) => selected.has(i.message.id));
  const categoryKind = bulkCategoryKind(chosen);

  function stopSelecting() {
    setSelecting(false);
    setSelected(new Set());
  }

  function toggle(id: string) {
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function cancelSelecting() {
    setOverrides(savedOverrides);
    track('sms_review_action', { action: 'bulk_cancelled' });
    stopSelecting();
  }

  async function turnOnAutoAdd() {
    await updateSettings(db, { smsAutoAdd: true });
    track('sms_review_action', { action: 'auto_add_tip_on' });
    await autoAddReady(db);
  }

  function startSelecting(id?: string) {
    setSavedOverrides(overrides);
    setSelecting(true);
    setSelected(new Set(id ? [id] : []));
  }

  function setForChosen(patch: SmsOverride) {
    setOverrides((current) => {
      const next = { ...current };
      for (const item of chosen) next[item.message.id] = { ...next[item.message.id], ...patch };
      return next;
    });
    track('sms_review_action', { action: patch.accountId ? 'bulk_account' : 'bulk_category', count: bucket(chosen.length) });
    setPicker(null);
  }

  function ignoreChosen() {
    const ids = chosen.map((i) => i.message.id);
    showDialog(ids.length === 1 ? t('Ignore 1 message?') : t('Ignore {count} messages?', { count: ids.length }), t('They won’t be added. You can still see them in Messages looked at.'), [
      { text: t('Cancel'), style: 'cancel' },
      {
        text: t('Ignore'),
        style: 'destructive',
        onPress: async () => {
          for (const id of ids) await dismissSms(db, id);
          track('sms_review_action', { action: 'bulk_ignored', count: bucket(ids.length) });
          stopSelecting();
        },
      },
    ]);
  }

  function pickCategory() {
    if (!categoryKind) {
      showDialog(t('Choose one kind of message'), t('A category can be set for spending or for income messages, not both at once. Card bill payments and ATM withdrawals don’t need one.'));
      return;
    }
    setPicker('category');
  }

  async function addChosen() {
    setAdding(true);
    try {
      const { added, incomplete } = await addSelected(db, chosen, overrides);
      track('sms_review_action', { action: 'bulk_added', count: bucket(added) });
      stopSelecting();
      if (incomplete > 0) {
        showDialog(
          added === 0 ? t('Nothing added yet') : added === 1 ? t('1 added') : t('{count} added', { count: added }),
          incomplete === 1
            ? t('1 message still needs an account or category.')
            : t('{count} messages still need an account or category.', { count: incomplete })
        );
      }
    } catch (error) {
      showDialog(t('Some items could not be added'), error instanceof Error ? error.message : String(error));
    } finally {
      setAdding(false);
    }
  }

  async function addAll() {
    setAdding(true);
    try {
      await addAllReady(db, items!);
      track('sms_review_action', { action: 'added_all', count: bucket(ready.length) });
    } catch (error) {
      showDialog(t('Some items could not be added'), error instanceof Error ? error.message : String(error));
    } finally {
      setAdding(false);
    }
  }

  async function checkNow() {
    setScanning(true);
    try {
      await scanSmsInbox(db);
    } finally {
      setScanning(false);
    }
  }

  const categories = categoryKind === 'income' ? incomeCategories : expenseCategories;

  return (
    <View style={styles.flex}>
      <Screen variant="stack" hasFab={selecting}>
        <Stack.Screen
          options={{
            headerRight: () => <IconButton icon="settings" accessibilityLabel={t('SMS import settings')} onPress={() => router.push('/sms/settings')} />,
          }}
        />
        {selecting ? (
          <View style={styles.heading}>
            <Text variant="bodyStrong" style={styles.flex}>
              {t('{count} selected', { count: chosen.length })}
            </Text>
            <TextButton
              label={chosen.length === pending.length ? t('Clear') : t('Select all')}
              onPress={() => setSelected(chosen.length === pending.length ? new Set() : new Set(pending.map((i) => i.message.id)))}
            />
            <TextButton label={t('Done')} onPress={stopSelecting} />
          </View>
        ) : (
          <View style={styles.heading}>
            <Text variant="caption" tone="secondary" style={styles.flex}>
              {waiting === 0 ? t('Nothing waiting') : t('{count} waiting for you', { count: waiting })}
            </Text>
            {waiting > 1 ? <TextButton label={t('Select')} onPress={() => startSelecting()} /> : null}
            <BetaBadge />
          </View>
        )}

        {!settings.smsAutoAdd && !settings.smsAutoAddTipDismissed && waiting > 0 && !selecting ? (
          <Card style={styles.tip}>
            <View style={styles.heading}>
              <Icon name="sparkles" color={colors.primary} />
              <Text variant="bodyStrong" style={styles.flex}>
                {t('Skip the daily review')}
              </Text>
              <IconButton icon="close" accessibilityLabel={t('Close')} onPress={() => void updateSettings(db, { smsAutoAddTipDismissed: true })} />
            </View>
            <Text variant="caption" tone="secondary">
              {t('Turn on “Add confident ones automatically” and messages with a known account and category are added by themselves. They stay here for a day, with Undo.')}
            </Text>
            <Button label={t('Turn on')} icon="sparkles" size="small" variant="secondary" onPress={() => void turnOnAutoAdd()} />
          </Card>
        ) : null}

        {ready.length > 1 && !selecting ? (
          <Button label={adding ? t('Adding…') : t('Add all ready ({count})', { count: ready.length })} icon="check" disabled={adding} onPress={addAll} />
        ) : null}

        {items.length === 0 ? (
          <EmptyState
            emoji="✅"
            title={t('All caught up')}
            message={t("New bank messages show up here. You'll get a notification when one arrives.")}
            actions={<Button label={scanning ? t('Checking…') : t('Check messages now')} variant="secondary" disabled={scanning} onPress={checkNow} />}
          />
        ) : (
          items.map((item) => {
            const card = (
              <SmsReviewCard
                item={item}
                accounts={accounts}
                expenseCategories={expenseCategories}
                incomeCategories={incomeCategories}
                settings={settings}
                override={overrides[item.message.id]}
              />
            );
            return item.message.status === 'pending' ? (
              <Selectable
                key={item.message.id}
                selecting={selecting}
                selected={selected.has(item.message.id)}
                onToggle={() => toggle(item.message.id)}
                onLongPress={() => (selecting ? toggle(item.message.id) : startSelecting(item.message.id))}>
                {card}
              </Selectable>
            ) : (
              <View key={item.message.id} style={selecting && styles.dimmed}>
                {card}
              </View>
            );
          })
        )}
      </Screen>
      {selecting ? (
        <SelectionBar
          disabled={chosen.length === 0 || adding}
          onCancel={cancelSelecting}
          onIgnore={ignoreChosen}
          onCategory={pickCategory}
          onAccount={() => (accounts.length === 0 ? router.push('/account/new') : setPicker('account'))}
          onAdd={() => void addChosen()}
        />
      ) : null}
      {picker === 'account' ? (
        <BulkPicker
          title={t('Account')}
          subtitle={chosen.length === 1 ? t('For 1 message') : t('For {count} messages', { count: chosen.length })}
          options={accounts.map((a) => ({ id: a.id, label: a.name, emoji: accountEmoji(a, settings.currency) }))}
          onPick={(accountId) => setForChosen({ accountId })}
          onClose={() => setPicker(null)}
        />
      ) : null}
      {picker === 'category' ? (
        <BulkPicker
          title={t('Category')}
          subtitle={chosen.length === 1 ? t('For 1 message') : t('For {count} messages', { count: chosen.length })}
          options={categories.map((c) => ({ id: c.id, label: translateBuiltIn(c.name), emoji: c.icon }))}
          onPick={(categoryId) => setForChosen({ categoryId })}
          onClose={() => setPicker(null)}
        />
      ) : null}
    </View>
  );
}

function TextButton({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} hitSlop={8} style={({ pressed }) => pressed && styles.pressed}>
      <Text variant="bodyStrong" tone="primary">
        {label}
      </Text>
    </Pressable>
  );
}

/**
 * A review card that can be picked for bulk actions: hold it to start selecting; while selecting, a tap
 * toggles it and the card's own buttons are switched off.
 */
function Selectable({
  selecting,
  selected,
  onToggle,
  onLongPress,
  children,
}: {
  selecting: boolean;
  selected: boolean;
  onToggle: () => void;
  onLongPress: () => void;
  children: ReactNode;
}) {
  const colors = useTheme();
  const t = useT();
  return (
    <Pressable
      accessibilityRole={selecting ? 'checkbox' : undefined}
      accessibilityState={selecting ? { checked: selected } : undefined}
      accessibilityHint={selecting ? undefined : t('Touch and hold to select several messages')}
      onPress={selecting ? onToggle : undefined}
      onLongPress={onLongPress}
      delayLongPress={350}>
      <View pointerEvents={selecting ? 'none' : 'auto'} style={selecting && !selected && styles.unselected}>
        {children}
      </View>
      {selecting ? (
        <>
          <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.outline, { borderColor: selected ? colors.primary : 'transparent' }]} />
          <View
            pointerEvents="none"
            style={[styles.check, { backgroundColor: selected ? colors.primary : colors.card, borderColor: selected ? colors.primary : colors.textMuted }]}>
            {selected ? <Icon name="check" size={16} color={colors.onPrimary} /> : null}
          </View>
        </>
      ) : null}
    </Pressable>
  );
}

function SelectionBar({
  disabled,
  onCancel,
  onIgnore,
  onCategory,
  onAccount,
  onAdd,
}: {
  /** Switches off every action except Cancel. */
  disabled: boolean;
  onCancel: () => void;
  onIgnore: () => void;
  onCategory: () => void;
  onAccount: () => void;
  onAdd: () => void;
}) {
  const colors = useTheme();
  const t = useT();
  const insets = useSafeAreaInsets();
  const actions: { icon: IconName; label: string; onPress: () => void; disabled: boolean }[] = [
    { icon: 'close', label: t('Cancel'), onPress: onCancel, disabled: false },
    { icon: 'eyeOff', label: t('Ignore'), onPress: onIgnore, disabled },
    { icon: 'category', label: t('Category'), onPress: onCategory, disabled },
    { icon: 'wallet', label: t('Account'), onPress: onAccount, disabled },
    { icon: 'check', label: t('Add'), onPress: onAdd, disabled },
  ];
  return (
    <Animated.View
      entering={FadeInDown.duration(200)}
      exiting={FadeOutDown.duration(150)}
      style={[styles.bar, { bottom: insets.bottom + Spacing.lg, backgroundColor: colors.primary }]}>
      {actions.map((a) => (
        <Pressable
          key={a.label}
          accessibilityRole="button"
          accessibilityState={{ disabled: a.disabled }}
          disabled={a.disabled}
          onPress={a.onPress}
          style={({ pressed }) => [styles.barAction, (pressed || a.disabled) && styles.pressed]}>
          <Icon name={a.icon} size={22} color={colors.onPrimary} />
          <Text variant="caption" tone="onPrimary" style={styles.barLabel}>
            {a.label}
          </Text>
        </Pressable>
      ))}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  heading: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  flex: {
    flex: 1,
  },
  pressed: {
    opacity: 0.5,
  },
  dimmed: {
    opacity: 0.4,
  },
  tip: {
    gap: Spacing.sm,
  },
  unselected: {
    opacity: 0.75,
  },
  outline: {
    borderWidth: 2,
    borderRadius: Radius.lg,
  },
  check: {
    position: 'absolute',
    top: Spacing.sm,
    right: Spacing.sm,
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bar: {
    position: 'absolute',
    left: Spacing.lg,
    right: Spacing.lg,
    flexDirection: 'row',
    paddingVertical: Spacing.sm,
    borderRadius: Radius.lg,
    borderCurve: 'continuous',
    boxShadow: '0 8px 24px rgba(108, 92, 231, 0.35)',
  },
  barAction: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
    paddingVertical: Spacing.xs,
  },
  barLabel: {
    fontWeight: '700',
  },
});
