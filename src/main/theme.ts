import { nativeTheme } from 'electron';
import type { ThemeMode, ThemeState } from '../shared/ipc';
import type { SettingsRepository } from './database/settings';

const THEME_KEY = 'theme';

const isThemeMode = (value: string | null): value is ThemeMode =>
  value === 'light' || value === 'dark' || value === 'system';

export function getThemeState(): ThemeState {
  return {
    mode: nativeTheme.themeSource,
    isDark: nativeTheme.shouldUseDarkColors,
  };
}

/** Restores the persisted theme preference (defaults to dark). */
export function initTheme(settings: SettingsRepository): ThemeState {
  const stored = settings.get(THEME_KEY);
  if (isThemeMode(stored)) {
    nativeTheme.themeSource = stored;
  } else {
    nativeTheme.themeSource = 'dark';
  }
  return getThemeState();
}

export function toggleTheme(settings: SettingsRepository): ThemeState {
  const next: ThemeMode = nativeTheme.shouldUseDarkColors ? 'light' : 'dark';
  nativeTheme.themeSource = next;
  settings.set(THEME_KEY, next);
  return getThemeState();
}
