import { addDatabaseChangeListener, useSQLiteContext } from 'expo-sqlite';
import { useEffect } from 'react';
import { Platform } from 'react-native';
import { requestWidgetUpdate } from 'react-native-android-widget';

import { computeWidgetData, writeWidgetData } from '@/lib/widget-data';
import { QUICK_ADD_WIDGET, THIS_MONTH_WIDGET, quickAddWidget, thisMonthWidget } from '@/widgets/widgets';

const WATCH = new Set(['transactions', 'budgets', 'settings']);

/** Saves the widget numbers and redraws placed widgets: at launch and after spending, budgets or settings change. */
export function useWidgetSync() {
  const db = useSQLiteContext();
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const update = async () => {
      const data = await computeWidgetData(db);
      writeWidgetData(data);
      await requestWidgetUpdate({ widgetName: THIS_MONTH_WIDGET, renderWidget: (info) => thisMonthWidget(data, info) });
      await requestWidgetUpdate({ widgetName: QUICK_ADD_WIDGET, renderWidget: (info) => quickAddWidget(info) });
    };
    const schedule = () => {
      clearTimeout(timer);
      timer = setTimeout(() => update().catch((error) => console.warn('Widget update failed', error)), 1000);
    };
    schedule();
    const subscription = addDatabaseChangeListener((event) => {
      if (WATCH.has(event.tableName)) schedule();
    });
    return () => {
      clearTimeout(timer);
      subscription.remove();
    };
  }, [db]);
}
