/**
 * Bundled dataset repositories with validation and in-memory caching.
 * The app ships both scientific snapshots as static JSON, so every core
 * workflow works with no network connection and no live API calls.
 */
import type { ClimateDataset, ExoplanetDataset } from '../../types';
import { dataUrl } from './dataUrls';

async function fetchJson<T>(url: string): Promise<T> {
  let response: Response;
  try {
    response = await fetch(url);
  } catch {
    throw new Error('Could not load the bundled data file. Check your connection and reload.');
  }
  if (!response.ok) {
    throw new Error(`Data request failed (HTTP ${response.status}).`);
  }
  try {
    return (await response.json()) as T;
  } catch {
    throw new Error('The bundled data file could not be parsed as JSON.');
  }
}

export function validateClimateDataset(raw: ClimateDataset): ClimateDataset {
  if (!raw || typeof raw !== 'object') throw new Error('Climate dataset is missing.');
  if (!Array.isArray(raw.dates) || raw.dates.length === 0) throw new Error('Climate dataset has no dates.');
  if (!Array.isArray(raw.cities) || raw.cities.length === 0) throw new Error('Climate dataset has no cities.');
  for (const city of raw.cities) {
    const len = raw.dates.length;
    if (
      !Array.isArray(city.tmean) ||
      !Array.isArray(city.tmax) ||
      !Array.isArray(city.tmin) ||
      !Array.isArray(city.precip) ||
      city.tmean.length !== len ||
      city.tmax.length !== len ||
      city.tmin.length !== len ||
      city.precip.length !== len
    ) {
      throw new Error(`Climate dataset columns for ${city.id ?? 'unknown city'} are misaligned with dates.`);
    }
  }
  return raw;
}

export function validateExoplanetDataset(raw: ExoplanetDataset): ExoplanetDataset {
  if (!raw || typeof raw !== 'object') throw new Error('Exoplanet dataset is missing.');
  if (!Array.isArray(raw.planets) || raw.planets.length === 0) throw new Error('Exoplanet dataset has no planets.');
  for (const planet of raw.planets) {
    if (!planet || typeof planet.name !== 'string') throw new Error('Exoplanet row without a name.');
  }
  return raw;
}

let climatePromise: Promise<ClimateDataset> | null = null;
let exoplanetPromise: Promise<ExoplanetDataset> | null = null;

export function loadClimateDataset(): Promise<ClimateDataset> {
  if (!climatePromise) {
    climatePromise = fetchJson<ClimateDataset>(dataUrl('climate-daily.json'))
      .then(validateClimateDataset)
      .catch((error: unknown) => {
        climatePromise = null;
        throw error;
      });
  }
  return climatePromise;
}

export function loadExoplanetDataset(): Promise<ExoplanetDataset> {
  if (!exoplanetPromise) {
    exoplanetPromise = fetchJson<ExoplanetDataset>(dataUrl('exoplanets.json'))
      .then(validateExoplanetDataset)
      .catch((error: unknown) => {
        exoplanetPromise = null;
        throw error;
      });
  }
  return exoplanetPromise;
}

/** Testing helper: clear the memoised promises between tests. */
export function resetDatasetCaches(): void {
  climatePromise = null;
  exoplanetPromise = null;
}
