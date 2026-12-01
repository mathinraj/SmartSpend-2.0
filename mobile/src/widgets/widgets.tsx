import { FlexWidget, TextWidget, type WidgetRepresentation } from 'react-native-android-widget';

import { localeTag, t } from '@/i18n';
import { formatCompactCurrency, formatCurrency } from '@/lib/format';
import type { WidgetData } from '@/lib/widget-data';

/** Widget names, as declared to the config plugin in app.json. */
export const QUICK_ADD_WIDGET = 'QuickAdd';
export const THIS_MONTH_WIDGET = 'ThisMonth';

/** A widget's size in dp, from `widgetInfo`. */
export interface WidgetSize {
  width: number;
  height: number;
}

const ADD_URI = 'spendtrak://transaction/new';
/** Below this width (dp) a widget is one or two cells wide. */
const NARROW = 220;
/** Below this height (dp) a widget is one row (launchers report up to about 110dp for one). */
const SHORT = 130;
/** Below this width or height (dp) a widget is about one cell. */
const TINY = 100;

type HexColor = `#${string}`;
interface Palette {
  background: HexColor;
  text: HexColor;
  secondary: HexColor;
  track: HexColor;
}
const LIGHT: Palette = { background: '#FFFFFF', text: '#2D3436', secondary: '#636E72', track: '#F0F1F8' };
const DARK: Palette = { background: '#1E1E1E', text: '#E0E0E0', secondary: '#9E9E9E', track: '#2A2A2A' };
const PRIMARY: HexColor = '#6C5CE7';
const BAR = { ok: '#00B894', warn: '#FDCB6E', over: '#FF6B6B' } as const satisfies Record<string, HexColor>;

/** "+ Add expense": opens Add transaction. One cell shows just the "+". */
export function quickAddWidget({ width, height }: WidgetSize): WidgetRepresentation {
  const iconOnly = width < TINY;
  const tall = height >= SHORT;
  return (
    <FlexWidget
      clickAction="OPEN_URI"
      clickActionData={{ uri: ADD_URI }}
      accessibilityLabel={t('Add an expense in SpendTrak')}
      style={{
        height: 'match_parent',
        width: 'match_parent',
        backgroundColor: PRIMARY,
        borderRadius: iconOnly ? 18 : 20,
        flexDirection: tall ? 'column' : 'row',
        alignItems: 'center',
        justifyContent: 'center',
        flexGap: tall ? 2 : 8,
      }}>
      <TextWidget text="+" style={{ fontSize: iconOnly || tall ? 32 : 24, color: '#FFFFFF', fontWeight: '700' }} />
      {iconOnly ? null : (
        <TextWidget text={t('Add expense')} style={{ fontSize: 15, color: '#FFFFFF', fontWeight: '700' }} maxLines={1} truncate="END" />
      )}
    </FlexWidget>
  );
}

function addButton(compact: boolean) {
  return (
    <FlexWidget
      clickAction="OPEN_URI"
      clickActionData={{ uri: ADD_URI }}
      accessibilityLabel={t('Add an expense')}
      style={{ backgroundColor: PRIMARY, borderRadius: 14, paddingHorizontal: compact ? 9 : 12, paddingVertical: 5 }}>
      <TextWidget text={compact ? '+' : t('+ Add')} style={{ fontSize: compact ? 16 : 13, color: '#FFFFFF', fontWeight: '700' }} />
    </FlexWidget>
  );
}

function bar(width: number, used: number, color: HexColor, c: Palette) {
  return (
    <FlexWidget style={{ width, height: 6, borderRadius: 3, backgroundColor: c.track }}>
      <FlexWidget style={{ width: Math.max(1, Math.round(width * Math.min(1, used))), height: 6, borderRadius: 3, backgroundColor: color }} />
    </FlexWidget>
  );
}

function thisMonth(data: WidgetData | null, { width, height }: WidgetSize, c: Palette) {
  const now = new Date();
  const month = now.toLocaleDateString(localeTag(), { month: 'long' });
  const budget = data?.budget ?? null;
  const used = budget && data ? data.spent / budget.amount : 0;
  const level = used > 1 ? 'over' : used >= 0.8 ? 'warn' : 'ok';
  const showBar = Boolean(budget && data && !data.hidden);
  const captionColor = level === 'over' && !data?.hidden ? BAR.over : c.secondary;
  const tiny = width < TINY || height < 70;
  const narrow = width < NARROW;
  const short = height < SHORT;
  const padding = tiny ? 8 : short ? 12 : 16;
  const trackWidth = Math.max(24, width - padding * 2);

  const spentText = !data
    ? tiny
      ? 'SpendTrak'
      : t('Open SpendTrak')
    : data.hidden
      ? '••••'
      : narrow
        ? formatCompactCurrency(data.spent, data.currency)
        : formatCurrency(data.spent, data.currency);
  const caption = !data
    ? t('to start tracking')
    : data.hidden
      ? t('Hidden · open SpendTrak to see')
      : budget
        ? data.spent > budget.amount
          ? t('{over} over your {budget} budget', {
              over: formatCurrency(data.spent - budget.amount, data.currency),
              budget: formatCurrency(budget.amount, data.currency),
            })
          : t('{left} left of {budget}', {
              left: formatCurrency(budget.amount - data.spent, data.currency),
              budget: formatCurrency(budget.amount, data.currency),
            })
        : t('spent this month');

  const frame = {
    height: 'match_parent',
    width: 'match_parent',
    backgroundColor: c.background,
    borderRadius: tiny ? 18 : 20,
    padding,
  } as const;

  // About one cell: the month and the amount, with the budget bar when there's room.
  if (tiny) {
    return (
      <FlexWidget
        clickAction="OPEN_APP"
        accessibilityLabel={`SpendTrak, ${month}`}
        style={{ ...frame, flexDirection: 'column', alignItems: 'center', justifyContent: 'center', flexGap: 4 }}>
        <TextWidget
          text={now.toLocaleDateString(localeTag(), { month: 'short' })}
          style={{ fontSize: 11, color: c.secondary }}
          maxLines={1}
          truncate="END"
        />
        <TextWidget
          text={spentText}
          style={{ fontSize: data ? 16 : 12, color: showBar && level === 'over' ? BAR.over : c.text, fontWeight: '700' }}
          maxLines={1}
          truncate="END"
        />
        {showBar && height >= 60 ? bar(trackWidth, used, BAR[level], c) : null}
      </FlexWidget>
    );
  }

  // One row: the amount on the left and "+ Add" on the right, the budget bar under them when it fits.
  if (short) {
    return (
      <FlexWidget
        clickAction="OPEN_APP"
        accessibilityLabel={`SpendTrak, ${month}`}
        style={{ ...frame, flexDirection: 'column', justifyContent: 'center', flexGap: 6 }}>
        <FlexWidget style={{ width: 'match_parent', flexDirection: 'row', alignItems: 'center', flexGap: 8 }}>
          <FlexWidget style={{ flex: 1, flexDirection: 'column', flexGap: 2 }}>
            <TextWidget
              text={narrow ? month : caption}
              style={{ fontSize: 12, color: narrow ? c.secondary : captionColor }}
              maxLines={1}
              truncate="END"
            />
            <TextWidget text={spentText} style={{ fontSize: 20, color: c.text, fontWeight: '700' }} maxLines={1} truncate="END" />
          </FlexWidget>
          {narrow ? null : addButton(false)}
        </FlexWidget>
        {showBar && height >= 90 ? bar(trackWidth, used, BAR[level], c) : null}
      </FlexWidget>
    );
  }

  // Two rows or more: the month and "+ Add", the amount, then the budget bar and what's left.
  return (
    <FlexWidget
      clickAction="OPEN_APP"
      accessibilityLabel={`SpendTrak, ${month}`}
      style={{ ...frame, flexDirection: 'column', justifyContent: 'space-between' }}>
      <FlexWidget style={{ width: 'match_parent', flexDirection: 'row', alignItems: 'center', flexGap: 6 }}>
        <FlexWidget style={{ flex: 1 }}>
          <TextWidget
            text={narrow ? month : `${month} · SpendTrak`}
            style={{ fontSize: 13, color: c.secondary }}
            maxLines={1}
            truncate="END"
          />
        </FlexWidget>
        {addButton(narrow)}
      </FlexWidget>
      <TextWidget text={spentText} style={{ fontSize: narrow ? 22 : 26, color: c.text, fontWeight: '700' }} maxLines={1} truncate="END" />
      <FlexWidget style={{ width: 'match_parent', flexDirection: 'column', flexGap: 6 }}>
        {showBar ? bar(trackWidth, used, BAR[level], c) : null}
        <TextWidget text={caption} style={{ fontSize: 12, color: captionColor }} maxLines={narrow ? 2 : 1} truncate="END" />
      </FlexWidget>
    </FlexWidget>
  );
}

/** This month's spending, and the overall budget's bar when there is one. Tapping opens the app. */
export function thisMonthWidget(data: WidgetData | null, size: WidgetSize): WidgetRepresentation {
  return { light: thisMonth(data, size, LIGHT), dark: thisMonth(data, size, DARK) };
}
