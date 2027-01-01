import { useSyncExternalStore } from 'react';

// Set when the app was opened from a reminder notification: Home then shows a shortcut to reminder
// settings until the app is closed, for people who want to change or stop it.
let shown = false;
const listeners = new Set<() => void>();

export function showReminderShortcut() {
  if (shown) return;
  shown = true;
  listeners.forEach((listener) => listener());
}

export function useReminderShortcut(): boolean {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => shown
  );
}
