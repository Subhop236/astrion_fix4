/** React hook for optional live current weather with cancellation and auto-refresh. */
import { useCallback, useEffect, useRef, useState } from 'react';
import type { CurrentWeather } from '../types';
import {
  LiveWeatherError,
  fetchCurrentWeather,
  type WeatherCity,
} from '../services/data/liveWeather';

export type LiveStatus = 'idle' | 'loading' | 'ready' | 'error';

export interface CurrentWeatherState {
  status: LiveStatus;
  data: CurrentWeather | null;
  error: LiveWeatherError | null;
  /** True when a previous snapshot is shown because the latest refresh failed. */
  stale: boolean;
}

const AUTO_REFRESH_MS = 10 * 60 * 1000;

export function useCurrentWeather(
  city: WeatherCity | null,
  options: { enabled?: boolean; autoRefreshMs?: number } = {},
) {
  const { enabled = true, autoRefreshMs = AUTO_REFRESH_MS } = options;
  const [state, setState] = useState<CurrentWeatherState>({ status: 'idle', data: null, error: null, stale: false });
  const abortRef = useRef<AbortController | null>(null);
  const seqRef = useRef(0);
  const cityRef = useRef<WeatherCity | null>(city);
  cityRef.current = city;

  const load = useCallback(
    async (force = false) => {
      const activeCity = cityRef.current;
      if (!activeCity || !enabled) return;
      const seq = ++seqRef.current;
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      setState((prev) => {
        const sameCity = prev.data?.cityId === activeCity.id;
        return {
          status: 'loading',
          data: sameCity ? prev.data : null,
          error: null,
          stale: sameCity ? prev.stale : false,
        };
      });
      try {
        const data = await fetchCurrentWeather(activeCity, { signal: controller.signal, force });
        if (seq !== seqRef.current) return;
        setState({ status: 'ready', data, error: null, stale: false });
      } catch (error) {
        if (seq !== seqRef.current) return;
        const normalized =
          error instanceof LiveWeatherError
            ? error
            : new LiveWeatherError('network', error instanceof Error ? error.message : 'The weather request failed.');
        if (normalized.code === 'aborted') return;
        setState((prev) => {
          const sameCity = prev.data?.cityId === activeCity.id;
          return {
            status: 'error',
            data: sameCity ? prev.data : null,
            error: normalized,
            stale: sameCity,
          };
        });
      }
    },
    [enabled],
  );

  const cityKey = city ? `${city.id}:${city.latitude}:${city.longitude}` : '';

  useEffect(() => {
    if (!enabled || !city) {
      seqRef.current += 1;
      abortRef.current?.abort();
      setState({ status: 'idle', data: null, error: null, stale: false });
      return;
    }
    void load(false);
    const refreshIfVisible = () => {
      if (document.visibilityState === 'visible' && (typeof navigator === 'undefined' || navigator.onLine !== false)) {
        void load(true);
      }
    };
    const timer = window.setInterval(refreshIfVisible, autoRefreshMs);
    document.addEventListener('visibilitychange', refreshIfVisible);
    window.addEventListener('online', refreshIfVisible);
    return () => {
      seqRef.current += 1;
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', refreshIfVisible);
      window.removeEventListener('online', refreshIfVisible);
      abortRef.current?.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cityKey, enabled, autoRefreshMs, load]);

  const refresh = useCallback(() => {
    void load(true);
  }, [load]);

  return { ...state, refresh };
}
