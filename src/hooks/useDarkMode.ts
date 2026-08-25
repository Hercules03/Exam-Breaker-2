import { useState, useEffect, useCallback } from 'react';

export type ThemePreference = 'light' | 'dark' | 'system';

const STORAGE_KEY = 'themePreference';

function readPreference(): ThemePreference {
  const stored = localStorage.getItem(STORAGE_KEY);
  if (stored === 'light' || stored === 'dark' || stored === 'system') return stored;
  // Migrate the old binary flag written by previous versions.
  if (localStorage.getItem('darkMode') === 'true') return 'dark';
  if (localStorage.getItem('darkMode') === 'false') return 'light';
  return 'system';
}

function resolve(preference: ThemePreference): boolean {
  if (preference === 'system') {
    return window.matchMedia('(prefers-color-scheme: dark)').matches;
  }
  return preference === 'dark';
}

export function useTheme(): [ThemePreference, (next: ThemePreference) => void, boolean] {
  const [preference, setPreferenceState] = useState<ThemePreference>(readPreference);
  const [isDark, setIsDark] = useState(() => resolve(readPreference()));

  useEffect(() => {
    const apply = () => {
      const dark = resolve(preference);
      document.documentElement.classList.toggle('dark', dark);
      setIsDark(dark);
    };
    apply();

    if (preference !== 'system') return;
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    media.addEventListener('change', apply);
    return () => media.removeEventListener('change', apply);
  }, [preference]);

  const setPreference = useCallback((next: ThemePreference) => {
    localStorage.setItem(STORAGE_KEY, next);
    localStorage.removeItem('darkMode');
    setPreferenceState(next);
  }, []);

  return [preference, setPreference, isDark];
}
