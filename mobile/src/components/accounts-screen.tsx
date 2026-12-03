import { Stack } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { Fragment, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { PeekButton } from '@/components/peek-button';
import { Button, IconButton } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Fab } from '@/components/ui/fab';
import { AccountAvatar } from '@/components/account-avatar';
import { ListRow } from '@/components/ui/list-row';
import { DraggableList, moveKey, usePendingOrder } from '@/components/ui/draggable-list';
import { Screen } from '@/components/ui/screen';
import { SectionHeader } from '@/components/ui/section-header';
import { Text } from '@/components/ui/text';
import { Icon } from '@/components/ui/icon';
import { Radius, Spacing } from '@/constants/theme';
import { listAccounts, setAccountOrder } from '@/db/accounts';
import { loadSample } from '@/lib/analytics';
import { useDbQuery } from '@/hooks/use-db-query';
import { useSettings } from '@/hooks/use-settings';
import { useTheme } from '@/hooks/use-theme';
import { t, translateBuiltIn, useT } from '@/i18n';
import { openAccountAnalytics, openAccountHistory } from '@/lib/account-links';
import { ACCOUNT_TYPE_LABELS, isCreditCard, subTypeLabel } from '@/lib/accounts';
import { useBalancePrivacy } from '@/lib/balance-privacy';
import { showDialog } from '@/lib/dialog';
import { formatCurrency } from '@/lib/format';
import type { Account, CustomAccountType } from '@/types/models';
import { router } from '@/lib/router';

const BUILT_IN_ORDER = ['bank', 'card', 'cash', 'wallet'] as const;

interface AccountGroup {
  key: string;
  title: string;
  accounts: Account[];
}

/** Built-in types first, then each custom type, then custom accounts without a (known) type. */
function groupAccounts(accounts: Account[], customTypes: CustomAccountType[]): AccountGroup[] {
  const known = new Set(customTypes.map((t) => t.id));
  return [
    ...BUILT_IN_ORDER.map((type) => ({
      key: type,
      title: translateBuiltIn(ACCOUNT_TYPE_LABELS[type]),
      accounts: accounts.filter((a) => a.type === type),
    })),
    ...customTypes.map((t) => ({
      key: t.id,
      title: t.label,
      accounts: accounts.filter((a) => a.type === 'custom' && a.customTypeId === t.id),
    })),
    {
      key: 'custom',
      title: translateBuiltIn(ACCOUNT_TYPE_LABELS.custom),
      accounts: accounts.filter((a) => a.type === 'custom' && !(a.customTypeId && known.has(a.customTypeId))),
    },
  ].filter((g) => g.accounts.length > 0);
}

function describe(account: Account, currency: string): string | null {
  if (isCreditCard(account) && account.creditLimit) {
    return t('Limit {amount}', { amount: formatCurrency(account.creditLimit, currency) });
  }
  const subType = subTypeLabel(account);
  return subType ? translateBuiltIn(subType) : null;
}

/** The Accounts tab, also opened as a stack screen from the transaction form (`/account`). */
export function AccountsScreen({ variant }: { variant: 'tab' | 'stack' }) {
  const db = useSQLiteContext();
  const colors = useTheme();
  const t = useT();
  const settings = useSettings();
  const [accounts, setOrder] = usePendingOrder(
    useDbQuery(listAccounts, ['accounts']),
    (a) => a.id
  );
  const privacy = useBalancePrivacy(settings?.hideBalances);
  const [reordering, setReordering] = useState(false);
  const currency = settings?.currency ?? 'INR';

  const assets = accounts?.filter((a) => a.balance >= 0).reduce((sum, a) => sum + a.balance, 0) ?? 0;
  const liabilities = accounts?.filter((a) => a.balance < 0).reduce((sum, a) => sum + a.balance, 0) ?? 0;
  const groups = groupAccounts(accounts ?? [], settings?.customAccountTypes ?? []);

  function showAccountMenu(account: Account) {
    showDialog(account.name, undefined, [
      { text: t('View transactions'), onPress: () => openAccountHistory(account.id) },
      { text: t('View analytics'), onPress: () => openAccountAnalytics(account.id) },
      { text: t('Edit account'), onPress: () => router.push(`/account/${account.id}`) },
      { text: t('Cancel'), style: 'cancel' },
    ]);
  }

  function move(group: AccountGroup, from: number, to: number) {
    const ids = moveKey(group.accounts.map((a) => a.id), from, to);
    const order = groups.flatMap((g) => (g.key === group.key ? ids : g.accounts.map((a) => a.id)));
    setOrder(order);
    void setAccountOrder(db, order);
  }

  function renderRow(account: Account, i: number, trailing: ReactNode) {
    return (
      <ListRow
        divider={i > 0}
        onPress={reordering ? undefined : () => router.push(`/account/${account.id}`)}
        leading={<AccountAvatar account={account} currency={currency} />}
        title={account.name}
        subtitle={describe(account, currency)}
        trailing={trailing}
      />
    );
  }

  const reorderButton =
    (accounts?.length ?? 0) > 1 ? (
      <IconButton
        icon={reordering ? 'check' : 'reorder'}
        accessibilityLabel={reordering ? t('Done reordering') : t('Reorder accounts')}
        onPress={() => setReordering(!reordering)}
      />
    ) : undefined;

  return (
    <View style={styles.root} collapsable={false}>
      {variant === 'stack' ? <Stack.Screen options={{ headerRight: () => reorderButton }} /> : null}
      <Screen
        variant={variant}
        title={variant === 'tab' ? t('Accounts') : undefined}
        hasFab={!reordering}
        headerRight={variant === 'tab' ? reorderButton : undefined}>
        {reordering ? (
          <Text tone="secondary">{t('Hold ≡ and drag to change the order within each group. Tap ✓ when you’re done.')}</Text>
        ) : (
          <Card style={styles.summary}>
            <View style={styles.summaryItem}>
              <Text variant="label" tone="secondary">
                {t('Assets')}
              </Text>
              <Text variant="heading" tone="success" numeric numberOfLines={1} adjustsFontSizeToFit>
                {privacy.formatBalance(assets, currency)}
              </Text>
            </View>
            <View style={styles.summaryItem}>
              <Text variant="label" tone="secondary">
                {t('Liabilities')}
              </Text>
              <Text variant="heading" tone="danger" numeric numberOfLines={1} adjustsFontSizeToFit>
                {privacy.formatBalance(Math.abs(liabilities), currency)}
              </Text>
            </View>
            {privacy.canPeek ? (
              <PeekButton hidden={privacy.hidden} onPress={privacy.togglePeek} color={colors.textSecondary} />
            ) : null}
          </Card>
        )}

        {accounts?.length === 0 ? (
          <EmptyState
            emoji="🏦"
            title={t('No accounts yet')}
            message={t('Add the bank accounts, cards, cash, and wallets you want to track.')}
            actions={
              <>
                <Button label={t('Add account')} icon="add" onPress={() => router.push('/account/new')} />
                <Button
                  label={t('Load sample data')}
                  icon="sparkles"
                  variant="secondary"
                  onPress={() => loadSample(db, 'accounts')}
                />
              </>
            }
          />
        ) : null}

        {groups.map((group) => (
          <View key={group.key} style={styles.group}>
            <SectionHeader title={group.title} />
            <Card flush>
              {reordering ? (
                <DraggableList
                  flush
                  items={group.accounts}
                  keyOf={(a) => a.id}
                  labelOf={(a) => a.name}
                  onReorder={(from, to) => move(group, from, to)}
                  renderItem={renderRow}
                />
              ) : (
                group.accounts.map((account, i) => (
                  <Fragment key={account.id}>
                    {renderRow(
                      account,
                      i,
                      <View style={styles.trailingRow}>
                        <View style={styles.trailing}>
                          <Text variant="bodyStrong" tone={account.balance < 0 ? 'danger' : 'default'} numeric>
                            {privacy.formatBalance(account.balance, currency)}
                          </Text>
                          {isCreditCard(account) && account.balance < 0 ? (
                            <Pressable
                              accessibilityRole="button"
                              hitSlop={8}
                              onPress={() => router.push({ pathname: '/account/pay-bill', params: { id: account.id } })}>
                              <Text variant="caption" tone="primary" style={styles.link}>
                                {t('Pay bill')}
                              </Text>
                            </Pressable>
                          ) : null}
                        </View>
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel={t('{name} options', { name: account.name })}
                          hitSlop={{ top: 12, bottom: 12, left: 6, right: 10 }}
                          onPress={() => showAccountMenu(account)}
                          style={({ pressed }) => [styles.more, pressed && { backgroundColor: colors.border }]}>
                          <Icon name="more" size={20} color={colors.textSecondary} />
                        </Pressable>
                      </View>
                    )}
                  </Fragment>
                ))
              )}
            </Card>
          </View>
        ))}
      </Screen>
      {reordering ? null : <Fab accessibilityLabel={t('Add account')} onPress={() => router.push('/account/new')} />}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  summary: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.lg,
  },
  summaryItem: {
    flex: 1,
    gap: Spacing.xs,
  },
  group: {
    gap: Spacing.lg,
  },
  trailingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  trailing: {
    alignItems: 'flex-end',
    gap: 2,
  },
  more: {
    width: 32,
    height: 32,
    marginRight: -Spacing.sm,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  link: {
    fontWeight: '700',
  },
});
