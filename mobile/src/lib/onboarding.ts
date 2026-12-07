import type { Settings } from '@/types/models';

/** How long after setup Home keeps the quick currency button. */
const CURRENCY_CHIP_DAYS = 2;

/** Whether Home shows the quick currency button: only in a new user's first two days. */
export function showCurrencyChip(settings: Pick<Settings, 'onboardedAt'> | undefined, now = Date.now()): boolean {
  if (!settings?.onboardedAt) return false;
  const since = now - Date.parse(settings.onboardedAt);
  return since >= 0 && since < CURRENCY_CHIP_DAYS * 86_400_000;
}
