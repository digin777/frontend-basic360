'use client';

import { useCallback, useEffect, useState } from 'react';

export type ThemePreference = 'light' | 'dark' | 'system';

/** Same key the inline script in app/layout.tsx reads before the first paint. */
export const THEME_STORAGE_KEY = 'basic360-theme';
/** Until someone chooses, the app stays light (it was never following the system before). */
const DEFAULT_THEME: ThemePreference = 'light';

const isPreference = (v: unknown): v is ThemePreference => v === 'light' || v === 'dark' || v === 'system';

export function readThemePreference(): ThemePreference {
  try {
    const v = window.localStorage.getItem(THEME_STORAGE_KEY);
    return isPreference(v) ? v : DEFAULT_THEME;
  } catch {
    return DEFAULT_THEME; // storage blocked (private mode, policy): just use the default
  }
}

export function applyTheme(pref: ThemePreference) {
  const dark = pref === 'dark' || (pref === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.classList.toggle('dark', dark);
}

/** The person's light/dark/system choice, saved on this device and applied to the whole app. */
export function useTheme() {
  const [theme, setThemeState] = useState<ThemePreference>(DEFAULT_THEME);

  useEffect(() => setThemeState(readThemePreference()), []);

  // "System" follows the operating system live, including when it switches at sunset.
  useEffect(() => {
    if (theme !== 'system') return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => applyTheme('system');
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, [theme]);

  const setTheme = useCallback((next: ThemePreference) => {
    try { window.localStorage.setItem(THEME_STORAGE_KEY, next); } catch { /* still applies for this visit */ }
    applyTheme(next);
    setThemeState(next);
  }, []);

  return { theme, setTheme };
}
