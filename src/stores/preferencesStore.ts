/**
 * User preferences.
 *
 * Deliberately small and explicit. Persistence is handled by
 * `src/services/preferenceService.ts` so the store stays testable in isolation.
 */
import { create } from 'zustand';

export type MotionPreference = 'system' | 'on' | 'off';

/** 'system' follows the OS appearance; the other two override it. */
export type ThemePreference = 'system' | 'light' | 'dark';

export type Preferences = {
  /** Light, dark, or whatever the device is set to. */
  themeMode: ThemePreference;
  /** Keep the screen awake during an active session. */
  keepAwake: boolean;
  /** Voice cues on transitions and side changes. */
  voiceCues: boolean;
  /** Haptics on transitions, side changes and completion. */
  haptics: boolean;
  /** Motion overrides the OS setting when set to 'on' or 'off'. */
  reduceMotion: MotionPreference;
  /** Spoken countdown announcements for screen reader users. */
  spokenCountdown: boolean;
  /** Has the first-use safety disclosure been acknowledged? */
  safetyAcknowledged: boolean;
  /** Has the Home tour / first run happened? */
  onboardingComplete: boolean;
};

export const DEFAULT_PREFERENCES: Preferences = {
  themeMode: 'system',
  keepAwake: true,
  voiceCues: false,
  haptics: true,
  reduceMotion: 'system',
  // Screen reader announcements of phase changes are always on; this controls
  // the more chatty countdown.
  spokenCountdown: false,
  safetyAcknowledged: false,
  onboardingComplete: false,
};

export type PreferencesState = Preferences & {
  hydrated: boolean;
  hydrate: (preferences: Partial<Preferences>) => void;
  set: <K extends keyof Preferences>(key: K, value: Preferences[K]) => void;
  reset: () => void;
};

export const usePreferencesStore = create<PreferencesState>((set) => ({
  ...DEFAULT_PREFERENCES,
  hydrated: false,
  hydrate: (preferences) => set({ ...preferences, hydrated: true }),
  set: (key, value) => set({ [key]: value } as Partial<PreferencesState>),
  reset: () => set({ ...DEFAULT_PREFERENCES }),
}));

/** Non-reactive read, for services that cannot use hooks. */
export function readPreferences(): Preferences {
  const state = usePreferencesStore.getState();
  return {
    themeMode: state.themeMode,
    keepAwake: state.keepAwake,
    voiceCues: state.voiceCues,
    haptics: state.haptics,
    reduceMotion: state.reduceMotion,
    spokenCountdown: state.spokenCountdown,
    safetyAcknowledged: state.safetyAcknowledged,
    onboardingComplete: state.onboardingComplete,
  };
}
