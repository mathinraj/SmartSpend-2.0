import { FlexWidget, TextWidget, type WidgetRepresentation } from 'react-native-android-widget';

import { localeTag, t } from '@/i18n';
import { formatCurrency } from '@/lib/format';
import type { WidgetData } from '@/lib/widget-data';

/** Widget names, as declared to the config plugin in app.json. */
export const QUICK_ADD_WIDGET = 'QuickAdd';
export const THIS_MONTH_WIDGET = 'ThisMonth';

const ADD_URI = 'spendtrak://transaction/new';
const PADDING = 16;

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

/** "+ Add expense": opens Add transaction. */
export function quickAddWidget(): WidgetRepresentation {
  return (
    <FlexWidget
      clickAction="OPEN_URI"
      clickActionData={{ uri: ADD_URI }}
      accessibilityLabel={t('Add an expense in SpendTrak')}
      style={{
        height: 'match_parent',
        width: 'match_parent',
        backgroundColor: PRIMARY,
        borderRadius: 20,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        flexGap: 8,
      }}>
      <TextWidget text="+" style={{ fontSize: 24, color: '#FFFFFF', fontWeight: '700' }} />
      <TextWidget text={t('Add expense')} style={{ fontSize: 15, color: '#FFFFFF', fontWeight: '700' }} />
    </FlexWidget>
  );
}

function thisMonth(data: WidgetData | null, width: number, c: Palette) {
  const month = new Date().toLocaleDateString(localeTag(), { month: 'long' });
  const trackWidth = Math.max(40, width - PADDING * 2);
  const budget = data?.budget ?? null;
  const used = budget && data ? data.spent / budget.amount : 0;
  const level = used > 1 ? 'over' : used >= 0.8 ? 'warn' : 'ok';
  const spentText = !data ? t('Open SpendTrak') : data.hidden ? '••••' : formatCurrency(data.spent, data.currency);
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

  return (
    <FlexWidget
      clickAction="OPEN_APP"
      accessibilityLabel={`SpendTrak, ${month}`}
      style={{
        height: 'match_parent',
        width: 'match_parent',
        backgroundColor: c.background,
        borderRadius: 20,
        padding: PADDING,
        flexDirection: 'column',
        justifyContent: 'space-between',
      }}>
      <FlexWidget style={{ width: 'match_parent', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <TextWidget text={`${month} · SpendTrak`} style={{ fontSize: 13, color: c.secondary }} />
        <FlexWidget
          clickAction="OPEN_URI"
          clickActionData={{ uri: ADD_URI }}
          accessibilityLabel={t('Add an expense')}
          style={{ backgroundColor: PRIMARY, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 5 }}>
          <TextWidget text={t('+ Add')} style={{ fontSize: 13, color: '#FFFFFF', fontWeight: '700' }} />
        </FlexWidget>
      </FlexWidget>
      <TextWidget text={spentText} style={{ fontSize: 26, color: c.text, fontWeight: '700' }} maxLines={1} truncate="END" />
      <FlexWidget style={{ width: 'match_parent', flexDirection: 'column', flexGap: 6 }}>
        {budget && data && !data.hidden ? (
          <FlexWidget style={{ width: trackWidth, height: 8, borderRadius: 4, backgroundColor: c.track }}>
            <FlexWidget
              style={{ width: Math.max(1, Math.round(trackWidth * Math.min(1, used))), height: 8, borderRadius: 4, backgroundColor: BAR[level] }}
            />
          </FlexWidget>
        ) : null}
        <TextWidget text={caption} style={{ fontSize: 12, color: level === 'over' && !data?.hidden ? BAR.over : c.secondary }} maxLines={1} truncate="END" />
      </FlexWidget>
    </FlexWidget>
  );
}

/** This month's spending, and the overall budget's bar when there is one. Tapping opens the app. */
export function thisMonthWidget(data: WidgetData | null, width: number): WidgetRepresentation {
  return { light: thisMonth(data, width, LIGHT), dark: thisMonth(data, width, DARK) };
}
