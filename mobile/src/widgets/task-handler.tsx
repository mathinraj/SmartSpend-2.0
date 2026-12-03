import type { WidgetTaskHandlerProps } from 'react-native-android-widget';

import { readWidgetData, widgetDataForNow } from '@/lib/widget-data';
import { renderWidgetByName } from '@/widgets/widgets';

/**
 * Runs in the background when Android adds, resizes, or refreshes a widget. It draws from the numbers
 * the app last saved, without opening the database.
 */
export async function widgetTaskHandler({ widgetInfo, widgetAction, renderWidget }: WidgetTaskHandlerProps) {
  if (widgetAction === 'WIDGET_DELETED' || widgetAction === 'WIDGET_CLICK') return;
  const widget = renderWidgetByName(widgetInfo.widgetName, widgetDataForNow(readWidgetData()), widgetInfo);
  if (widget) renderWidget(widget);
}
