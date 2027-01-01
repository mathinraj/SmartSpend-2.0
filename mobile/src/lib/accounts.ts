import { tKey } from '@/i18n';
import type { Account, AccountType } from '@/types/models';

const CASH_EMOJI: Record<string, string> = {
  USD: '💵', AUD: '💵', CAD: '💵', SGD: '💵', MXN: '💵',
  EUR: '💶', GBP: '💷', JPY: '💴', CNY: '💴',
};

const TYPE_EMOJI: Record<AccountType, string> = {
  bank: '🏦',
  card: '💳',
  cash: '🪙',
  wallet: '👛',
  custom: '🪙',
};

const TYPE_COLOR: Record<AccountType, string> = {
  bank: '#0984E3',
  card: '#6C5CE7',
  cash: '#00B894',
  wallet: '#E17055',
  custom: '#636E72',
};

export const ACCOUNT_TYPE_LABELS: Record<AccountType, string> = {
  bank: tKey('Bank accounts'),
  card: tKey('Cards'),
  cash: tKey('Cash'),
  wallet: tKey('Wallets'),
  custom: tKey('Other'),
};

/** Options in the account form, in display order. */
export const ACCOUNT_TYPE_OPTIONS: { type: AccountType; label: string }[] = [
  { type: 'bank', label: tKey('Bank') },
  { type: 'card', label: tKey('Card') },
  { type: 'cash', label: tKey('Cash') },
  { type: 'wallet', label: tKey('Wallet / UPI') },
  { type: 'custom', label: tKey('Other') },
];

/** Emoji choices when creating a custom account type. */
export const CUSTOM_TYPE_ICONS = ['🪙', '💰', '📈', '🏠', '💎', '🏧', '🎓', '🚗', '🪪', '🧾', '🐷', '🌐'];

/** Sub-type IDs match the web app. */
export const ACCOUNT_SUBTYPES: Partial<Record<AccountType, { id: string; label: string }[]>> = {
  bank: [
    { id: 'savings', label: tKey('Savings') },
    { id: 'current', label: tKey('Current') },
    { id: 'salary', label: tKey('Salary') },
    { id: 'fixed_deposit', label: tKey('Fixed Deposit') },
    { id: 'recurring_deposit', label: tKey('Recurring Deposit') },
  ],
  card: [
    { id: 'credit', label: tKey('Credit card') },
    { id: 'debit', label: tKey('Debit card') },
  ],
};

export function subTypeLabel(account: Pick<Account, 'type' | 'subType'>): string | null {
  if (!account.subType) return null;
  return ACCOUNT_SUBTYPES[account.type]?.find((s) => s.id === account.subType)?.label ?? null;
}

export function accountEmoji(account: Pick<Account, 'type' | 'icon'>, currencyCode: string): string {
  if (account.icon) return account.icon;
  if (account.type === 'cash') return CASH_EMOJI[currencyCode] ?? TYPE_EMOJI.cash;
  return TYPE_EMOJI[account.type];
}

export function accountColor(account: Pick<Account, 'type' | 'color'>): string {
  return account.color ?? TYPE_COLOR[account.type];
}

/** Credit card balances are negative: the amount owed. */
export function isCreditCard(account: Pick<Account, 'type' | 'subType'>): boolean {
  return account.type === 'card' && account.subType === 'credit';
}

export function totalBalance(accounts: Account[], excludeCreditCards: boolean, excludeSavings = false): number {
  return accounts
    .filter((a) => !(excludeCreditCards && isCreditCard(a)) && !(excludeSavings && a.type === 'bank' && a.subType === 'savings'))
    .reduce((sum, a) => sum + a.balance, 0);
}
