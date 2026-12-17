import backup from './backup';
import builtIn from './built-in';
import bulk from './bulk';
import common from './common';
import insights from './insights';
import navigation from './navigation';
import onboarding from './onboarding';
import planning from './planning';
import records from './records';
import restore from './restore';
import settings from './settings';
import sms from './sms';
import tabs from './tabs';
import type { StringTable } from './types';

/** Each file holds `{ hi, ta }` for one part of the app; keys are the English text. */
const PARTS: StringTable[] = [common, builtIn, navigation, tabs, records, settings, planning, sms, onboarding, backup, restore, bulk, insights];

export const STRINGS: Record<'hi' | 'ta', Record<string, string>> = {
  hi: Object.assign({}, ...PARTS.map((p) => p.hi)),
  ta: Object.assign({}, ...PARTS.map((p) => p.ta)),
};
