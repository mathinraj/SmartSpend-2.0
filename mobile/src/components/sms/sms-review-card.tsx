import { useSQLiteContext } from 'expo-sqlite';
import { useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { SmsMessage } from '@/components/sms/sms-message';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Chip, ChipGroup } from '@/components/ui/chip';
import { Icon, type IconName } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { Radius, Spacing } from '@/constants/theme';
import {
  addSmsTransaction,
  dismissSms,
  dismissSmsFromSender,
  keepSmsSeparate,
  linkSmsToTransaction,
  mergeSmsDuplicate,
  setSmsPicks,
  undoSmsAdd,
  type SmsPicks,
} from '@/db/sms';
import { updateSettings } from '@/db/settings';
import { equalShare } from '@/db/splits';
import { useTheme } from '@/hooks/use-theme';
import { tKey, translateBuiltIn, useT } from '@/i18n';
import { accountEmoji } from '@/lib/accounts';
import { showDialog } from '@/lib/dialog';
import { track } from '@/lib/analytics';
import { formatCurrency, formatShortDate, formatTime, toDateKey } from '@/lib/format';
import { fetchRate, type FxRate } from '@/lib/fx';
import { showSmsAddFailed } from '@/lib/sms/add-failed';
import { autoAddReady, buildChoice } from '@/lib/sms/ingest';
import { foreignAmount } from '@/lib/sms/parser';
import { smsSourceLabel, type SmsReviewItem } from '@/lib/sms/review';
import type { Account, Category, Settings } from '@/types/models';
import { router } from '@/lib/router';

export interface SmsReviewCardProps {
  item: SmsReviewItem;
  accounts: Account[];
  expenseCategories: Category[];
  incomeCategories: Category[];
  settings: Settings;
  /** After this message was added with the Add button, to `accountId`. */
  onAdded?: (accountId: string) => void;
}

const MODE_LABEL: Record<string, string> = { upi: 'UPI', card: tKey('Card'), atm: 'ATM', neft: 'NEFT', imps: 'IMPS', rtgs: 'RTGS', netbanking: tKey('Net banking'), wallet: tKey('Wallet') };

export function SmsReviewCard({ item, accounts, expenseCategories, incomeCategories, settings, onAdded }: SmsReviewCardProps) {
  const t = useT();
  const db = useSQLiteContext();
  const colors = useTheme();
  const { message, suggestion, duplicate } = item;
  const txn = message.parsed;
  const [accountId, setAccountId] = useState<string | null>(null);
  const [otherAccountId, setOtherAccountId] = useState<string | null>(null);
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [subcategoryId, setSubcategoryId] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  // Split with these people when it's added (equal shares, like the form's default).
  const [splitOpen, setSplitOpen] = useState(false);
  const [splitWith, setSplitWith] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  // State alone lets a quick double tap through before the re-render.
  const running = useRef(false);
  const currency = settings.currency;

  async function run(task: () => Promise<unknown>, failedTitle = t('Something went wrong')) {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    try {
      await task();
    } catch (error) {
      showSmsAddFailed(message.id, error, failedTitle);
    } finally {
      running.current = false;
      setBusy(false);
    }
  }

  function report() {
    router.push({ pathname: '/sms/report', params: { id: message.id } });
  }

  const from = smsSourceLabel(message, t);

  function dismiss() {
    track('sms_review_action', { action: 'dismissed' });
    return dismissSms(db, message.id);
  }

  function more() {
    const code = message.senderCode;
    showDialog(t('This message'), undefined, [
      { text: t('Ignore it'), onPress: () => void run(() => dismiss()) },
      ...(code
        ? [
            {
              text: t('Always ignore {sender}', { sender: code }),
              onPress: () =>
                void run(async () => {
                  track('sms_review_action', { action: 'ignored_sender' });
                  await updateSettings(db, { smsIgnoredSenders: [...new Set([...settings.smsIgnoredSenders, code])] });
                  await dismissSmsFromSender(db, code);
                }),
            },
          ]
        : []),
      { text: t('Report a problem'), onPress: report },
      { text: t('Cancel'), style: 'cancel' as const },
    ]);
  }

  // Couldn't read: show the text and let the user enter it by hand.
  if (!txn) {
    const foreign = message.reason === 'foreign-currency' && message.body ? foreignAmount(message.body) : null;
    // The rate on the day the message arrived, so a spend reviewed days later isn't converted at a newer rate.
    const spentOn = dateKey(message.receivedAt);
    const spentToday = spentOn === toDateKey(new Date());
    const convert = () =>
      run(async () => {
        let fx: FxRate;
        try {
          fx = await fetchRate(foreign!.currency, currency, spentOn, toDateKey(new Date()));
        } catch {
          showDialog(t("Couldn't get the exchange rate"), t('Check your internet connection, or enter the amount yourself.'));
          return;
        }
        const converted = Math.round(foreign!.amount * fx.rate * 100) / 100;
        track('sms_review_action', { action: fx.onDate ? 'foreign_converted' : 'foreign_converted_today' });
        await dismissSms(db, message.id);
        router.push({
          pathname: '/transaction/new',
          params: {
            amount: String(converted),
            note: `${foreign!.currency} ${foreign!.amount} @ ${fx.rate.toFixed(2)} (${formatShortDate(fx.date)})`,
            date: spentOn,
          },
        });
      });
    return (
      <Card style={styles.card}>
        <Header icon="warning" iconColor={colors.warning} title={t("Couldn't read this message")} subtitle={`${from} · ${formatShortDate(dateKey(message.receivedAt))}`} />
        {message.body ? (
          <Text variant="caption" tone="secondary" style={[styles.smsText, { backgroundColor: colors.cardMuted }]}>
            {message.body}
          </Text>
        ) : null}
        <Text variant="caption" tone="secondary">
          {message.reason === 'foreign-currency'
            ? t('It is in a foreign currency. Enter it yourself in your currency if you want to keep it.')
            : t('It looks like a bank transaction, but SpendTrak could not tell the amount or direction.')}
        </Text>
        {foreign ? (
          <Button
            label={
              spentToday
                ? t("Use today's rate for {amount}", { amount: `${foreign.currency} ${foreign.amount}` })
                : t('Use the {date} rate for {amount}', { amount: `${foreign.currency} ${foreign.amount}`, date: formatShortDate(spentOn) })
            }
            icon="currency"
            size="small"
            disabled={busy}
            onPress={() => void convert()}
          />
        ) : null}
        <View style={styles.actions}>
          <View style={styles.flex}>
            <Button label={t('Enter manually')} size="small" variant={foreign ? 'secondary' : 'primary'} onPress={() => run(async () => {
              await dismissSms(db, message.id);
              router.push('/transaction/new');
            })} />
          </View>
          <Button label={t('Report')} variant="secondary" size="small" onPress={report} />
          <Button label={t('Ignore')} variant="secondary" size="small" onPress={() => run(() => dismiss())} />
        </View>
      </Card>
    );
  }

  const kind = txn.kind;
  const isTransfer = kind === 'card-payment' || kind === 'atm';
  // Local state shows a tap at once; the pick is also saved with the message, so it's kept until added.
  const resolvedAccount = accountId ?? suggestion.accountId;
  const resolvedOther = otherAccountId ?? suggestion.otherAccountId;
  const resolvedCategory = categoryId ?? suggestion.categoryId;
  const resolvedSub = categoryId ? subcategoryId : suggestion.subcategoryId;
  const pick = (picks: Partial<SmsPicks>) => void setSmsPicks(db, [message.id], picks);
  const categories = kind === 'income' ? incomeCategories : expenseCategories;
  const category = categories.find((c) => c.id === resolvedCategory);
  const sub = category?.subcategories.find((s) => s.id === resolvedSub);
  const account = accounts.find((a) => a.id === resolvedAccount);
  const other = accounts.find((a) => a.id === resolvedOther);

  const amount = txn.amountMinor / 100;
  const sign = kind === 'income' ? '+' : kind === 'expense' ? '−' : '';
  const amountTone = kind === 'income' ? 'success' : 'default';
  const title = txn.merchant ?? (kind === 'card-payment' ? t('Card bill payment') : kind === 'atm' ? t('ATM withdrawal') : kind === 'income' ? t('Money received') : t('Payment'));
  const where = [txn.institution ?? message.senderCode, txn.accountHint ? `••${txn.accountHint}` : null].filter(Boolean).join(' ');
  const when = `${formatShortDate(txn.date)}${txn.time ? `, ${formatTime(txn.time)}` : ''}`;
  const subtitle = [where, when, MODE_LABEL[txn.mode] ? t(MODE_LABEL[txn.mode]) : null].filter(Boolean).join(' · ');
  const icon: IconName = kind === 'income' ? 'income' : isTransfer ? 'transfer' : 'expense';

  const choice = buildChoice(message, { accountId: resolvedAccount, otherAccountId: resolvedOther, categoryId: resolvedCategory, subcategoryId: resolvedSub });
  const missing = !resolvedAccount
    ? kind === 'card-payment' ? t('Choose the card') : t('Choose an account')
    : isTransfer && !resolvedOther
      ? kind === 'card-payment' ? t('Choose where it was paid from') : t('Choose a cash account')
      : !isTransfer && !resolvedCategory
        ? t('Choose a category')
        : null;
  // Only ask for what's missing; known parts show as a one-line summary with "Change".
  const pickAccount = editing || !resolvedAccount;
  const pickOther = isTransfer && (editing || !resolvedOther);
  const pickCategory = !isTransfer && (editing || !resolvedCategory);
  const showPickers = pickAccount || pickOther || pickCategory;

  const accountLabel = kind === 'card-payment' ? t('Card') : kind === 'atm' ? t('From') : t('Account');
  const accountChoices = kind === 'card-payment' ? accounts.filter((a) => a.type === 'card') : accounts;
  const otherChoices = kind === 'atm' ? accounts.filter((a) => a.type === 'cash') : accounts.filter((a) => a.id !== resolvedAccount);

  const people = settings.splitPeople;
  const splitPeople = kind === 'expense' ? splitWith.filter((p) => people.includes(p)) : [];
  const shares = splitPeople.map((person) => ({ person, amount: equalShare(amount, splitPeople.length) }));
  const owed = shares.reduce((sum, s) => sum + s.amount, 0);
  const splitAmounts = { owed: formatCurrency(owed, currency), share: formatCurrency(amount - owed, currency) };
  const deductMyShare = settings.splitBankDeduction === 'my_share';
  const canSplit = message.status === 'pending' && !duplicate && kind === 'expense';
  const splitPill = (
    <Pressable
      accessibilityRole="button"
      onPress={() => setSplitOpen(true)}
      hitSlop={6}
      style={({ pressed }) => [styles.pill, { backgroundColor: `${colors.primary}14` }, pressed && styles.pressed]}>
      <Icon name="people" size={16} color={colors.primary} />
      <Text variant="caption" tone="primary" style={styles.pillText}>
        {t('Split with others')}
      </Text>
    </Pressable>
  );

  const summary =
    kind === 'card-payment'
      ? `${other?.name} → ${account?.name}`
      : kind === 'atm'
        ? `${account?.name} → ${other?.name}`
        : [account?.name, category ? `${category.icon} ${translateBuiltIn(category.name)}${sub ? ` › ${translateBuiltIn(sub.name)}` : ''}` : null].filter(Boolean).join(' · ');

  return (
    <Card style={styles.card}>
      <Header icon={icon} iconColor={kind === 'income' ? colors.success : isTransfer ? colors.info : colors.primary} title={title} subtitle={subtitle} amount={`${sign}${formatCurrency(amount, currency)}`} amountTone={amountTone} />

      {message.status === 'auto_added' ? (
        <Banner icon="check" color={colors.success} text={t('Added automatically')} />
      ) : duplicate ? (
        <Banner
          icon="warning"
          color={colors.warning}
          text={
            duplicate.kind === 'txn'
              ? t('You may have added this already: {amount} · {label} · {date}', {
                  amount: formatCurrency(duplicate.amount, currency),
                  label: translateBuiltIn(duplicate.label),
                  date: formatShortDate(duplicate.date),
                })
              : t('Looks like the same payment as {amount} · {label} · {date}', {
                  amount: formatCurrency(duplicate.amount, currency),
                  label: translateBuiltIn(duplicate.label),
                  date: formatShortDate(duplicate.date),
                })
          }
        />
      ) : null}

      {message.status === 'pending' && !duplicate ? (
        <>
          {showPickers ? (
            <View style={styles.pickers}>
              {pickAccount ? (
                <>
                  <PickerLabel
                    label={txn.accountHint && !resolvedAccount ? t('Which account is {account}?', { account: where }) : accountLabel}
                    editLabel={t('Manage accounts')}
                    onEdit={() => router.push('/account')}
                  />
                  <ChipGroup>
                    {accountChoices.map((a) => (
                      <Chip key={a.id} label={a.name} emoji={accountEmoji(a, currency)} selected={a.id === resolvedAccount} onPress={() => { setAccountId(a.id); pick({ accountId: a.id }); }} />
                    ))}
                    {accountChoices.length === 0 ? <Chip label={t('Add account')} emoji="➕" onPress={() => router.push('/account/new')} /> : null}
                  </ChipGroup>
                </>
              ) : null}
              {pickOther ? (
                <>
                  <PickerLabel label={kind === 'card-payment' ? t('Paid from') : t('To')} editLabel={t('Manage accounts')} onEdit={() => router.push('/account')} />
                  <ChipGroup>
                    {otherChoices.map((a) => (
                      <Chip key={a.id} label={a.name} emoji={accountEmoji(a, currency)} selected={a.id === resolvedOther} onPress={() => { setOtherAccountId(a.id); pick({ otherAccountId: a.id }); }} />
                    ))}
                    {otherChoices.length === 0 ? <Chip label={t('Add cash account')} emoji="➕" onPress={() => router.push('/account/new')} /> : null}
                  </ChipGroup>
                </>
              ) : null}
              {pickCategory ? (
                <>
                  <PickerLabel
                    label={t('Category')}
                    editLabel={t('Manage categories')}
                    onEdit={() => router.push({ pathname: '/categories', params: { kind: kind === 'income' ? 'income' : 'expense' } })}
                  />
                  <ChipGroup>
                    {categories.map((c) => (
                      <Chip
                        key={c.id}
                        label={translateBuiltIn(c.name)}
                        emoji={c.icon}
                        selected={c.id === resolvedCategory}
                        onPress={() => {
                          setCategoryId(c.id);
                          setSubcategoryId(null);
                          pick({ categoryId: c.id, subcategoryId: null });
                        }}
                      />
                    ))}
                  </ChipGroup>
                </>
              ) : null}
            </View>
          ) : null}
          {!editing && (isTransfer ? resolvedAccount && resolvedOther : resolvedAccount || resolvedCategory) ? (
            <Pressable accessibilityRole="button" accessibilityLabel={t('{summary}. Change', { summary })} onPress={() => setEditing(true)} style={styles.summary}>
              <Text variant="caption" tone="secondary" style={styles.flex} numberOfLines={1}>
                {summary}
              </Text>
              <Text variant="caption" tone="primary">
                {t('Change')}
              </Text>
            </Pressable>
          ) : null}
          {/* One sideways-scrolling line, only once a category was picked here, so cards don't grow. */}
          {kind === 'expense' && category && category.subcategories.length > 0 && (editing || categoryId) ? (
            <View style={[styles.subStrip, { backgroundColor: `${category.color}14`, borderLeftColor: category.color }]}>
              <Text variant="caption" tone="secondary" style={styles.subLabel}>
                {`↳ ${category.icon} ${t('Subcategory')}`}
              </Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.subChips}>
              {category.subcategories.map((s) => (
                <Chip
                  key={s.id}
                  size="small"
                  label={translateBuiltIn(s.name)}
                  selected={s.id === resolvedSub}
                  onPress={() => {
                    const next = s.id === resolvedSub ? null : s.id;
                    setCategoryId(category.id);
                    setSubcategoryId(next);
                    pick({ categoryId: category.id, subcategoryId: next });
                  }}
                />
              ))}
              <Chip
                size="small"
                icon="edit"
                label={t('Edit subcategories')}
                onPress={() => router.push(`/categories/${category.id}`)}
              />
              </ScrollView>
            </View>
          ) : null}
        </>
      ) : null}

      {message.body ? (
        <SmsMessage
          sender={from}
          notification={message.source === 'notification'}
          body={message.body}
          receivedAt={message.receivedAt}
          trailing={canSplit && !splitOpen ? splitPill : undefined}
        />
      ) : canSplit && !splitOpen ? (
        splitPill
      ) : null}
      {canSplit && splitOpen ? (
        <View style={styles.pickers}>
          <PickerLabel label={t('Split with')} editLabel={t('Add person')} onEdit={() => router.push('/splits/add-person')} />
          <ChipGroup>
            {people.map((p) => (
              <Chip
                key={p}
                label={p}
                emoji="👤"
                selected={splitPeople.includes(p)}
                onPress={() => setSplitWith((current) => (current.includes(p) ? current.filter((x) => x !== p) : [...current, p]))}
              />
            ))}
            {people.length === 0 ? <Chip label={t('Add person')} emoji="➕" onPress={() => router.push('/splits/add-person')} /> : null}
          </ChipGroup>
          {splitPeople.length > 0 ? (
            <Text variant="caption" tone="secondary">
              {deductMyShare
                ? t('Others owe you {owed} · your share {share}. Only your share leaves your account.', splitAmounts)
                : t('Others owe you {owed} · your share {share}. The full amount leaves your account.', splitAmounts)}
            </Text>
          ) : null}
        </View>
      ) : null}

      <View style={styles.actions}>
        {message.status === 'auto_added' ? (
          <View style={styles.flex}>
            <Button label={t('Undo')} variant="secondary" size="small" icon="history" onPress={() => run(() => undoSmsAdd(db, message.id))} />
          </View>
        ) : duplicate?.kind === 'sms' ? (
          <>
            <View style={styles.flex}>
              <Button label={t('Merge')} size="small" onPress={() => run(() => mergeSmsDuplicate(db, message.id, duplicate.id))} />
            </View>
            <Button label={t('Keep both')} variant="secondary" size="small" onPress={() => run(() => keepSmsSeparate(db, message.id))} />
          </>
        ) : duplicate?.kind === 'txn' ? (
          <>
            <View style={styles.flex}>
              <Button label={t("It's the same")} size="small" onPress={() => run(() => linkSmsToTransaction(db, message.id, duplicate.id))} />
            </View>
            <Button label={t('Not the same')} variant="secondary" size="small" onPress={() => run(() => keepSmsSeparate(db, message.id))} />
          </>
        ) : (
          <>
            <View style={styles.flex}>
              <Button
                label={missing ?? t('Add')}
                icon={missing ? undefined : 'check'}
                size="small"
                disabled={!choice || busy}
                onPress={() => run(async () => {
                  if (!choice) return;
                  await addSmsTransaction(db, message.id, choice, false, shares.length > 0 ? { shares, deductMyShare } : undefined);
                  track('sms_review_action', { action: shares.length > 0 ? 'added_split' : 'added' });
                  // Others from the same payee or account may now be ready to add by themselves.
                  await autoAddReady(db);
                  onAdded?.(choice.hint?.accountId ?? resolvedAccount!);
                }, t('Couldn’t add this transaction'))}
              />
            </View>
            <Button
              label={t('Edit')}
              variant="secondary"
              size="small"
              onPress={() => {
                track('sms_review_action', { action: 'edited' });
                router.push({ pathname: '/transaction/new', params: { sms: message.id } });
              }}
            />
          </>
        )}
        <Pressable accessibilityRole="button" accessibilityLabel={t('More options')} hitSlop={8} onPress={more} style={[styles.more, { backgroundColor: colors.cardMuted }]}>
          <Icon name="more" size={20} color={colors.textSecondary} />
        </Pressable>
      </View>
    </Card>
  );
}

function dateKey(ms: number): string {
  const d = new Date(ms);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function Header({ icon, iconColor, title, subtitle, amount, amountTone }: { icon: IconName; iconColor: string; title: string; subtitle: string; amount?: string; amountTone?: 'success' | 'default' }) {
  return (
    <View style={styles.header}>
      <View style={[styles.iconTile, { backgroundColor: `${iconColor}1F` }]}>
        <Icon name={icon} size={20} color={iconColor} />
      </View>
      <View style={styles.flex}>
        <Text variant="bodyStrong" numberOfLines={1}>
          {title}
        </Text>
        <Text variant="caption" tone="secondary" numberOfLines={2}>
          {subtitle}
        </Text>
      </View>
      {amount ? (
        <Text variant="heading" numeric tone={amountTone}>
          {amount}
        </Text>
      ) : null}
    </View>
  );
}

/** A picker's label with a pencil button that opens where its choices are managed. */
function PickerLabel({ label, editLabel, onEdit }: { label: string; editLabel: string; onEdit: () => void }) {
  const colors = useTheme();
  return (
    <View style={styles.labelRow}>
      <Text variant="label" tone="secondary" style={styles.flex}>
        {label}
      </Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={editLabel}
        hitSlop={8}
        onPress={onEdit}
        style={({ pressed }) => [styles.edit, { backgroundColor: `${colors.primary}1A` }, pressed && styles.pressed]}>
        <Icon name="edit" size={18} color={colors.primary} />
      </Pressable>
    </View>
  );
}

function Banner({ icon, color, text }: { icon: IconName; color: string; text: string }) {
  return (
    <View style={[styles.banner, { backgroundColor: `${color}26` }]}>
      <Icon name={icon} size={18} color={color} />
      <Text variant="caption" style={styles.flex}>
        {text}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: Spacing.md,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  iconTile: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  flex: {
    flex: 1,
  },
  pickers: {
    gap: Spacing.sm,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  // Negative margins keep the button from making the label row taller than the label.
  edit: {
    width: 36,
    height: 36,
    marginVertical: -8,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    opacity: 0.6,
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs + 2,
    borderRadius: Radius.pill,
  },
  pillText: {
    fontWeight: '700',
  },
  summary: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    minHeight: 32,
  },
  subStrip: {
    marginLeft: Spacing.md,
    paddingLeft: Spacing.sm,
    paddingVertical: Spacing.xs,
    gap: Spacing.xs,
    borderLeftWidth: 3,
    borderRadius: Radius.sm,
    overflow: 'hidden',
  },
  subLabel: {
    fontWeight: '700',
  },
  subChips: {
    gap: Spacing.xs,
    paddingRight: Spacing.sm,
  },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    padding: Spacing.sm,
    borderRadius: Radius.md,
  },
  smsText: {
    padding: Spacing.sm,
    borderRadius: Radius.md,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  more: {
    width: 36,
    height: 36,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
