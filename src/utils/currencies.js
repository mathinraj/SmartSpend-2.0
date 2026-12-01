export const CURRENCIES = [
  { code: 'INR', symbol: '₹', name: 'Indian Rupee', flag: '🇮🇳' },
  { code: 'USD', symbol: '$', name: 'US Dollar', flag: '🇺🇸' },
  { code: 'EUR', symbol: '€', name: 'Euro', flag: '🇪🇺' },
  { code: 'GBP', symbol: '£', name: 'British Pound', flag: '🇬🇧' },
  { code: 'JPY', symbol: '¥', name: 'Japanese Yen', flag: '🇯🇵' },
  { code: 'CNY', symbol: '¥', name: 'Chinese Yuan', flag: '🇨🇳' },
  { code: 'AUD', symbol: 'A$', name: 'Australian Dollar', flag: '🇦🇺' },
  { code: 'CAD', symbol: 'C$', name: 'Canadian Dollar', flag: '🇨🇦' },
  { code: 'CHF', symbol: 'CHF', name: 'Swiss Franc', flag: '🇨🇭' },
  { code: 'KRW', symbol: '₩', name: 'South Korean Won', flag: '🇰🇷' },
  { code: 'SGD', symbol: 'S$', name: 'Singapore Dollar', flag: '🇸🇬' },
  { code: 'AED', symbol: 'د.إ', name: 'UAE Dirham', flag: '🇦🇪' },
  { code: 'SAR', symbol: '﷼', name: 'Saudi Riyal', flag: '🇸🇦' },
  { code: 'BRL', symbol: 'R$', name: 'Brazilian Real', flag: '🇧🇷' },
  { code: 'MXN', symbol: 'MX$', name: 'Mexican Peso', flag: '🇲🇽' },
  { code: 'ZAR', symbol: 'R', name: 'South African Rand', flag: '🇿🇦' },
  { code: 'THB', symbol: '฿', name: 'Thai Baht', flag: '🇹🇭' },
  { code: 'MYR', symbol: 'RM', name: 'Malaysian Ringgit', flag: '🇲🇾' },
  { code: 'IDR', symbol: 'Rp', name: 'Indonesian Rupiah', flag: '🇮🇩' },
  { code: 'PHP', symbol: '₱', name: 'Philippine Peso', flag: '🇵🇭' },
  { code: 'TRY', symbol: '₺', name: 'Turkish Lira', flag: '🇹🇷' },
  { code: 'RUB', symbol: '₽', name: 'Russian Ruble', flag: '🇷🇺' },
  { code: 'NGN', symbol: '₦', name: 'Nigerian Naira', flag: '🇳🇬' },
  { code: 'EGP', symbol: 'E£', name: 'Egyptian Pound', flag: '🇪🇬' },
];

const CURRENCY_EMOJIS = {
  USD: '💵', AUD: '💵', CAD: '💵', SGD: '💵', MXN: '💵',
  EUR: '💶',
  GBP: '💷',
  JPY: '💴', CNY: '💴',
};

const EURO_REGIONS = ['AT', 'BE', 'CY', 'DE', 'EE', 'ES', 'FI', 'FR', 'GR', 'HR', 'IE', 'IT', 'LT', 'LU', 'LV', 'MT', 'NL', 'PT', 'SI', 'SK'];
const REGION_CURRENCY = {
  IN: 'INR', US: 'USD', GB: 'GBP', JP: 'JPY', CN: 'CNY', AU: 'AUD', CA: 'CAD', CH: 'CHF', KR: 'KRW', SG: 'SGD',
  AE: 'AED', SA: 'SAR', BR: 'BRL', MX: 'MXN', ZA: 'ZAR', TH: 'THB', MY: 'MYR', ID: 'IDR', PH: 'PHP', TR: 'TRY',
  RU: 'RUB', NG: 'NGN', EG: 'EGP',
  ...Object.fromEntries(EURO_REGIONS.map((r) => [r, 'EUR'])),
};

/**
 * The likely currency for this device, chosen during setup. The time zone comes first because many
 * devices in India are set to US English; then the locale's region; otherwise INR.
 */
export function defaultCurrency({ locale, timeZone } = {}) {
  try {
    const resolved = Intl.DateTimeFormat().resolvedOptions();
    const zone = timeZone ?? resolved.timeZone ?? '';
    if (zone === 'Asia/Kolkata' || zone === 'Asia/Calcutta') return 'INR';
    const region = (locale ?? resolved.locale ?? '').split(/[-_]/).slice(1).find((p) => /^[A-Z]{2}$/.test(p));
    return REGION_CURRENCY[region] ?? 'INR';
  } catch {
    return 'INR';
  }
}

export function getCurrencyEmoji(currencyCode) {
  return CURRENCY_EMOJIS[currencyCode] || '🪙';
}

export function getCurrencySymbol(currencyCode) {
  const currency = CURRENCIES.find((c) => c.code === currencyCode);
  return currency ? currency.symbol : '₹';
}

export function formatCurrency(amount, currencyCode) {
  const currency = CURRENCIES.find((c) => c.code === currencyCode);
  if (!currency) return `${amount.toFixed(2)}`;

  const formatted = Math.abs(amount).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

  const sign = amount < 0 ? '-' : '';
  return `${sign}${currency.symbol}${formatted}`;
}

export function formatCurrencyPlain(amount, currencyCode) {
  const formatted = Math.abs(amount).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return `${currencyCode || ''} ${formatted}`.trim();
}
