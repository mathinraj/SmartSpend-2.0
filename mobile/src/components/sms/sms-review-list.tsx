import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ActivityIndicator, BackHandler, FlatList, Pressable, ScrollView, StyleSheet, View, type ScrollViewInstance } from 'react-native';
import Animated, { FadeInDown, FadeOutDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BetaBadge } from '@/components/sms/beta-badge';
import { BulkPicker } from '@/components/sms/bulk-picker';
import { SmsReviewCard } from '@/components/sms/sms-review-card';
import { TrakySays, TrakyStep } from '@/components/sms/traky';
import { TrakySettings } from '@/components/sms/traky-settings';
import { Button, IconButton } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Chip } from '@/components/ui/chip';
import { EmptyState } from '@/components/ui/empty-state';
import { Icon, type IconName } from '@/components/ui/icon';
import { ScreenHeader } from '@/components/ui/screen';
import { Text } from '@/components/ui/text';
import { Radius, Spacing, contentWidth } from '@/constants/theme';
import { listAccounts } from '@/db/accounts';
import { listCategories, UNCATEGORIZED_IDS } from '@/db/categories';
import { updateSettings } from '@/db/settings';
import { countUncategorizedCaptured, dismissSms, setSmsPicks, undoSmsAdd, type SmsPicks } from '@/db/sms';
import { useDbQuery } from '@/hooks/use-db-query';
import { useSettings } from '@/hooks/use-settings';
import { useTheme } from '@/hooks/use-theme';
import { translateBuiltIn, useT } from '@/i18n';
import { accountEmoji } from '@/lib/accounts';
import { track } from '@/lib/analytics';
import { bucket } from '@/lib/analytics-core';
import { showDialog } from '@/lib/dialog';
import { formatCurrency, formatShortDate } from '@/lib/format';
import { EMPTY_HISTORY_FILTERS, setHistoryFilters } from '@/lib/history-filters';
import { router } from '@/lib/router';
import { autoAddReady } from '@/lib/sms/ingest';
import { showSmsAddFailed } from '@/lib/sms/add-failed';
import { merchantKey } from '@/lib/sms/categorize';
import { addAllReady, addSelected, bulkCategoryKind, loadSmsReview, SmsAddError, type SmsReviewItem } from '@/lib/sms/review';
import { autoCaptureOn, scanSmsInbox } from '@/lib/sms/scan';
import type { Account, Category } from '@/types/models';

/**
 * Bank messages waiting to become transactions: the "Bank SMS" tab, and the `/sms` screen opened from
 * Settings and the "new bank transaction" notification. A virtualized list, so hundreds of messages scroll smoothly.
 */
export function SmsReviewList({ variant }: { variant: 'tab' | 'stack' }) {
  const t = useT();
  const db = useSQLiteContext();
  const colors = useTheme();
  const insets = useSafeAreaInsets();
  const settings = useSettings();
  const items = useDbQuery(loadSmsReview, ['sms_messages', 'accounts', 'categories', 'subcategories', 'sms_account_hints', 'merchant_categories', 'transactions', 'settings']);
  const accounts = useDbQuery(listAccounts, ['accounts']);
  const expenseCategories = useDbQuery(listCategories, ['categories', 'subcategories'], 'expense');
  const incomeCategories = useDbQuery(listCategories, ['categories', 'subcategories'], 'income');
  const uncategorized = useDbQuery(countUncategorizedCaptured, ['transactions']);
  const [setupOpen, setSetupOpen] = useState(false);
  const introScroll = useRef<ScrollViewInstance>(null);
  const [adding, setAdding] = useState(false);
  const [scanning, setScanning] = useState(false);
  // Selecting several messages to ignore, categorize or add together.
  const [selecting, setSelecting] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(() => new Set());
  // Picks from before this selection changed them, restored by Cancel.
  const [savedPicks, setSavedPicks] = useState<Map<string, SmsPicks>>(() => new Map());
  const [picker, setPicker] = useState<'account' | 'category' | null>(null);
  // Only these messages are shown ("Review them" after a pick made others ready).
  const [focus, setFocus] = useState<Set<string> | null>(null);

  useEffect(() => {
    if (!selecting && !focus) return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (selecting) stopSelecting();
      else setFocus(null);
      return true;
    });
    return () => subscription.remove();
  }, [selecting, focus]);

  const isTab = variant === 'tab';
  const header = isTab ? (
    <ScreenHeader
      title={t('Traky')}
      right={<IconButton icon="settings" accessibilityLabel={t('Traky settings')} onPress={() => router.push('/sms/settings')} />}
    />
  ) : null;
  const padding = {
    paddingTop: isTab ? insets.top + Spacing.lg : Spacing.lg,
    paddingBottom: (isTab ? 0 : insets.bottom) + Spacing.xxl + (selecting ? 72 : 0),
  };

  if (!settings || !items || !accounts || !expenseCategories || !incomeCategories) {
    return (
      <View style={[styles.flex, { backgroundColor: colors.background }]}>
        <View style={[styles.content, contentWidth, padding]}>{header}</View>
        <View style={styles.loading}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text variant="body" tone="secondary">
            {t('Loading bank messages…')}
          </Text>
        </View>
      </View>
    );
  }

  // The setup continues as a chat right here, and stays until its Continue, even once something is on.
  if (!autoCaptureOn(settings) || setupOpen) {
    return (
      <ScrollView ref={introScroll} style={[styles.flex, { backgroundColor: colors.background }]} contentContainerStyle={[styles.content, contentWidth, padding]}>
        {header}
        <View style={styles.intro}>
          <TrakySays step={0}>{t('Hi, I’m Traky 👋')}</TrakySays>
          <TrakySays step={1} avatar={false}>
            {t('I can add your payments from bank SMS and payment app notifications, so you don’t have to type them in. Want me to?')}
          </TrakySays>
          {setupOpen ? (
            <View onLayout={(e) => introScroll.current?.scrollTo({ y: Math.max(0, e.nativeEvent.layout.y), animated: true })}>
              <TrakySettings embedded onContinue={() => setSetupOpen(false)} />
            </View>
          ) : (
            <TrakyStep step={2}>
              <Button label={t('Set me up')} icon="sparkles" onPress={() => setSetupOpen(true)} />
            </TrakyStep>
          )}
        </View>
      </ScrollView>
    );
  }

  const pending = items.filter((i) => i.message.status === 'pending');
  const ready = pending.filter((i) => i.suggestion.ready);
  const readyIds = new Set(ready.map((i) => i.message.id));
  const waiting = pending.length;
  const chosen = pending.filter((i) => selected.has(i.message.id));
  const categoryKind = bulkCategoryKind(chosen);
  const focused = focus ? pending.filter((i) => focus.has(i.message.id)) : [];
  // Once every focused message is handled, the full list comes back.
  const focusing = focused.length > 0;
  // Automatic additions sit folded in one row above the list instead of a full card each.
  const autoAdded = items.filter((i) => i.message.status === 'auto_added');
  const shown = focusing ? focused : pending;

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

  function startSelecting(id?: string) {
    setSavedPicks(new Map());
    setSelecting(true);
    setSelected(new Set(id ? [id] : []));
  }

  async function pickForChosen(picks: Partial<SmsPicks>) {
    setPicker(null);
    const saved = new Map(savedPicks);
    for (const item of chosen) if (!saved.has(item.message.id)) saved.set(item.message.id, item.message.picks);
    setSavedPicks(saved);
    await setSmsPicks(db, chosen.map((i) => i.message.id), picks);
    track('sms_review_action', { action: picks.accountId ? 'bulk_account' : 'bulk_category', count: bucket(chosen.length) });
  }

  async function cancelSelecting() {
    stopSelecting();
    for (const [id, picks] of savedPicks) await setSmsPicks(db, [id], picks);
    setSavedPicks(new Map());
    track('sms_review_action', { action: 'bulk_cancelled' });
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

  async function run(task: () => Promise<void>) {
    setAdding(true);
    try {
      await task();
    } catch (error) {
      if (error instanceof SmsAddError) showSmsAddFailed(error.messageId, error, t('Some items could not be added'));
      else showDialog(t('Some items could not be added'), t('Please try again.'));
    } finally {
      setAdding(false);
    }
  }

  function addChosen() {
    return run(async () => {
      const { added, incomplete } = await addSelected(db, chosen);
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
    });
  }

  function addAll(list: SmsReviewItem[]) {
    return run(async () => {
      const added = await addAllReady(db, list);
      track('sms_review_action', { action: 'added_all', count: bucket(added) });
    });
  }

  /**
   * After one Add: offer the other messages from the same payee, instead of leaving them in the list. Ones
   * that only became ready because the account was learned (other payees, category guessed) are offered
   * separately, to look through rather than to add or ignore blindly.
   */
  async function offerSimilar(added: SmsReviewItem, accountId: string, readyBefore: Set<string>) {
    const merchant = added.message.parsed?.merchant;
    const key = merchant ? merchantKey(merchant) : null;
    const fresh = await loadSmsReview(db);
    const ready = fresh.filter((i) => i.message.status === 'pending' && i.suggestion.ready && i.message.id !== added.message.id);
    const samePayee = key ? ready.filter((i) => i.message.parsed?.merchant && merchantKey(i.message.parsed.merchant) === key) : [];
    if (samePayee.length > 0 && merchant) {
      const ids = samePayee.map((i) => i.message.id);
      showDialog(
        samePayee.length === 1 ? t('1 more from {payee}', { payee: merchant }) : t('{count} more from {payee}', { count: samePayee.length, payee: merchant }),
        t('What you picked also fits these messages. Add them now, look through them first, or ignore them.'),
        [
          { text: samePayee.length === 1 ? t('Add it') : t('Add all {count}', { count: samePayee.length }), onPress: () => void addAll(samePayee) },
          { text: t('Review them'), onPress: () => setFocus(new Set(ids)) },
          {
            text: t('Ignore them'),
            style: 'destructive',
            onPress: async () => {
              for (const id of ids) await dismissSms(db, id);
              track('sms_review_action', { action: 'similar_ignored', count: bucket(ids.length) });
            },
          },
          { text: t('Not now'), style: 'cancel' },
        ],
        { icon: 'sparkles' }
      );
      return;
    }
    const sameAccount = ready.filter((i) => !readyBefore.has(i.message.id));
    const parsed = added.message.parsed;
    const account = accounts?.find((a) => a.id === accountId);
    if (sameAccount.length === 0 || !parsed || !account) return;
    const where = [parsed.institution ?? added.message.senderCode, parsed.accountHint ? `••${parsed.accountHint}` : null].filter(Boolean).join(' ');
    const ids = sameAccount.map((i) => i.message.id);
    showDialog(
      sameAccount.length === 1 ? t('1 more is ready') : t('{count} more are ready', { count: sameAccount.length }),
      t('Other payees, also paid from {where}. Now that it’s set to {account}, they have an account and a guessed category. Check the categories before adding them.', {
        where,
        account: account.name,
      }),
      [
        { text: t('Review them'), onPress: () => setFocus(new Set(ids)) },
        { text: sameAccount.length === 1 ? t('Add it') : t('Add all {count}', { count: sameAccount.length }), onPress: () => void addAll(sameAccount) },
        { text: t('Not now'), style: 'cancel' },
      ],
      { icon: 'sparkles' }
    );
  }

  async function checkNow() {
    setScanning(true);
    try {
      await scanSmsInbox(db);
    } finally {
      setScanning(false);
    }
  }

  async function turnOnAutoAdd() {
    await updateSettings(db, { smsAutoAdd: true });
    track('sms_review_action', { action: 'auto_add_tip_on' });
    await autoAddReady(db);
  }

  const categories = categoryKind === 'income' ? incomeCategories : expenseCategories;

  const listHeader = (
    <View style={styles.headerBlock}>
      {header}
      {selecting ? (
        <View style={styles.row}>
          <Text variant="bodyStrong" style={styles.flex}>
            {t('{count} selected', { count: chosen.length })}
          </Text>
          <TextButton
            label={chosen.length === pending.length ? t('Clear') : t('Select all')}
            onPress={() => setSelected(chosen.length === pending.length ? new Set() : new Set(pending.map((i) => i.message.id)))}
          />
          <TextButton label={t('Done')} onPress={stopSelecting} />
        </View>
      ) : focusing ? (
        <View style={styles.row}>
          <Text variant="bodyStrong" style={styles.flex}>
            {t('{count} ready to add', { count: shown.length })}
          </Text>
          <TextButton label={t('Show all')} onPress={() => setFocus(null)} />
        </View>
      ) : (
        <View style={styles.row}>
          <Text variant="caption" tone="secondary" style={styles.flex}>
            {waiting === 0 ? t('Nothing waiting') : t('{count} waiting for you', { count: waiting })}
          </Text>
          {waiting > 1 ? <TextButton label={t('Select')} onPress={() => startSelecting()} /> : null}
          <BetaBadge />
        </View>
      )}

      {!settings.smsSmallUpiNoticeDismissed && !settings.notifyCaptureEnabled && !selecting && !focusing ? (
        <Card style={styles.tip}>
          <View style={styles.row}>
            <Icon name="info" color={colors.warning} />
            <Text variant="bodyStrong" style={styles.flex}>
              {t('Small UPI payments may not come by SMS')}
            </Text>
            <IconButton icon="close" accessibilityLabel={t('Close')} onPress={() => void updateSettings(db, { smsSmallUpiNoticeDismissed: true })} />
          </View>
          <Text variant="caption" tone="secondary">
            {t('From January 2027, banks may stop sending SMS for payments of ₹500 or less, so those won’t show up here. Keep your bank’s email alerts and your payment apps’ notifications on, and add small payments by hand for now.')}
          </Text>
        </Card>
      ) : null}

      {!settings.smsAutoAdd && !settings.smsAutoAddTipDismissed && waiting > 0 && !selecting && !focusing ? (
        <Card style={styles.tip}>
          <View style={styles.row}>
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

      {uncategorized && !selecting && !focusing ? (
        <View style={styles.row}>
          <Chip
            emoji="❔"
            label={uncategorized === 1 ? t('1 added to Uncategorized · Review') : t('{count} added to Uncategorized · Review', { count: uncategorized })}
            onPress={() => {
              setHistoryFilters({ ...EMPTY_HISTORY_FILTERS, categoryIds: Object.values(UNCATEGORIZED_IDS) });
              router.navigate('/history');
            }}
          />
        </View>
      ) : null}

      {autoAdded.length > 0 && !selecting && !focusing ? (
        <AutoAddedSummary items={autoAdded} accounts={accounts} categories={[...expenseCategories, ...incomeCategories]} currency={settings.currency} />
      ) : null}

      {(focusing ? shown.some((i) => i.suggestion.ready) : ready.length > 1) && !selecting ? (
        <Button
          label={adding ? t('Adding…') : t('Add all ready ({count})', { count: focusing ? shown.filter((i) => i.suggestion.ready).length : ready.length })}
          icon="check"
          disabled={adding}
          onPress={() => void addAll(shown)}
        />
      ) : null}
    </View>
  );

  return (
    <View style={[styles.flex, { backgroundColor: colors.background }]}>
      <FlatList
        data={shown}
        keyExtractor={(item) => item.message.id}
        ListHeaderComponent={listHeader}
        ListEmptyComponent={
          <EmptyState
            emoji="✅"
            title={t('All caught up')}
            message={t("New bank messages show up here. You'll get a notification when one arrives.")}
            actions={<Button label={scanning ? t('Checking…') : t('Check messages now')} variant="secondary" disabled={scanning} onPress={checkNow} />}
          />
        }
        ItemSeparatorComponent={Separator}
        contentContainerStyle={[styles.content, contentWidth, padding]}
        initialNumToRender={6}
        maxToRenderPerBatch={6}
        windowSize={7}
        removeClippedSubviews
        keyboardShouldPersistTaps="handled"
        renderItem={({ item }) => {
          const card = (
            <SmsReviewCard
              item={item}
              accounts={accounts}
              expenseCategories={expenseCategories}
              incomeCategories={incomeCategories}
              settings={settings}
              onAdded={(accountId) => void offerSimilar(item, accountId, readyIds)}
            />
          );
          return item.message.status === 'pending' ? (
            <Selectable
              selecting={selecting}
              selected={selected.has(item.message.id)}
              onToggle={() => toggle(item.message.id)}
              onLongPress={() => (selecting ? toggle(item.message.id) : startSelecting(item.message.id))}>
              {card}
            </Selectable>
          ) : (
            <View style={selecting && styles.dimmed}>{card}</View>
          );
        }}
      />
      {selecting ? (
        <SelectionBar
          bottom={(isTab ? 0 : insets.bottom) + Spacing.lg}
          disabled={chosen.length === 0 || adding}
          onCancel={() => void cancelSelecting()}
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
          onPick={(accountId) => void pickForChosen({ accountId })}
          onClose={() => setPicker(null)}
        />
      ) : null}
      {picker === 'category' ? (
        <BulkPicker
          title={t('Category')}
          subtitle={chosen.length === 1 ? t('For 1 message') : t('For {count} messages', { count: chosen.length })}
          options={categories.map((c) => ({ id: c.id, label: translateBuiltIn(c.name), emoji: c.icon }))}
          onPick={(categoryId) => void pickForChosen({ categoryId, subcategoryId: null })}
          onClose={() => setPicker(null)}
        />
      ) : null}
    </View>
  );
}

function Separator() {
  return <View style={styles.separator} />;
}

/** Messages added automatically in the last day: one row, opened to see each one and undo it. */
function AutoAddedSummary({ items, accounts, categories, currency }: { items: SmsReviewItem[]; accounts: Account[]; categories: Category[]; currency: string }) {
  const t = useT();
  const db = useSQLiteContext();
  const colors = useTheme();
  const [open, setOpen] = useState(false);
  const [undoing, setUndoing] = useState<string | null>(null);

  async function undo(id: string) {
    if (undoing) return;
    setUndoing(id);
    try {
      await undoSmsAdd(db, id);
      track('sms_review_action', { action: 'auto_add_undone' });
    } finally {
      setUndoing(null);
    }
  }

  return (
    <Card flush>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen(!open)}
        android_ripple={{ color: colors.border }}
        style={styles.autoHeader}>
        <View style={[styles.autoIcon, { backgroundColor: `${colors.success}22` }]}>
          <Icon name="check" size={18} color={colors.success} />
        </View>
        <View style={styles.flex}>
          <Text variant="bodyStrong">{items.length === 1 ? t('1 added automatically') : t('{count} added automatically', { count: items.length })}</Text>
          <Text variant="caption" tone="secondary">
            {t('In the last day. Open to check or undo.')}
          </Text>
        </View>
        <Icon name={open ? 'chevronUp' : 'chevronDown'} size={22} color={colors.textSecondary} />
      </Pressable>
      {open
        ? items.map(({ message, suggestion }) => {
            const txn = message.parsed;
            if (!txn) return null;
            const category = categories.find((c) => c.id === suggestion.categoryId);
            const account = accounts.find((a) => a.id === suggestion.accountId);
            const detail = [account?.name, category ? `${category.icon} ${translateBuiltIn(category.name)}` : null, formatShortDate(txn.date)].filter(Boolean).join(' · ');
            const sign = txn.kind === 'income' ? '+' : txn.kind === 'expense' ? '−' : '';
            return (
              <View key={message.id} style={[styles.autoRow, { borderTopColor: colors.border }]}>
                <View style={styles.flex}>
                  <Text variant="body" numberOfLines={1}>
                    {txn.merchant ?? txn.institution ?? message.senderCode ?? t('Payment')}
                  </Text>
                  <Text variant="caption" tone="secondary" numberOfLines={1}>
                    {detail}
                  </Text>
                </View>
                <Text variant="bodyStrong" numeric tone={txn.kind === 'income' ? 'success' : 'default'}>
                  {`${sign}${formatCurrency(txn.amountMinor / 100, currency)}`}
                </Text>
                <Pressable
                  accessibilityRole="button"
                  disabled={undoing !== null}
                  onPress={() => void undo(message.id)}
                  hitSlop={8}
                  style={({ pressed }) => [styles.undo, { backgroundColor: colors.cardMuted }, (pressed || undoing === message.id) && styles.pressed]}>
                  <Text variant="caption" tone="primary" style={styles.undoText}>
                    {t('Undo')}
                  </Text>
                </Pressable>
              </View>
            );
          })
        : null}
    </Card>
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
  bottom,
  disabled,
  onCancel,
  onIgnore,
  onCategory,
  onAccount,
  onAdd,
}: {
  bottom: number;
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
      style={[styles.bar, { bottom, backgroundColor: colors.primary }]}>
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
  intro: {
    gap: Spacing.md,
    paddingTop: Spacing.lg,
  },
  flex: {
    flex: 1,
  },
  content: {
    paddingHorizontal: Spacing.lg,
  },
  headerBlock: {
    gap: Spacing.lg,
    paddingBottom: Spacing.lg,
  },
  loading: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.md,
    paddingBottom: Spacing.xxl * 2,
  },
  separator: {
    height: Spacing.lg,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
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
  autoHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
  },
  autoIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  autoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  undo: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs + 2,
    borderRadius: Radius.pill,
  },
  undoText: {
    fontWeight: '700',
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
