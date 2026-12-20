/** User preferences persisted in localStorage under `astrion:preferences`. */
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { ContrastPreference, ExplanationLevel, Language, MotionPreference, Preferences, TextSize, ThemePreference } from '../../types';

export const DEFAULT_PREFERENCES: Preferences = {
  language: 'en',
  explanationLevel: 'student',
  textSize: 'normal',
  contrast: 'normal',
  motion: 'system',
  theme: 'light',
};

export interface PreferencesState extends Preferences {
  setLanguage: (language: Language) => void;
  setExplanationLevel: (level: ExplanationLevel) => void;
  setTextSize: (textSize: TextSize) => void;
  setContrast: (contrast: ContrastPreference) => void;
  setMotion: (motion: MotionPreference) => void;
  setTheme: (theme: ThemePreference) => void;
  resetPreferences: () => void;
}

export const usePreferences = create<PreferencesState>()(
  persist(
    (set) => ({
      ...DEFAULT_PREFERENCES,
      setLanguage: (language) => set({ language }),
      setExplanationLevel: (explanationLevel) => set({ explanationLevel }),
      setTextSize: (textSize) => set({ textSize }),
      setContrast: (contrast) => set({ contrast }),
      setMotion: (motion) => set({ motion }),
      setTheme: (theme) => set({ theme }),
      resetPreferences: () => set({ ...DEFAULT_PREFERENCES }),
    }),
    {
      name: 'astrion:preferences',
      version: 1,
      partialize: (state) => ({
        language: state.language,
        explanationLevel: state.explanationLevel,
        textSize: state.textSize,
        contrast: state.contrast,
        motion: state.motion,
        theme: state.theme,
      }),
    },
  ),
);

/** Apply accessibility preferences to the <html> element. */
export function applyPreferencesToDocument(prefs: Preferences): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.dataset.textSize = prefs.textSize;
  root.dataset.contrast = prefs.contrast;
  root.dataset.motion = prefs.motion;
  root.dataset.theme = prefs.theme;
  root.lang = prefs.language === 'hi' ? 'hi' : 'en';
}
