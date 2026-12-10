/**
 * NutriSnap Theme Context
 *
 * Reads `profile.themeMode` from the Zustand store and provides the
 * matching colour palette to the component tree.
 */

import React, { createContext, useContext } from 'react';
import { lightColors, darkColors, AppColors } from './colors';
import { useStore } from '../store/useStore';

type ThemeMode = 'light' | 'dark';

interface ThemeContextValue {
  colors: AppColors;
  mode: ThemeMode;
  isDark: boolean;
}

const ThemeContext = createContext<ThemeContextValue>({
  colors: lightColors,
  mode: 'light',
  isDark: false,
});

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const themeMode = useStore((s) => s.profile.themeMode) ?? 'light';
  const isDark = themeMode === 'dark';
  const value: ThemeContextValue = {
    colors: isDark ? darkColors : lightColors,
    mode: themeMode,
    isDark,
  };

  return (
    <ThemeContext.Provider value={value}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  return useContext(ThemeContext);
}
