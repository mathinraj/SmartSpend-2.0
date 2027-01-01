import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { Fragment, useCallback, useEffect, useRef, type ReactNode } from 'react';
import { BackHandler, Pressable, ScrollView, StyleSheet, View, type ScrollViewInstance } from 'react-native';

import { BudgetRow } from '@/components/budget-row';
import { CurrencyChip } from '@/components/currency-chip';
import { GettingStarted, SampleDataBanner, SampleDataHint } from '@/components/getting-started';
import { HomeEditBar, HomeSectionsEditor, TopCardEditor } from '@/components/home-customizer';
import { PeekButton } from '@/components/peek-button';
import { PlannedRow } from '@/components/planned-row';
import { ProfileAvatar } from '@/components/profile-avatar';
import { TransactionRow } from '@/components/transaction-row';
import { Button, IconButton } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Fab } from '@/components/ui/fab';
import { Icon, type IconName } from '@/components/ui/icon';
import { AccountAvatar } from '@/components/account-avatar';
import { ListRow } from '@/components/ui/list-row';
import { Screen } from '@/components/ui/screen';
import { SectionHeader } from '@/components/ui/section-header';
import { Text } from '@/components/ui/text';
import { Radius, Spacing } from '@/constants/theme';
import { listAccounts } from '@/db/accounts';
import { budgetUsed, listBudgets } from '@/db/budgets';
import { listPlanned } from '@/db/planned';
import { loadSample } from '@/lib/analytics';
import { hasSampleData } from '@/db/sample-data';
import { countPendingSms } from '@/db/sms';
import { getPersonBalances } from '@/db/splits';
import { getSyncState } from '@/db/sync';
import { countOwnTransactions, getPeriodSummary, listTransactions } from '@/db/transactions';
import { useDbQuery } from '@/hooks/use-db-query';
import { useSettings } from '@/hooks/use-settings';
import { useTheme } from '@/hooks/use-theme';
import { useT } from '@/i18n';
import { isCreditCard, totalBalance } from '@/lib/accounts';
import { useBalancePrivacy } from '@/lib/balance-privacy';
import { formatCurrency, greeting, monthKeyLabel, monthKeyOf, monthRange } from '@/lib/format';
import { closeHomeCustomizer, homeOrder, homeSectionVisible, openHomeCustomizer, useHomeCustomizerOpen } from '@/lib/home-customizer';
import { showCurrencyChip } from '@/lib/onboarding';
import { daysUntil } from '@/lib/planned';
import { useReminderShortcut } from '@/lib/reminder-shortcut';
import { autoCaptureOn, smsImportAvailable } from '@/lib/sms/scan';
import { useUpdateState } from '@/lib/updates';
import type { Account, HomeSection } from '@/types/models';
import { router } from '@/lib/router';

export default function HomeScreen() {
  const db = useSQLiteContext();
  const colors = useTheme();
  const t = useT();
  const settings = useSettings();
  const accounts = useDbQuery(listAccounts, ['accounts']);
  const { from, to } = monthRange(new Date());
  const month = useDbQuery(getPeriodSummary, ['transactions'], from, to, settings?.splitExpenseRecord ?? 'my_share');
  const recent = useDbQuery(
    listTransactions,
    ['transactions', 'accounts', 'categories', 'subcategories'],
    { limit: 5 }
  );

  const planned = useDbQuery(listPlanned, ['planned_payments', 'accounts', 'categories']);
  const balances = useDbQuery(getPersonBalances, ['split_entries'], settings?.splitPeople ?? []);
  const syncState = useDbQuery(getSyncState, ['sync_state']);
  const updateAvailable = useUpdateState().phase === 'available';
  const smsPending = useDbQuery(countPendingSms, ['sms_messages']);
  const ownTransactions = useDbQuery(countOwnTransactions, ['transactions']);
  const sampleLoaded = useDbQuery(hasSampleData, ['accounts']);
  const budgets = useDbQuery(listBudgets, ['budgets', 'transactions', 'categories', 'settings']);
  // The overall budget, then the category budgets closest to (or past) their limit.
  const homeBudgets = budgets
    ? [
        ...budgets.filter((b) => b.categoryId === null),
        ...budgets
          .filter((b) => b.categoryId !== null)
          .sort((a, b) => budgetUsed(b) - budgetUsed(a))
          .slice(0, 2),
      ]
    : [];

  const privacy = useBalancePrivacy(settings?.hideBalances);

  const currency = settings?.currency ?? 'INR';
  const excludeCards = (settings?.excludeCCFromBalance ?? false) && (accounts?.some(isCreditCard) ?? false);
  const total = accounts ? totalBalance(accounts, excludeCards, settings?.excludeSavingsFromBalance ?? false) : 0;
  const leadWithBalance = (settings?.homeView ?? 'balance') === 'balance';
  const showStats = settings?.showBalanceStats ?? true;
  const balanceVisible = leadWithBalance || showStats;
  const hasAccounts = (accounts?.length ?? 0) > 0;
  const showSplit = settings?.showSplitOnHome ?? true;
  const customizing = useHomeCustomizerOpen();
  const reminderShortcut = useReminderShortcut();
  const scrollRef = useRef<ScrollViewInstance>(null);

  // Customizing starts from the top card, so its options are the first thing in view.
  useEffect(() => {
    if (!customizing) return;
    scrollRef.current?.scrollTo({ y: 0, animated: true });
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      closeHomeCustomizer();
      return true;
    });
    return () => subscription.remove();
  }, [customizing]);
  // Leaving Home (another tab, Settings) ends customizing.
  useFocusEffect(useCallback(() => closeHomeCustomizer, []));
  const activePlanned = planned?.filter((p) => p.enabled) ?? [];
  const duePlanned = activePlanned.filter((p) => daysUntil(p.nextDate) <= 3);
  const overdueCount = activePlanned.filter((p) => daysUntil(p.nextDate) < 0).length;
  const owedToYou = balances?.filter((b) => b.balance > 0).reduce((sum, b) => sum + b.balance, 0) ?? 0;
  const youOwe = balances?.filter((b) => b.balance < 0).reduce((sum, b) => sum - b.balance, 0) ?? 0;
  const splitSubtitle =
    owedToYou > 0
      ? t('{amount} owed to you', { amount: formatCurrency(owedToYou, currency) })
      : youOwe > 0
        ? t('You owe {amount}', { amount: formatCurrency(youOwe, currency) })
        : t('All settled');
  const plannedSubtitle =
    overdueCount > 0
      ? t('{count} overdue', { count: overdueCount })
      : duePlanned.length > 0
        ? t('{count} due soon', { count: duePlanned.length })
        : t('{count} active', { count: activePlanned.length });
  const isEmpty = accounts?.length === 0 && recent?.length === 0;
  // New users (set up on 2.4 or later) get the checklist until they close it or finish every step.
  const showGuide = Boolean(settings?.onboardedAt) && !settings?.guideDismissed;
  // Android always has the Bank SMS tab, so Accounts is a header button (see the tabs layout).
  const smsTab = smsImportAvailable;
  const addTransaction = () => router.push(accounts?.length === 0 ? '/account/new' : '/transaction/new');

  // Each section below the top card, shown in the order chosen in "Customize home".
  const sections: Record<HomeSection, ReactNode> = {
    accounts: hasAccounts ? (
      <Fragment key="accounts">
        <SectionHeader title={t('Accounts')} actionLabel={t('See all')} onAction={() => (smsTab ? router.push('/account') : router.navigate('/accounts'))} />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.strip} contentContainerStyle={styles.stripContent}>
          {accounts!.map((a) => (
            <AccountCard key={a.id} account={a} currency={currency} balance={privacy.formatBalance(a.balance, currency)} />
          ))}
        </ScrollView>
      </Fragment>
    ) : null,
    shortcuts: (
      <View key="shortcuts" style={styles.tiles}>
        <Tile emoji="🗓️" title={t('Planned')} subtitle={plannedSubtitle} alert={overdueCount > 0} onPress={() => router.push('/planned')} />
        {showSplit ? <Tile emoji="🤝" title={t('Split money')} subtitle={splitSubtitle} onPress={() => router.push('/splits')} /> : null}
      </View>
    ),
    due:
      duePlanned.length > 0 ? (
        <Fragment key="due">
          <SectionHeader title={t('Payments due')} actionLabel={t('See all')} onAction={() => router.push('/planned')} />
          <Card flush>
            {duePlanned.slice(0, 3).map((p, i) => (
              <PlannedRow key={p.id} payment={p} currency={currency} db={db} divider={i > 0} />
            ))}
          </Card>
        </Fragment>
      ) : null,
    budgets:
      homeBudgets.length > 0 ? (
        <Fragment key="budgets">
          <SectionHeader title={t('Budgets')} actionLabel={t('See all')} onAction={() => router.push('/budgets')} />
          <Card flush>
            {homeBudgets.map((b, i) => (
              <BudgetRow key={b.id} budget={b} currency={currency} divider={i > 0} onPress={() => router.push('/budgets')} />
            ))}
          </Card>
        </Fragment>
      ) : null,
    recent: isEmpty ? null : (
      <Fragment key="recent">
        <SectionHeader title={t('Recent transactions')} actionLabel={t('See all')} onAction={() => router.navigate('/history')} />
        <Card flush>
          {recent?.length ? (
            recent.map((tx, i) => <TransactionRow key={tx.id} transaction={tx} currency={currency} divider={i > 0} />)
          ) : (
            <Text tone="secondary" style={styles.emptyList}>
              {t('No transactions yet.')}
            </Text>
          )}
        </Card>
      </Fragment>
    ),
  };

  return (
    <View style={styles.root} collapsable={false}>
      <Screen
        scrollRef={scrollRef}
        title={settings?.profileName ?? t('Welcome')}
        subtitle={greeting()}
        hasFab
        headerLeft={
          <Pressable accessibilityRole="button" accessibilityLabel={t('Profile')} onPress={() => router.push('/profile')}>
            <ProfileAvatar size={48} photoUri={settings?.profilePhotoUri} avatarId={settings?.avatarId} fallbackUri={syncState?.account?.photo} />
          </Pressable>
        }
        headerRight={
          <View style={styles.headerActions}>
            {showCurrencyChip(settings) && settings ? (
              <CurrencyChip code={settings.currency} onPress={() => router.push('/currency')} />
            ) : null}
            {reminderShortcut ? (
              <View>
                <IconButton icon="bell" accessibilityLabel={t('Reminder settings')} onPress={() => router.push('/reminders')} />
                {/* A small gear so the bell reads as "reminder settings", not notifications. */}
                <View pointerEvents="none" style={[styles.gearBadge, { backgroundColor: colors.primary, borderColor: colors.background }]}>
                  <Icon name="settings" size={11} color={colors.onPrimary} />
                </View>
              </View>
            ) : null}
            {smsTab ? <IconButton icon="wallet" accessibilityLabel={t('Accounts')} onPress={() => router.push('/account')} /> : null}
            <View>
            <IconButton
              icon="settings"
              accessibilityLabel={updateAvailable ? t('Settings, update available') : t('Settings')}
              onPress={() => router.push('/settings')}
            />
            {updateAvailable ? <View style={[styles.updateDot, { backgroundColor: colors.danger, borderColor: colors.background }]} /> : null}
            </View>
          </View>
        }>
        <Pressable
          onLongPress={openHomeCustomizer}
          accessibilityHint={t('Touch and hold to customize Home')}
          style={[styles.balanceCard, { backgroundColor: colors.primary }]}>
          <View style={styles.cardHeader}>
            <Text tone="onPrimary" style={[styles.dim, styles.flex]}>
              {leadWithBalance ? t('Total balance') : t('Spent this month')}
            </Text>
            {privacy.canPeek && balanceVisible ? (
              <PeekButton hidden={privacy.hidden} onPress={privacy.togglePeek} color={colors.onPrimary} />
            ) : null}
          </View>
          <Text variant="display" tone="onPrimary" numeric adjustsFontSizeToFit numberOfLines={1}>
            {leadWithBalance ? privacy.formatBalance(total, currency) : formatCurrency(month?.expense ?? 0, currency)}
          </Text>
          <Text variant="caption" tone="onPrimary" style={styles.dim}>
            {monthKeyLabel(monthKeyOf(new Date()))}
            {excludeCards && balanceVisible ? ` · ${t('Balance excludes credit cards')}` : ''}
          </Text>
          {showStats ? (
            <View style={styles.statsRow}>
              <Stat label={t('Income')} icon="income" value={formatCurrency(month?.income ?? 0, currency)} />
              {leadWithBalance ? (
                <Stat label={t('Expenses')} icon="expense" value={formatCurrency(month?.expense ?? 0, currency)} />
              ) : (
                <Stat label={t('Balance')} icon="wallet" value={privacy.formatBalance(total, currency)} />
              )}
            </View>
          ) : null}
        </Pressable>
        {customizing && settings ? <TopCardEditor settings={settings} /> : null}

        {settings && autoCaptureOn(settings) && smsPending && !customizing ? (
          <Card flush>
            <ListRow
              leading={<Icon name="traky" color={colors.primary} />}
              title={smsPending === 1 ? t('Traky found 1 payment to review') : t('Traky found {count} payments to review', { count: smsPending })}
              subtitle={t('From bank SMS and app notifications')}
              onPress={() => router.navigate('/bank')}
            />
          </Card>
        ) : null}

        {showGuide && isEmpty && !settings?.sampleHintDismissed && !customizing ? <SampleDataHint /> : null}
        {sampleLoaded && !customizing ? <SampleDataBanner /> : null}

        {showGuide && settings && !customizing ? <GettingStarted settings={settings} collapsed={Boolean(sampleLoaded)} /> : null}

        {isEmpty && !showGuide && !customizing ? (
          <EmptyState
            emoji="🪙"
            title={t('Start tracking')}
            message={t('Add the bank account, card, cash, or wallet you spend from. Or load sample data to explore.')}
            actions={
              <>
                <Button label={t('Add account')} icon="add" onPress={() => router.push('/account/new')} />
                <Button
                  label={t('Load sample data')}
                  icon="sparkles"
                  variant="secondary"
                  onPress={() => loadSample(db, 'home')}
                />
              </>
            }
          />
        ) : null}

        {customizing && settings ? (
          <HomeSectionsEditor settings={settings} sections={sections} />
        ) : (
          homeOrder(settings).map((section) => (homeSectionVisible(settings, section) ? sections[section] : null))
        )}

        {isEmpty || customizing ? null : (
          <Pressable
            accessibilityRole="button"
            onPress={openHomeCustomizer}
            hitSlop={8}
            style={({ pressed }) => [styles.customizeLink, { backgroundColor: colors.card, boxShadow: colors.shadow }, pressed && styles.pressed]}>
            <Icon name="edit" size={18} color={colors.primary} />
            <Text variant="bodyStrong" tone="primary">
              {t('Customize home')}
            </Text>
          </Pressable>
        )}
      </Screen>
      {customizing ? (
        <HomeEditBar />
      ) : (
        <Fab
          accessibilityLabel={accounts?.length === 0 ? t('Add account') : t('Add transaction')}
          // Spelled out until the user has added a transaction of their own.
          label={ownTransactions === 0 ? (accounts?.length === 0 ? t('Add account') : t('Add transaction')) : undefined}
          onPress={addTransaction}
        />
      )}
    </View>
  );
}

interface TileProps {
  emoji: string;
  title: string;
  subtitle: string;
  alert?: boolean;
  onPress: () => void;
}

function Tile({ emoji, title, subtitle, alert, onPress }: TileProps) {
  const colors = useTheme();
  return (
    <Card flush style={styles.tile}>
      <Pressable
        accessibilityRole="button"
        onPress={onPress}
        android_ripple={{ color: colors.border }}
        style={styles.tileInner}>
        <Text style={styles.tileEmoji}>{emoji}</Text>
        <Text variant="bodyStrong">{title}</Text>
        <Text variant="caption" tone={alert ? 'danger' : 'secondary'} numberOfLines={1}>
          {subtitle}
        </Text>
      </Pressable>
    </Card>
  );
}

function AccountCard({ account, currency, balance }: { account: Account; currency: string; balance: string }) {
  const colors = useTheme();
  return (
    <Card flush style={styles.accountCard}>
      <Pressable
        accessibilityRole="button"
        onPress={() => router.push(`/account/${account.id}`)}
        android_ripple={{ color: colors.border }}
        style={styles.accountInner}>
        <AccountAvatar account={account} currency={currency} />
        <Text variant="caption" tone="secondary" numberOfLines={1}>
          {account.name}
        </Text>
        <Text
          variant="bodyStrong"
          tone={account.balance < 0 ? 'danger' : 'default'}
          numeric
          numberOfLines={1}
          adjustsFontSizeToFit>
          {balance}
        </Text>
      </Pressable>
    </Card>
  );
}

function Stat({ label, icon, value }: { label: string; icon: IconName; value: string }) {
  const colors = useTheme();
  return (
    <View style={styles.stat}>
      <View style={styles.statIcon}>
        <Icon name={icon} size={16} color={colors.onPrimary} />
      </View>
      <View style={styles.statText}>
        <Text variant="caption" tone="onPrimary" style={styles.dim}>
          {label}
        </Text>
        <Text variant="bodyStrong" tone="onPrimary" numeric numberOfLines={1} adjustsFontSizeToFit>
          {value}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  updateDot: {
    position: 'absolute',
    top: 2,
    right: 2,
    width: 12,
    height: 12,
    borderRadius: 6,
    borderWidth: 2,
  },
  gearBadge: {
    position: 'absolute',
    top: -2,
    right: -2,
    width: 19,
    height: 19,
    borderRadius: 10,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  root: {
    flex: 1,
  },
  balanceCard: {
    borderRadius: Radius.xl,
    borderCurve: 'continuous',
    padding: Spacing.xl,
    gap: Spacing.xs,
    boxShadow: '0 8px 24px rgba(108, 92, 231, 0.3)',
  },
  dim: {
    opacity: 0.85,
  },
  flex: {
    flex: 1,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 36,
  },
  strip: {
    marginHorizontal: -Spacing.lg,
  },
  stripContent: {
    paddingHorizontal: Spacing.lg,
    gap: Spacing.md,
  },
  accountCard: {
    width: 136,
  },
  accountInner: {
    padding: Spacing.md,
    gap: Spacing.xs,
  },
  statsRow: {
    flexDirection: 'row',
    gap: Spacing.md,
    marginTop: Spacing.lg,
  },
  stat: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    padding: Spacing.md,
    borderRadius: Radius.md,
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
  },
  statIcon: {
    width: 28,
    height: 28,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
  },
  statText: {
    flex: 1,
  },
  tiles: {
    flexDirection: 'row',
    gap: Spacing.md,
  },
  tile: {
    flex: 1,
  },
  tileInner: {
    padding: Spacing.lg,
    gap: 2,
  },
  tileEmoji: {
    fontSize: 24,
    lineHeight: 30,
    marginBottom: Spacing.xs,
  },
  emptyList: {
    padding: Spacing.lg,
    textAlign: 'center',
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  customizeLink: {
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderRadius: Radius.pill,
    marginTop: Spacing.sm,
  },
  pressed: {
    opacity: 0.7,
  },
});
