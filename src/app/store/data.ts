/** Async loading state for the two bundled scientific datasets. */
import { create } from 'zustand';
import type { ClimateDataset, ExoplanetDataset } from '../../types';
import {
  loadClimateDataset,
  loadExoplanetDataset,
  resetDatasetCaches,
} from '../../services/data/repositories';

export type LoadStatus = 'idle' | 'loading' | 'ready' | 'error';

export interface DataState {
  climate: ClimateDataset | null;
  climateStatus: LoadStatus;
  climateError: string | null;
  exoplanets: ExoplanetDataset | null;
  exoplanetStatus: LoadStatus;
  exoplanetError: string | null;
  ensureClimate: () => Promise<void>;
  ensureExoplanets: () => Promise<void>;
  retryClimate: () => Promise<void>;
  retryExoplanets: () => Promise<void>;
}

export const useDataStore = create<DataState>()((set, get) => ({
  climate: null,
  climateStatus: 'idle',
  climateError: null,
  exoplanets: null,
  exoplanetStatus: 'idle',
  exoplanetError: null,

  ensureClimate: async () => {
    const { climateStatus } = get();
    if (climateStatus === 'loading' || climateStatus === 'ready') return;
    set({ climateStatus: 'loading', climateError: null });
    try {
      const climate = await loadClimateDataset();
      set({ climate, climateStatus: 'ready', climateError: null });
    } catch (error) {
      set({
        climateStatus: 'error',
        climateError: error instanceof Error ? error.message : 'The climate dataset could not be loaded.',
      });
    }
  },

  ensureExoplanets: async () => {
    const { exoplanetStatus } = get();
    if (exoplanetStatus === 'loading' || exoplanetStatus === 'ready') return;
    set({ exoplanetStatus: 'loading', exoplanetError: null });
    try {
      const exoplanets = await loadExoplanetDataset();
      set({ exoplanets, exoplanetStatus: 'ready', exoplanetError: null });
    } catch (error) {
      set({
        exoplanetStatus: 'error',
        exoplanetError: error instanceof Error ? error.message : 'The exoplanet dataset could not be loaded.',
      });
    }
  },

  retryClimate: async () => {
    resetDatasetCaches();
    set({ climateStatus: 'idle', climateError: null });
    await get().ensureClimate();
  },

  retryExoplanets: async () => {
    resetDatasetCaches();
    set({ exoplanetStatus: 'idle', exoplanetError: null });
    await get().ensureExoplanets();
  },
}));

/** Test helper: return the data store to its initial idle state. */
export function resetDataStore(): void {
  useDataStore.setState({
    climate: null,
    climateStatus: 'idle',
    climateError: null,
    exoplanets: null,
    exoplanetStatus: 'idle',
    exoplanetError: null,
  });
}
