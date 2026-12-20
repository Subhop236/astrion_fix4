/** React hook for the optional ISS position tracker (off by default). */
import { useCallback, useEffect, useRef, useState } from 'react';
import type { IssPosition } from '../types';
import { ISS_REFRESH_MS, IssError, fetchIssPosition } from '../services/data/issClient';
import type { LiveStatus } from './useLiveWeather';

export interface IssState {
  status: LiveStatus;
  data: IssPosition | null;
  error: IssError | null;
  stale: boolean;
}

export function useIssPosition(enabled: boolean) {
  const [state, setState] = useState<IssState>({ status: 'idle', data: null, error: null, stale: false });
  const abortRef = useRef<AbortController | null>(null);
  const seqRef = useRef(0);

  const load = useCallback(
    async (force = false) => {
      if (!enabled) return;
      const seq = ++seqRef.current;
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      setState((prev) => ({ status: 'loading', data: prev.data, error: null, stale: prev.stale }));
      try {
        const data = await fetchIssPosition({ signal: controller.signal, force });
        if (seq !== seqRef.current) return;
        setState({ status: 'ready', data, error: null, stale: false });
      } catch (error) {
        if (seq !== seqRef.current) return;
        const normalized = error instanceof IssError ? error : new IssError('network', error instanceof Error ? error.message : 'The ISS request failed.');
        if (normalized.code === 'aborted') return;
        setState((prev) => ({
          status: 'error',
          data: prev.data,
          error: normalized,
          stale: Boolean(prev.data),
        }));
      }
    },
    [enabled],
  );

  useEffect(() => {
    if (!enabled) {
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
    const timer = window.setInterval(refreshIfVisible, ISS_REFRESH_MS);
    document.addEventListener('visibilitychange', refreshIfVisible);
    window.addEventListener('online', refreshIfVisible);
    return () => {
      seqRef.current += 1;
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', refreshIfVisible);
      window.removeEventListener('online', refreshIfVisible);
      abortRef.current?.abort();
    };
  }, [enabled, load]);

  const refresh = useCallback(() => {
    void load(true);
  }, [load]);

  return { ...state, refresh };
}
