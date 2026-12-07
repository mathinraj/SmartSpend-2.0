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

/** Time zones of the regions above, checked before the language region: many phones keep "English (US)". */
const ZONE_REGION = {
  'Asia/Kolkata': 'IN', 'Asia/Calcutta': 'IN',
  'America/New_York': 'US', 'America/Chicago': 'US', 'America/Denver': 'US', 'America/Phoenix': 'US',
  'America/Los_Angeles': 'US', 'America/Anchorage': 'US', 'America/Detroit': 'US', 'Pacific/Honolulu': 'US',
  'Europe/London': 'GB', 'Asia/Tokyo': 'JP', 'Asia/Shanghai': 'CN', 'Asia/Chongqing': 'CN', 'Asia/Urumqi': 'CN',
  'Australia/Sydney': 'AU', 'Australia/Melbourne': 'AU', 'Australia/Brisbane': 'AU', 'Australia/Perth': 'AU',
  'Australia/Adelaide': 'AU', 'Australia/Hobart': 'AU', 'Australia/Darwin': 'AU',
  'America/Toronto': 'CA', 'America/Vancouver': 'CA', 'America/Edmonton': 'CA', 'America/Winnipeg': 'CA',
  'America/Halifax': 'CA', 'America/St_Johns': 'CA', 'America/Regina': 'CA',
  'Europe/Zurich': 'CH', 'Asia/Seoul': 'KR', 'Asia/Singapore': 'SG', 'Asia/Dubai': 'AE', 'Asia/Riyadh': 'SA',
  'America/Sao_Paulo': 'BR', 'America/Manaus': 'BR', 'America/Fortaleza': 'BR', 'America/Mexico_City': 'MX',
  'America/Monterrey': 'MX', 'America/Tijuana': 'MX', 'America/Cancun': 'MX', 'Africa/Johannesburg': 'ZA',
  'Asia/Bangkok': 'TH', 'Asia/Kuala_Lumpur': 'MY', 'Asia/Jakarta': 'ID', 'Asia/Makassar': 'ID', 'Asia/Jayapura': 'ID',
  'Asia/Manila': 'PH', 'Europe/Istanbul': 'TR', 'Europe/Moscow': 'RU', 'Asia/Yekaterinburg': 'RU',
  'Asia/Novosibirsk': 'RU', 'Asia/Vladivostok': 'RU', 'Africa/Lagos': 'NG', 'Africa/Cairo': 'EG',
  'Europe/Vienna': 'AT', 'Europe/Brussels': 'BE', 'Asia/Nicosia': 'CY', 'Europe/Berlin': 'DE', 'Europe/Tallinn': 'EE',
  'Europe/Madrid': 'ES', 'Atlantic/Canary': 'ES', 'Europe/Helsinki': 'FI', 'Europe/Paris': 'FR', 'Europe/Athens': 'GR',
  'Europe/Zagreb': 'HR', 'Europe/Dublin': 'IE', 'Europe/Rome': 'IT', 'Europe/Vilnius': 'LT', 'Europe/Luxembourg': 'LU',
  'Europe/Riga': 'LV', 'Europe/Malta': 'MT', 'Europe/Amsterdam': 'NL', 'Europe/Lisbon': 'PT', 'Europe/Ljubljana': 'SI',
  'Europe/Bratislava': 'SK',
};

/**
 * The likely currency for this device, chosen during setup. The time zone comes first because many
 * devices keep US English wherever they are; then the locale's region; otherwise INR.
 */
export function defaultCurrency({ locale, timeZone } = {}) {
  try {
    const resolved = Intl.DateTimeFormat().resolvedOptions();
    const zone = timeZone ?? resolved.timeZone ?? '';
    const zoneRegion = ZONE_REGION[zone];
    if (zoneRegion && REGION_CURRENCY[zoneRegion]) return REGION_CURRENCY[zoneRegion];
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
