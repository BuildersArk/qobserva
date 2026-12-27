import { useSyncExternalStore } from 'react';

export type Theme = 'dark' | 'light';

const KEY = 'qobserva-theme';
const listeners = new Set<() => void>();
const root = document.documentElement;

function stored(): Theme {
  try {
    return localStorage.getItem(KEY) === 'light' ? 'light' : 'dark';
  } catch {
    return 'dark'; // storage is blocked in this browser
  }
}

export function setTheme(theme: Theme) {
  root.dataset.theme = theme;
  try {
    localStorage.setItem(KEY, theme);
  } catch {
    // Kept for this page only.
  }
  listeners.forEach((l) => l());
}

root.dataset.theme = stored(); // before the first render, so the page does not flash

export function useTheme(): Theme {
  return useSyncExternalStore(
    (l) => { listeners.add(l); return () => listeners.delete(l); },
    () => (root.dataset.theme === 'light' ? 'light' : 'dark'),
  );
}
