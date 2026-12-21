import { create } from 'zustand';
import type { ThemeMode, ThemeState } from '../../shared/ipc';
import { getApi, toErrorMessage } from '../api';

interface ThemeStore {
  mode: ThemeMode;
  isDark: boolean;
  error: string | null;
  init: () => () => void;
  toggle: () => Promise<void>;
}

const applyTheme = (isDark: boolean): void => {
  if (typeof document === 'undefined') return;
  document.documentElement.classList.toggle('dark', isDark);
};

let cleanup: (() => void) | null = null;

export const useThemeStore = create<ThemeStore>()((set) => ({
  mode: 'system',
  isDark: false,
  error: null,

  init: () => {
    if (cleanup) return cleanup;
    const api = getApi();
    const unsubscribe = api.theme.onChange((state: ThemeState) => {
      applyTheme(state.isDark);
      set({ mode: state.mode, isDark: state.isDark });
    });
    void api.theme
      .get()
      .then((state) => {
        applyTheme(state.isDark);
        set({ mode: state.mode, isDark: state.isDark });
      })
      .catch((error: unknown) => {
        set({ error: toErrorMessage(error) });
      });

    cleanup = () => {
      unsubscribe();
      cleanup = null;
    };
    return cleanup;
  },

  toggle: async () => {
    try {
      const state = await getApi().theme.toggle();
      applyTheme(state.isDark);
      set({ mode: state.mode, isDark: state.isDark, error: null });
    } catch (error) {
      set({ error: toErrorMessage(error) });
    }
  },
}));
