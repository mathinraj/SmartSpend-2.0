import { t } from '@/i18n';
import type { SplitEntry } from '@/types/models';

/** How a balance reads from the user's point of view. Positive = they owe you. */
export function balanceSummary(person: string, balance: number, formatted: string): string {
  if (balance > 0) return t('{person} owes you {amount}', { person, amount: formatted });
  if (balance < 0) return t('You owe {person} {amount}', { person, amount: formatted });
  return t('All settled up');
}

export function entryDisplay(entry: SplitEntry): { label: string; emoji: string; sign: '+' | '−' } {
  switch (entry.type) {
    case 'split_paid':
      return { label: t('You paid their share'), emoji: '📤', sign: '+' };
    case 'split_owed':
      return { label: t('They paid your share'), emoji: '📥', sign: '−' };
    case 'settlement':
      return entry.direction === 'received'
        ? { label: t('They paid you back'), emoji: '🤝', sign: '−' }
        : { label: t('You paid them back'), emoji: '🤝', sign: '+' };
  }
}
