import { createContext, useEffect, useState } from 'react';
import CssBaseline from '@mui/material/CssBaseline';
import { ThemeProvider } from '@mui/material/styles';
import { eleksLightTheme, eleksDarkTheme } from './eleks-theme';

type ThemeMode = 'light' | 'dark';

const THEME_STORAGE_KEY = 'eleks-ui-theme';

export interface EleksUIThemeContextValue {
  mode: ThemeMode;
  toggleTheme: () => void;
  setTheme: (mode: ThemeMode) => void;
}

export const EleksUIThemeContext =
  createContext<EleksUIThemeContextValue | null>(null);

const readStoredTheme = (): ThemeMode => {
  try {
    const stored = localStorage.getItem(THEME_STORAGE_KEY);
    if (stored === 'light' || stored === 'dark') {
      return stored;
    }
  } catch {
    // localStorage may be unavailable
  }
  return 'dark';
};

const persistTheme = (mode: ThemeMode) => {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, mode);
  } catch {
    // localStorage may be unavailable
  }
};

export const EleksUIThemeProvider = ({
  children,
}: {
  children: React.ReactNode;
}) => {
  const [mode, setMode] = useState<ThemeMode>(readStoredTheme);

  useEffect(() => {
    persistTheme(mode);
  }, [mode]);

  const toggleTheme = () => {
    setMode((prev: ThemeMode) => (prev === 'dark' ? 'light' : 'dark'));
  };

  const value: EleksUIThemeContextValue = {
    mode,
    toggleTheme,
    setTheme: setMode,
  };

  const theme = mode === 'dark' ? eleksDarkTheme : eleksLightTheme;

  return (
    <EleksUIThemeContext.Provider value={value}>
      <ThemeProvider theme={theme}>
        <CssBaseline />
        {children}
      </ThemeProvider>
    </EleksUIThemeContext.Provider>
  );
};
