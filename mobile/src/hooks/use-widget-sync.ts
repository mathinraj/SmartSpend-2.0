import { addDatabaseChangeListener, useSQLiteContext } from 'expo-sqlite';
import { useEffect } from 'react';
import { Platform } from 'react-native';
import { requestWidgetUpdate } from 'react-native-android-widget';

import { computeWidgetData, writeWidgetData } from '@/lib/widget-data';
import { WIDGET_RENDERERS } from '@/widgets/widgets';

const WATCH = new Set(['transactions', 'budgets', 'settings', 'planned_payments', 'categories']);

/** Saves the widget numbers and redraws placed widgets: at launch and after the data they show changes. */
export function useWidgetSync() {
  const db = useSQLiteContext();
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const update = async () => {
      const data = await computeWidgetData(db);
      writeWidgetData(data);
      for (const [widgetName, render] of Object.entries(WIDGET_RENDERERS)) {
        await requestWidgetUpdate({ widgetName, renderWidget: (info) => render(data, info) });
      }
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
