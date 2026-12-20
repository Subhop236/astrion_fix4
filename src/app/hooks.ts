/** Shared app hooks. */
import { useCallback, useEffect, useState } from 'react';
import { usePreferences } from './store';

export interface UiHelpers {
  language: 'en' | 'hi';
  level: 'beginner' | 'student' | 'advanced';
  /** Pick the string for the active language: `t('English', 'हिंदी')`. */
  t: (en: string, hi: string) => string;
}

export function useUi(): UiHelpers {
  const language = usePreferences((s) => s.language);
  const level = usePreferences((s) => s.explanationLevel);
  const t = useCallback((en: string, hi: string) => (language === 'hi' ? hi : en), [language]);
  return { language, level, t };
}

/** Tracks navigator.onLine with online/offline events. */
export function useOnlineStatus(): boolean {
  const [online, setOnline] = useState<boolean>(() =>
    typeof navigator === 'undefined' ? true : navigator.onLine !== false,
  );
  useEffect(() => {
    const goOnline = () => setOnline(true);
    const goOffline = () => setOnline(false);
    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);
    return () => {
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
    };
  }, []);
  return online;
}

export function usePageTitle(title: string): void {
  useEffect(() => {
    document.title = `${title} · ASTRION`;
    return () => {
      document.title = 'ASTRION — Earth & Space Observatory';
    };
  }, [title]);
}

/** Read a numeric query parameter within bounds, falling back to a default. */
export function readIntParam(params: URLSearchParams, key: string, fallback: number, min: number, max: number): number {
  const raw = params.get(key);
  if (raw === null || raw.trim() === '') return fallback;
  const value = Number(raw);
  if (!Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, Math.round(value)));
}

export function readStringParam(params: URLSearchParams, key: string, fallback: string): string {
  const raw = params.get(key);
  return raw && raw.trim() !== '' ? raw : fallback;
}
