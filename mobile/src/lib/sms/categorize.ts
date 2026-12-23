import type { CategoryRule } from '@/types/models';

import type { ParsedSms } from './parser';

/**
 * Category suggestions for bank messages. IDs are category IDs (built-in ones from
 * `src/constants/categories.ts`); the caller checks they still exist.
 */
export interface CategoryGuess {
  categoryId: string;
  subcategoryId: string | null;
}

/** A merchant group SpendTrak knows, e.g. ride apps → Transportation › Taxi. Checked in order. */
export interface BuiltInRule {
  id: string;
  /** Matched as whole words in the merchant name, ignoring case. The first few are shown in Settings. */
  names: string[];
  categoryId: string;
  subcategoryId: string | null;
}

export const BUILT_IN_RULES: BuiltInRule[] = [
  { id: 'groceries', names: ['Instamart', 'Blinkit', 'Zepto', 'BigBasket', 'DMart', 'JioMart', 'grocer', 'grocery', 'supermarket', 'kirana', 'Reliance Fresh', 'Reliance Smart', 'More Retail', 'Ratnadeep', 'Nilgiris', 'Spencer', 'Star Bazaar', 'Nature Basket', 'Country Delight', 'Milkbasket', 'Licious', 'FreshToHome', 'Nandini', 'Aavin', 'Amul', 'general store', 'provision', 'provisions', 'departmental store', 'Pazhamudir', 'fruits', 'vegetables', 'poultry', 'chicken', 'mutton', 'meat', 'fish'], categoryId: 'food', subcategoryId: 'food_groceries' },
  { id: 'food_delivery', names: ['Swiggy', 'Zomato', 'EatSure', 'Faasos', 'Box8'], categoryId: 'food', subcategoryId: 'food_delivery' },
  { id: 'cafe', names: ['Starbucks', 'Chaayos', 'cafe', 'coffee', 'CCD', 'Third Wave', 'Blue Tokai', 'Chai Point', 'Tea Villa', 'tea stall', 'Costa'], categoryId: 'food', subcategoryId: 'food_cafe' },
  { id: 'restaurant', names: ['restaurant', 'restaurants', 'bhavan', 'mess', 'dhaba', 'canteen', 'KFC', 'McDonald', 'McDonalds', 'Burger King', 'Subway', 'pizza', 'Domino', 'Dominos', 'Pizza Hut', 'biryani', 'bakery', 'bakers', 'sweets', 'Haldiram', 'A2B', 'Adyar Ananda Bhavan', 'Saravana Bhavan', 'Barbeque Nation', 'Wow Momo', 'Baskin', 'ice cream', 'juice', 'tiffin', 'tiffins', 'biriyani', 'briyani', 'HungerBox', 'food court', 'meals'], categoryId: 'food', subcategoryId: 'food_restaurant' },
  { id: 'rides', names: ['Uber', 'Ola', 'Rapido', 'Namma Yatri', 'BluSmart', 'Meru'], categoryId: 'transport', subcategoryId: 'transport_taxi' },
  { id: 'fuel', names: ['petrol', 'fuel', 'fuels', 'HPCL', 'BPCL', 'IOCL', 'Indian Oil', 'Bharat Petroleum', 'Hindustan Petroleum', 'Nayara', 'Jio-bp', 'filling station', 'service station', 'petroleum', 'Shell'], categoryId: 'transport', subcategoryId: 'transport_fuel' },
  { id: 'parking', names: ['FASTag', 'parking', 'toll', 'NETC', 'NHAI'], categoryId: 'transport', subcategoryId: 'transport_parking' },
  {
    id: 'public_transport',
    names: [
      'IRCTC', 'redBus', 'metro', 'railway', 'railways', 'AbhiBus', 'UTS', 'State Transport', 'Transport Corporation', 'travels',
      // City and state bus corporations.
      'BMTC', 'MTC', 'DTC', 'KSRTC', 'TNSTC', 'SETC', 'APSRTC', 'TSRTC', 'TGSRTC', 'MSRTC', 'GSRTC', 'RSRTC', 'UPSRTC', 'HRTC', 'OSRTC', 'PRTC', 'PEPSU', 'KTCL', 'NWKRTC', 'KKRTC', 'WBTC', 'Chalo',
      // Metro and suburban rail.
      'BMRCL', 'Namma Metro', 'DMRC', 'CMRL', 'HMRL', 'KMRL', 'MMRDA', 'MMRC', 'NMRC', 'GMRC', 'LMRC', 'PMRDA', 'Maha Metro', 'Rapid Metro', 'Namo Bharat', 'NCRTC',
    ],
    categoryId: 'transport',
    subcategoryId: 'transport_public',
  },
  { id: 'flights', names: ['IndiGo', 'Air India', 'Vistara', 'Akasa', 'SpiceJet', 'MakeMyTrip', 'Goibibo', 'Cleartrip', 'EaseMyTrip', 'ixigo'], categoryId: 'travel', subcategoryId: 'travel_flights' },
  { id: 'hotels', names: ['OYO', 'Airbnb', 'Booking.com', 'Treebo', 'FabHotel'], categoryId: 'travel', subcategoryId: 'travel_hotel' },
  { id: 'clothes', names: ['Myntra', 'AJIO', 'Zara', 'H&M', 'Max Fashion', 'Pantaloons', 'Westside', 'Trends'], categoryId: 'shopping', subcategoryId: 'shopping_clothes' },
  { id: 'electronics', names: ['Croma', 'Reliance Digital', 'Vijay Sales', 'Apple Store'], categoryId: 'shopping', subcategoryId: 'shopping_electronics' },
  { id: 'home', names: ['IKEA', 'Pepperfry', 'Urban Ladder', 'Home Centre'], categoryId: 'shopping', subcategoryId: 'shopping_home' },
  { id: 'personal_care', names: ['Nykaa', 'Purplle', 'Lenskart'], categoryId: 'shopping', subcategoryId: 'shopping_personal' },
  { id: 'online_shopping', names: ['Amazon', 'Flipkart', 'Meesho', 'Snapdeal', 'Tata CLiQ'], categoryId: 'shopping', subcategoryId: null },
  { id: 'electricity', names: ['electricity', 'BESCOM', 'TNEB', 'TANGEDCO', 'MSEDCL', 'Tata Power', 'Adani Electricity', 'power bill', 'EB bill'], categoryId: 'bills', subcategoryId: 'bills_electricity' },
  { id: 'water', names: ['water bill', 'water board', 'jal board'], categoryId: 'bills', subcategoryId: 'bills_water' },
  { id: 'phone_internet', names: ['Airtel', 'Vodafone', 'Vi prepaid', 'Jio recharge', 'BSNL', 'ACT Fibernet', 'broadband', 'recharge', 'DTH', 'Tata Play'], categoryId: 'bills', subcategoryId: 'bills_internet' },
  { id: 'rent', names: ['rent', 'NoBroker', 'Housing.com'], categoryId: 'bills', subcategoryId: 'bills_rent' },
  { id: 'insurance', names: ['insurance', 'LIC', 'Policybazaar', 'ERGO', 'Star Health', 'Acko', 'Digit'], categoryId: 'bills', subcategoryId: 'bills_insurance' },
  { id: 'pharmacy', names: ['pharmacy', 'PharmEasy', 'Netmeds', '1mg', 'MedPlus', 'Apollo Pharmacy', 'chemist', 'medical'], categoryId: 'health', subcategoryId: 'health_pharmacy' },
  { id: 'medical', names: ['hospital', 'clinic', 'diagnostic', 'lab', 'labs', 'labtech', 'laboratory', 'scans', 'dental', 'Apollo'], categoryId: 'health', subcategoryId: 'health_medical' },
  { id: 'gym', names: ['gym', 'cult', 'Cult.fit', 'cultfit', 'fitness'], categoryId: 'health', subcategoryId: 'health_gym' },
  { id: 'subscriptions', names: ['Netflix', 'Spotify', 'Hotstar', 'Prime Video', 'YouTube', 'Google', 'Apple.com', 'ZEE5', 'SonyLIV', 'JioCinema'], categoryId: 'entertainment', subcategoryId: 'ent_subscriptions' },
  { id: 'movies', names: ['BookMyShow', 'PVR', 'INOX', 'Cinepolis', 'District', 'theater', 'theatre', 'cinema', 'cinemas'], categoryId: 'entertainment', subcategoryId: 'ent_movies' },
  { id: 'games', names: ['Steam', 'PlayStation', 'Xbox', 'Play Store'], categoryId: 'entertainment', subcategoryId: 'ent_games' },
  { id: 'education', names: ['Udemy', 'Coursera', 'Unacademy', "BYJU'S", 'Byju', 'school', 'college', 'tuition'], categoryId: 'education', subcategoryId: null },
  { id: 'fees', names: ['annual fee', 'late fee', 'charges', 'penalty', 'GST on', 'finance charge', 'interest charged'], categoryId: 'other', subcategoryId: 'other_fees' },
  { id: 'donations', names: ['donation', 'temple', 'charity', 'trust'], categoryId: 'other', subcategoryId: 'other_donations' },
];

export interface CategorizeOptions {
  /** The user's rules, checked before anything else. */
  rules: CategoryRule[];
  /** Built-in groups the user pointed at another category, by `BuiltInRule.id`. */
  overrides: Record<string, CategoryGuess>;
}

const NO_OPTIONS: CategorizeOptions = { rules: [], overrides: {} };

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const wordsPattern = (words: string[]) => new RegExp(`\\b(${words.map(escape).join('|')})\\b`, 'i');
const BUILT_IN_PATTERNS = new Map(BUILT_IN_RULES.map((r) => [r.id, wordsPattern(r.names)]));

/** The first of the user's rules whose keyword is in the merchant name. */
export function userRuleFor(merchant: string, rules: CategoryRule[]): CategoryGuess | null {
  const rule = rules.find((r) => r.keyword.trim() && wordsPattern([r.keyword.trim()]).test(merchant));
  return rule ? { categoryId: rule.categoryId, subcategoryId: rule.subcategoryId } : null;
}

/** The built-in group a merchant belongs to, if any. */
export function builtInRuleFor(merchant: string): BuiltInRule | null {
  return BUILT_IN_RULES.find((r) => BUILT_IN_PATTERNS.get(r.id)!.test(merchant)) ?? null;
}

/**
 * Guesses a category from the merchant (and, for income, the message wording): the built-in groups,
 * as the user may have re-pointed them. The user's own rules and learned merchants are checked by the
 * caller first.
 */
export function guessCategory(txn: ParsedSms, body: string | null, options: CategorizeOptions = NO_OPTIONS): CategoryGuess | null {
  if (txn.kind === 'income') {
    if (txn.isRefund) return { categoryId: 'income_refund', subcategoryId: null };
    const text = `${txn.merchant ?? ''} ${body ?? ''}`;
    if (/\bsalary|\bsal\b|payroll/i.test(text)) return { categoryId: 'income_salary', subcategoryId: null };
    if (/\b(interest|dividend)\b/i.test(text)) return { categoryId: 'income_investment', subcategoryId: null };
    if (/\bcashback\b/i.test(text)) return { categoryId: 'income_other', subcategoryId: null };
    return null;
  }
  if (txn.kind !== 'expense' || !txn.merchant) return null;
  const rule = builtInRuleFor(txn.merchant);
  if (!rule) return null;
  return options.overrides[rule.id] ?? { categoryId: rule.categoryId, subcategoryId: rule.subcategoryId };
}

/** The key merchant → category memory is stored under: "SWIGGY BANGALORE 12345" and "Swiggy" match. */
export function merchantKey(merchant: string): string {
  return merchant
    .toLowerCase()
    .replace(/\d+/g, ' ')
    .replace(/\b(bangalore|bengaluru|mumbai|delhi|chennai|hyderabad|pune|kolkata|india|in)\b/g, ' ')
    .replace(/[^a-z&]+/g, ' ')
    .trim();
}
