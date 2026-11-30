import type { WidgetTaskHandlerProps } from 'react-native-android-widget';

import { readWidgetData, widgetDataForNow } from '@/lib/widget-data';
import { QUICK_ADD_WIDGET, THIS_MONTH_WIDGET, quickAddWidget, thisMonthWidget } from '@/widgets/widgets';

/**
 * Runs in the background when Android adds, resizes, or refreshes a widget. It draws from the numbers
 * the app last saved, without opening the database.
 */
export async function widgetTaskHandler({ widgetInfo, widgetAction, renderWidget }: WidgetTaskHandlerProps) {
  if (widgetAction === 'WIDGET_DELETED' || widgetAction === 'WIDGET_CLICK') return;
  if (widgetInfo.widgetName === QUICK_ADD_WIDGET) renderWidget(quickAddWidget(widgetInfo));
  else if (widgetInfo.widgetName === THIS_MONTH_WIDGET) renderWidget(thisMonthWidget(widgetDataForNow(readWidgetData()), widgetInfo));
}
