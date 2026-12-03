import { useSyncExternalStore } from 'react';

import type { HomeSection, Settings } from '@/types/models';

const ALL_SECTIONS: HomeSection[] = ['accounts', 'shortcuts', 'due', 'budgets', 'recent'];

/** The saved order, with unknown entries dropped and any section it's missing added at the end. */
export function homeOrder(settings: Pick<Settings, 'homeOrder'> | undefined): HomeSection[] {
  const saved = (settings?.homeOrder ?? []).filter((s, i, all) => ALL_SECTIONS.includes(s) && all.indexOf(s) === i);
  return [...saved, ...ALL_SECTIONS.filter((s) => !saved.includes(s))];
}

/** Whether a section is switched on. Accounts keeps its own synced setting. */
export function homeSectionVisible(settings: Settings | undefined, section: HomeSection): boolean {
  if (section === 'accounts') return settings?.showAccountsOnHome ?? true;
  return !(settings?.homeHidden ?? []).includes(section);
}

// Whether the "Customize home" sheet is open. Shared so Settings → Customize can open it on Home.
let open = false;
const listeners = new Set<() => void>();

function setOpen(value: boolean) {
  open = value;
  listeners.forEach((listener) => listener());
}

export const openHomeCustomizer = () => setOpen(true);
export const closeHomeCustomizer = () => setOpen(false);

export function useHomeCustomizerOpen(): boolean {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => open
  );
}
