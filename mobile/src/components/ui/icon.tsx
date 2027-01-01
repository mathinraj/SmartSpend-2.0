import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { Platform, useWindowDimensions, type ColorValue } from 'react-native';
import { SvgXml } from 'react-native-svg';

import { TRAKY_GLYPH_XML } from '@/constants/traky';
import { useTheme } from '@/hooks/use-theme';

/** SF Symbols on iOS, Material Symbols on Android. Add new icons here rather than inline. */
const ICONS = {
  add: { ios: 'plus', android: 'add', web: 'add' },
  settings: { ios: 'gearshape', android: 'settings', web: 'settings' },
  chevronRight: { ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' },
  chevronLeft: { ios: 'chevron.left', android: 'chevron_left', web: 'chevron_left' },
  chevronDown: { ios: 'chevron.down', android: 'expand_more', web: 'expand_more' },
  chevronUp: { ios: 'chevron.up', android: 'expand_less', web: 'expand_less' },
  lock: { ios: 'lock', android: 'lock', web: 'lock' },
  bell: { ios: 'bell', android: 'notifications', web: 'notifications' },
  /** Traky's owl; drawn from `TRAKY_GLYPH_XML`, these names are unused. */
  traky: { ios: 'face.smiling', android: 'smart_toy', web: 'smart_toy' },
  upload: { ios: 'square.and.arrow.up', android: 'upload', web: 'upload' },
  download: { ios: 'square.and.arrow.down', android: 'download', web: 'download' },
  table: { ios: 'tablecells', android: 'table_view', web: 'table_view' },
  backspace: { ios: 'delete.left', android: 'backspace', web: 'backspace' },
  fingerprint: { ios: 'faceid', android: 'fingerprint', web: 'fingerprint' },
  repeat: { ios: 'repeat', android: 'event_repeat', web: 'event_repeat' },
  people: { ios: 'person.2', android: 'group', web: 'group' },
  pause: { ios: 'pause.circle', android: 'pause_circle', web: 'pause_circle' },
  play: { ios: 'play.circle', android: 'play_circle', web: 'play_circle' },
  check: { ios: 'checkmark', android: 'check', web: 'check' },
  transfer: { ios: 'arrow.left.arrow.right', android: 'swap_horiz', web: 'swap_horiz' },
  income: { ios: 'arrow.down.left', android: 'south_west', web: 'south_west' },
  expense: { ios: 'arrow.up.right', android: 'north_east', web: 'north_east' },
  wallet: { ios: 'wallet.pass', android: 'account_balance_wallet', web: 'account_balance_wallet' },
  receipt: { ios: 'list.bullet.rectangle', android: 'receipt_long', web: 'receipt_long' },
  chart: { ios: 'chart.pie', android: 'pie_chart', web: 'pie_chart' },
  currency: { ios: 'dollarsign.circle', android: 'currency_exchange', web: 'currency_exchange' },
  sparkles: { ios: 'sparkles', android: 'auto_awesome', web: 'auto_awesome' },
  delete: { ios: 'trash', android: 'delete', web: 'delete' },
  info: { ios: 'info.circle', android: 'info', web: 'info' },
  calendar: { ios: 'calendar', android: 'calendar_today', web: 'calendar_today' },
  clock: { ios: 'clock', android: 'schedule', web: 'schedule' },
  edit: { ios: 'pencil', android: 'edit', web: 'edit' },
  person: { ios: 'person.crop.circle', android: 'account_circle', web: 'account_circle' },
  search: { ios: 'magnifyingglass', android: 'search', web: 'search' },
  close: { ios: 'xmark', android: 'close', web: 'close' },
  filter: { ios: 'line.3.horizontal.decrease.circle', android: 'filter_alt', web: 'filter_alt' },
  apps: { ios: 'square.grid.2x2', android: 'apps', web: 'apps' },
  category: { ios: 'square.grid.2x2', android: 'category', web: 'category' },
  arrowUp: { ios: 'arrow.up', android: 'arrow_upward', web: 'arrow_upward' },
  arrowDown: { ios: 'arrow.down', android: 'arrow_downward', web: 'arrow_downward' },
  reorder: { ios: 'arrow.up.arrow.down', android: 'swap_vert', web: 'swap_vert' },
  eye: { ios: 'eye', android: 'visibility', web: 'visibility' },
  eyeOff: { ios: 'eye.slash', android: 'visibility_off', web: 'visibility_off' },
  palette: { ios: 'paintpalette', android: 'palette', web: 'palette' },
  feedback: { ios: 'bubble.left.and.exclamationmark.bubble.right', android: 'feedback', web: 'feedback' },
  key: { ios: 'key', android: 'key', web: 'key' },
  warning: { ios: 'exclamationmark.triangle', android: 'warning', web: 'warning' },
  dragHandle: { ios: 'line.3.horizontal', android: 'menu', web: 'menu' },
  folder: { ios: 'folder', android: 'folder', web: 'folder' },
  share: { ios: 'square.and.arrow.up', android: 'share', web: 'share' },
  photo: { ios: 'photo', android: 'photo_library', web: 'photo_library' },
  json: { ios: 'doc.text', android: 'data_object', web: 'data_object' },
  globe: { ios: 'globe', android: 'language', web: 'language' },
  openInNew: { ios: 'arrow.up.right.square', android: 'open_in_new', web: 'open_in_new' },
  dropdown: { ios: 'chevron.down', android: 'arrow_drop_down', web: 'arrow_drop_down' },
  cloud: { ios: 'icloud', android: 'cloud', web: 'cloud' },
  cloudDone: { ios: 'checkmark.icloud', android: 'cloud_done', web: 'cloud_done' },
  cloudOff: { ios: 'icloud.slash', android: 'cloud_off', web: 'cloud_off' },
  sync: { ios: 'arrow.triangle.2.circlepath', android: 'sync', web: 'sync' },
  history: { ios: 'clock.arrow.circlepath', android: 'history', web: 'history' },
  logout: { ios: 'rectangle.portrait.and.arrow.right', android: 'logout', web: 'logout' },
  systemUpdate: { ios: 'arrow.down.app', android: 'system_update', web: 'system_update' },
  coffee: { ios: 'cup.and.saucer', android: 'coffee', web: 'coffee' },
  arrowForward: { ios: 'arrow.right', android: 'arrow_forward', web: 'arrow_forward' },
  sms: { ios: 'message', android: 'sms', web: 'sms' },
  battery: { ios: 'battery.100', android: 'battery_saver', web: 'battery_saver' },
  flag: { ios: 'flag', android: 'flag', web: 'flag' },
  verified: { ios: 'checkmark.shield', android: 'verified_user', web: 'verified_user' },
  more: { ios: 'ellipsis', android: 'more_horiz', web: 'more_horiz' },
  science: { ios: 'flask', android: 'science', web: 'science' },
  target: { ios: 'target', android: 'track_changes', web: 'track_changes' },
  backup: { ios: 'clock.arrow.circlepath', android: 'settings_backup_restore', web: 'settings_backup_restore' },
} as const satisfies Record<string, SymbolViewProps['name']>;

export type IconName = keyof typeof ICONS;

export interface IconProps {
  name: IconName;
  size?: number;
  color?: ColorValue;
}

export function Icon({ name, size = 24, color }: IconProps) {
  const colors = useTheme();
  // Android draws these as font glyphs, which grow with the system font size while their box stays `size`;
  // with large text or display zoom they'd be cut off. `style` keeps the box, the smaller size undoes the scaling.
  const { fontScale } = useWindowDimensions();
  if (name === 'traky') return <SvgXml xml={TRAKY_GLYPH_XML} width={size} height={size} color={color ?? colors.text} />;
  const glyph = Platform.OS === 'android' ? size / fontScale : size;
  return <SymbolView name={ICONS[name]} size={glyph} style={{ width: size, height: size }} tintColor={color ?? colors.text} />;
}
