/**
 * Theme runtime.
 *
 * The palette is resolved from the user's theme preference (system / light /
 * dark) and installed before the tree renders. Colors are read through proxies
 * at render time, so a scheme change only needs the tree to re-render: the
 * provider subscribes to the preference, and the root shell (which reads the
 * scheme for the status bar) re-renders its navigator, which repaints the
 * screens. Nothing unmounts, so navigation state survives a theme switch.
 */
import type { ReactNode } from 'react';
import { useColorScheme, type ColorSchemeName } from 'react-native';

import { usePreferencesStore, type ThemePreference } from '@/stores/preferencesStore';

import { activeScheme, paletteFor, setActiveScheme, type ColorScheme } from './tokens';

/** Resolves the preference against the OS appearance. */
export function resolveScheme(mode: ThemePreference, os: ColorSchemeName): ColorScheme {
  if (mode === 'light' || mode === 'dark') return mode;
  return os === 'dark' ? 'dark' : 'light';
}

export function useThemeScheme(): ColorScheme {
  const mode = usePreferencesStore((state) => state.themeMode);
  return resolveScheme(mode, useColorScheme());
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const scheme = useThemeScheme();
  // Set synchronously so the very first read in this render already resolves
  // to the right palette.
  if (activeScheme() !== scheme) setActiveScheme(scheme);

  return <>{children}</>;
}

/** The active palette, for the rare component that needs a value immediately. */
export function usePalette() {
  return paletteFor(useThemeScheme());
}
