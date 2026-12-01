import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Chip, ChipGroup } from '@/components/ui/chip';
import { EmptyState } from '@/components/ui/empty-state';
import { FormScreen } from '@/components/ui/form-screen';
import { PickerButton } from '@/components/ui/picker-button';
import { Screen } from '@/components/ui/screen';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { Text } from '@/components/ui/text';
import { Field, Input, TextField } from '@/components/ui/text-field';
import { getCurrency } from '@/constants/currencies';
import { Spacing } from '@/constants/theme';
import { listAccounts } from '@/db/accounts';
import { listCategories } from '@/db/categories';
import { updateSettings } from '@/db/settings';
import { addSplitExpense, equalShare, type SplitShare } from '@/db/splits';
import { addTransaction, updateTransaction, type NewTransaction } from '@/db/transactions';
import { useDbQuery } from '@/hooks/use-db-query';
import { useSettings } from '@/hooks/use-settings';
import { useTheme } from '@/hooks/use-theme';
import { tKey, translateBuiltIn, useT } from '@/i18n';
import { accountEmoji } from '@/lib/accounts';
import { track } from '@/lib/analytics';
import { maybeAskForReview } from '@/lib/review-prompt';
import { showDialog } from '@/lib/dialog';
import {
  formatCurrency,
  formatDayLabel,
  formatTime,
  fromDateTimeKeys,
  parseAmount,
  sanitizeAmountInput,
  toDateKey,
  toTimeKey,
} from '@/lib/format';
import { pickDate, pickTime } from '@/lib/pickers';
import type { TransactionListItem, TransactionType } from '@/types/models';

const TYPE_OPTIONS: { value: TransactionType; label: string }[] = [
  { value: 'expense', label: tKey('Expense') },
  { value: 'income', label: tKey('Income') },
  { value: 'transfer', label: tKey('Transfer') },
];

const SPLIT_MODE_OPTIONS: { value: 'equal' | 'custom'; label: string }[] = [
  { value: 'equal', label: tKey('Split equally') },
  { value: 'custom', label: tKey('Custom amounts') },
];

export interface TransactionFormProps {
  /** The transaction being edited; omit to create a new one. */
  initial?: TransactionListItem;
  defaultType?: TransactionType;
  /** Prefills a new transaction (e.g. from a bank SMS); its `source` and `sourceRef` are saved with it. */
  draft?: Partial<NewTransaction>;
  /** Runs after a new transaction is saved, before the screen closes. */
  onSaved?: (id: string) => Promise<void>;
}

export function TransactionForm({ initial, defaultType = 'expense', draft, onSaved }: TransactionFormProps) {
  const t = useT();
  const db = useSQLiteContext();
  const colors = useTheme();
  const settings = useSettings();
  const accounts = useDbQuery(listAccounts, ['accounts']);
  const expenseCategories = useDbQuery(listCategories, ['categories', 'subcategories'], 'expense');
  const incomeCategories = useDbQuery(listCategories, ['categories', 'subcategories'], 'income');

  const start = initial ?? draft;
  const [type, setType] = useState<TransactionType>(start?.type ?? defaultType);
  const [amount, setAmount] = useState(start?.amount ? String(start.amount) : '');
  const [accountId, setAccountId] = useState(start?.accountId ?? null);
  const [fromAccountId, setFromAccountId] = useState(start?.fromAccountId ?? null);
  const [toAccountId, setToAccountId] = useState(start?.toAccountId ?? null);
  const [categoryId, setCategoryId] = useState(start?.categoryId ?? null);
  const [subcategoryId, setSubcategoryId] = useState(start?.subcategoryId ?? null);
  const [date, setDate] = useState(start?.date ?? toDateKey(new Date()));
  const [time, setTime] = useState(start?.time !== undefined ? start.time : toTimeKey(new Date()));
  const [note, setNote] = useState(start?.note ?? '');
  const [splitWith, setSplitWith] = useState<string[]>([]);
  const [splitMode, setSplitMode] = useState<'equal' | 'custom'>('equal');
  const [customShares, setCustomShares] = useState<Record<string, string>>({});
  const [paymentApp, setPaymentApp] = useState(initial?.paymentApp ?? null);
  const [addingApp, setAddingApp] = useState(false);
  const [newApp, setNewApp] = useState('');
  const [saving, setSaving] = useState(false);

  if (!accounts || !expenseCategories || !incomeCategories) return null;

  if (accounts.length === 0) {
    return (
      <Screen variant="stack">
        <EmptyState
          emoji="🏦"
          title={t('Add an account first')}
          message={t('Transactions are recorded against a bank account, card, cash, or wallet.')}
          actions={<Button label={t('Add account')} icon="add" onPress={() => router.replace('/account/new')} />}
        />
      </Screen>
    );
  }

  // Fall back to sensible defaults until the user picks something explicitly.
  const resolvedAccountId = accountId ?? accounts[0].id;
  const resolvedFromId = fromAccountId ?? accounts[0].id;
  const resolvedToId = toAccountId ?? accounts.find((a) => a.id !== resolvedFromId)?.id ?? null;

  const categories = type === 'income' ? incomeCategories : expenseCategories;
  const category = categories.find((c) => c.id === categoryId);
  const value = parseAmount(amount);
  const currency = settings?.currency ?? 'INR';
  const currencySymbol = getCurrency(currency)?.symbol ?? '';
  const people = settings?.splitPeople ?? [];
  // Splits are created with the expense; editing one later doesn't rewrite the shares.
  const canSplit = type === 'expense' && !initial;
  const splitPeople = canSplit ? splitWith.filter((p) => people.includes(p)) : [];
  const shares: SplitShare[] = splitPeople.map((person) => ({
    person,
    amount: splitMode === 'equal' ? equalShare(value, splitPeople.length) : parseAmount(customShares[person] ?? ''),
  }));
  const othersTotal = Math.round(shares.reduce((sum, s) => sum + s.amount, 0) * 100) / 100;
  const deductMyShare = settings?.splitBankDeduction === 'my_share';

  function toggleSplitPerson(person: string) {
    setSplitWith((current) => (current.includes(person) ? current.filter((p) => p !== person) : [...current, person]));
  }

  function splitProblem(): string | null {
    if (shares.length === 0 || splitMode === 'equal') return null;
    const missing = shares.find((s) => s.amount <= 0);
    if (missing) return t("Enter {person}'s share", { person: missing.person });
    if (othersTotal > value) return t('Shares are more than the amount');
    return null;
  }

  function validationProblem(): string | null {
    if (value <= 0) return t('Enter an amount');
    if (initial?.isSplit && value < (initial.splitAmount ?? 0)) {
      return t("Amount can't be less than others' shares");
    }
    if (type === 'transfer') {
      if (!accounts?.some((a) => a.id === resolvedFromId) || !accounts?.some((a) => a.id === resolvedToId)) {
        return t('Choose both accounts');
      }
      if (resolvedFromId === resolvedToId) return t('Choose two different accounts');
      return null;
    }
    if (!accounts?.some((a) => a.id === resolvedAccountId)) return t('Choose an account');
    if (!category) return t('Choose a category');
    return splitProblem();
  }
  const problem = validationProblem();

  function changeType(next: TransactionType) {
    if (next === type) return;
    setType(next);
    setCategoryId(null);
    setSubcategoryId(null);
  }

  function selectCategory(id: string) {
    setCategoryId(id);
    setSubcategoryId(null);
  }

  const trackApp = settings?.trackPaymentApp ?? true;
  const paymentApps = settings?.paymentApps ?? [];
  // An app saved on this transaction but since removed from the list still shows, so it can be kept.
  const appChoices = paymentApp && !paymentApps.includes(paymentApp) ? [...paymentApps, paymentApp] : paymentApps;

  async function addPaymentApp() {
    const name = newApp.trim();
    if (!name) return;
    if (!paymentApps.some((a) => a.toLowerCase() === name.toLowerCase())) {
      await updateSettings(db, { paymentApps: [...paymentApps, name] });
    }
    setPaymentApp(paymentApps.find((a) => a.toLowerCase() === name.toLowerCase()) ?? name);
    setNewApp('');
    setAddingApp(false);
  }

  async function save() {
    if (problem || saving) return;
    setSaving(true);
    const isTransfer = type === 'transfer';
    const input: NewTransaction = {
      type,
      amount: value,
      accountId: isTransfer ? null : resolvedAccountId,
      fromAccountId: isTransfer ? resolvedFromId : null,
      toAccountId: isTransfer ? resolvedToId : null,
      categoryId: isTransfer ? null : categoryId,
      subcategoryId: type === 'expense' ? subcategoryId : null,
      note: note.trim() || null,
      date,
      time,
      isSplit: initial?.isSplit ?? false,
      splitAmount: initial?.splitAmount ?? null,
      deductMyShare: initial?.deductMyShare ?? false,
      source: initial?.source ?? draft?.source ?? 'manual',
      sourceRef: initial?.sourceRef ?? draft?.sourceRef ?? null,
      paymentApp: trackApp ? paymentApp : (initial?.paymentApp ?? null),
    };
    try {
      if (initial) {
        await updateTransaction(db, initial.id, input);
      } else {
        const id = shares.length > 0 ? await addSplitExpense(db, { ...input, deductMyShare }, shares) : await addTransaction(db, input);
        track('transaction_added', { type, source: input.source === 'sms' ? 'sms_edited' : shares.length > 0 ? 'split' : 'manual' });
        await onSaved?.(id);
      }
      router.back();
      if (!initial) void maybeAskForReview(db);
    } catch (error) {
      setSaving(false);
      showDialog(t('Could not save'), error instanceof Error ? error.message : String(error));
    }
  }

  const splitAmounts = {
    owed: formatCurrency(othersTotal, currency),
    share: formatCurrency(Math.max(value - othersTotal, 0), currency),
  };
  const amountColor = type === 'income' ? colors.success : type === 'transfer' ? colors.info : colors.text;

  return (
    <FormScreen
      footer={
        <Button
          label={problem ?? (initial ? t('Save changes') : t('Save'))}
          icon={problem ? undefined : 'check'}
          disabled={!!problem || saving}
          onPress={save}
        />
      }>
      <SegmentedControl options={TYPE_OPTIONS.map((o) => ({ ...o, label: t(o.label) }))} value={type} onChange={changeType} />

      <Card style={styles.amountCard}>
        <Text variant="label" tone="secondary">
          {t('Amount')}
        </Text>
        <View style={styles.amountRow}>
          <Text style={[styles.amountText, { color: amountColor }]}>{currencySymbol}</Text>
          <TextInput
            value={amount}
            onChangeText={(text) => setAmount(sanitizeAmountInput(text))}
            placeholder="0"
            placeholderTextColor={colors.textMuted}
            cursorColor={colors.primary}
            keyboardType="decimal-pad"
            autoFocus={!start}
            style={[styles.amountText, styles.amountInput, { color: amountColor }]}
            accessibilityLabel={t('Amount')}
          />
        </View>
      </Card>

      {type === 'transfer' ? (
        <>
          <Field label={t('From')}>
            <ChipGroup>
              {accounts.map((a) => (
                <Chip
                  key={a.id}
                  label={a.name}
                  emoji={accountEmoji(a, currency)}
                  selected={a.id === resolvedFromId}
                  onPress={() => setFromAccountId(a.id)}
                />
              ))}
            </ChipGroup>
          </Field>
          <Field label={t('To')}>
            <ChipGroup>
              {accounts.map((a) => (
                <Chip
                  key={a.id}
                  label={a.name}
                  emoji={accountEmoji(a, currency)}
                  selected={a.id === resolvedToId}
                  onPress={() => setToAccountId(a.id)}
                />
              ))}
            </ChipGroup>
          </Field>
        </>
      ) : (
        <>
          <Field label={t('Account')}>
            <ChipGroup>
              {accounts.map((a) => (
                <Chip
                  key={a.id}
                  label={a.name}
                  emoji={accountEmoji(a, currency)}
                  selected={a.id === resolvedAccountId}
                  onPress={() => setAccountId(a.id)}
                />
              ))}
            </ChipGroup>
          </Field>
          <Field
            label={t('Category')}
            action={{
              icon: 'edit',
              accessibilityLabel: t('Manage categories'),
              onPress: () => router.push({ pathname: '/categories', params: { kind: type === 'income' ? 'income' : 'expense' } }),
            }}>
            <ChipGroup>
              {categories.map((c) => (
                <Chip
                  key={c.id}
                  label={translateBuiltIn(c.name)}
                  emoji={c.icon}
                  selected={c.id === categoryId}
                  onPress={() => selectCategory(c.id)}
                />
              ))}
            </ChipGroup>
          </Field>
          {type === 'expense' && category && category.subcategories.length > 0 ? (
            <Field label={t('Subcategory')} hint={t('Optional')}>
              <ChipGroup>
                {category.subcategories.map((s) => (
                  <Chip
                    key={s.id}
                    label={translateBuiltIn(s.name)}
                    selected={s.id === subcategoryId}
                    onPress={() => setSubcategoryId(s.id === subcategoryId ? null : s.id)}
                  />
                ))}
              </ChipGroup>
            </Field>
          ) : null}
          {canSplit ? (
            <Field
              label={t('Split with')}
              hint={
                splitPeople.length > 0 && value > 0
                  ? deductMyShare
                    ? t('Others owe you {owed} · your share {share}. Only your share leaves your account.', splitAmounts)
                    : t('Others owe you {owed} · your share {share}. The full amount leaves your account.', splitAmounts)
                  : t('Optional. Track who owes you their share.')
              }>
              <ChipGroup>
                {people.map((p) => (
                  <Chip key={p} label={p} emoji="👤" selected={splitPeople.includes(p)} onPress={() => toggleSplitPerson(p)} />
                ))}
                <Chip label={t('Add person')} emoji="➕" onPress={() => router.push('/splits/add-person')} />
              </ChipGroup>
              {splitPeople.length > 0 ? (
                <SegmentedControl options={SPLIT_MODE_OPTIONS.map((o) => ({ ...o, label: t(o.label) }))} value={splitMode} onChange={setSplitMode} />
              ) : null}
              {splitPeople.length > 0 && splitMode === 'custom'
                ? splitPeople.map((person) => (
                    <View key={person} style={styles.shareRow}>
                      <Text variant="bodyStrong" style={styles.shareName} numberOfLines={1}>
                        {person}
                      </Text>
                      <Input
                        style={styles.shareInput}
                        value={customShares[person] ?? ''}
                        onChangeText={(text) =>
                          setCustomShares((current) => ({ ...current, [person]: sanitizeAmountInput(text) }))
                        }
                        placeholder={`${currencySymbol}0`}
                        keyboardType="decimal-pad"
                        accessibilityLabel={t("{person}'s share", { person })}
                      />
                    </View>
                  ))
                : null}
            </Field>
          ) : null}
        </>
      )}

      {trackApp ? (
        <Field label={t('Paid with')} hint={t('Optional. Manage this list in Settings → Customize.')}>
          <ChipGroup>
            {appChoices.map((app) => (
              <Chip key={app} label={app} selected={app === paymentApp} onPress={() => setPaymentApp(app === paymentApp ? null : app)} />
            ))}
            <Chip label={t('Add')} emoji="➕" selected={addingApp} onPress={() => setAddingApp(!addingApp)} />
          </ChipGroup>
          {addingApp ? (
            <View style={styles.shareRow}>
              <Input
                style={styles.shareName}
                value={newApp}
                onChangeText={setNewApp}
                placeholder={t('e.g. BHIM')}
                maxLength={20}
                autoFocus
                accessibilityLabel={t('New payment app')}
              />
              <Button label={t('Add')} icon="add" size="small" disabled={!newApp.trim()} onPress={addPaymentApp} />
            </View>
          ) : null}
        </Field>
      ) : null}

      <Field label={t('Date & time')}>
        <View style={styles.dateRow}>
          <PickerButton
            icon="calendar"
            label={formatDayLabel(date)}
            onPress={() => pickDate(fromDateTimeKeys(date, time), (d) => setDate(toDateKey(d)))}
          />
          <PickerButton
            icon="clock"
            label={time ? formatTime(time) : t('Add time')}
            onPress={() => pickTime(fromDateTimeKeys(date, time), (d) => setTime(toTimeKey(d)))}
          />
        </View>
      </Field>

      <TextField
        label={t('Note')}
        hint={t('Optional')}
        value={note}
        onChangeText={setNote}
        placeholder={t('What was this for?')}
        returnKeyType="done"
        maxLength={120}
      />
    </FormScreen>
  );
}

const styles = StyleSheet.create({
  amountCard: {
    gap: Spacing.xs,
  },
  amountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  amountText: {
    fontSize: 40,
    lineHeight: 48,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  amountInput: {
    flex: 1,
    padding: 0,
  },
  dateRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  shareRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  shareName: {
    flex: 1,
  },
  shareInput: {
    width: 140,
  },
});
