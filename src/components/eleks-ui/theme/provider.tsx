import { createContext, useEffect, useState } from 'react';
import { ThemeProvider } from '@mui/material/styles';
import { eleksLightTheme, eleksDarkTheme } from './eleks-theme';

type ThemeMode = 'light' | 'dark';

const THEME_STORAGE_KEY = 'eleks-ui-theme-mode';
const DEFAULT_THEME_MODE: ThemeMode = 'dark';

const isThemeMode = (value: unknown): value is ThemeMode =>
  value === 'light' || value === 'dark';

const readStoredMode = (): ThemeMode => {
  try {
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
    return isThemeMode(stored) ? stored : DEFAULT_THEME_MODE;
  } catch {
    // localStorage can be unavailable (privacy mode, blocked storage)
    return DEFAULT_THEME_MODE;
  }
};

export interface EleksUIThemeContextValue {
  mode: ThemeMode;
  toggleTheme: () => void;
  setTheme: (mode: ThemeMode) => void;
}

export const EleksUIThemeContext =
  createContext<EleksUIThemeContextValue | null>(null);

export const EleksUIThemeProvider = ({
  children
}: {
  children: React.ReactNode;
}) => {
  const [mode, setMode] = useState<ThemeMode>(readStoredMode);

  useEffect(() => {
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, mode);
    } catch {
      // Ignore write failures; the theme still works for this session
    }
  }, [mode]);

  const toggleTheme = () => {
    setMode((prev: ThemeMode) => (prev === 'dark' ? 'light' : 'dark'));
  };

  const value: EleksUIThemeContextValue = {
    mode,
    toggleTheme,
    setTheme: setMode
  };

  const theme = mode === 'dark' ? eleksDarkTheme : eleksLightTheme;

  return (
    <EleksUIThemeContext.Provider value={value}>
      <ThemeProvider theme={theme}>{children}</ThemeProvider>
    </EleksUIThemeContext.Provider>
  );
};
