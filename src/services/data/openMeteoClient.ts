/**
 * Optional live client for the Open-Meteo Historical Weather API (ERA5).
 * The Climate Laboratory works entirely from the bundled snapshot; this client
 * is used only when the user explicitly asks to retrieve live data. Any failure
 * is caught by the caller, which keeps showing the bundled snapshot and says so.
 */
import type { CityDaily, CityRangeData, NullableNumber } from '../../types';

export const OPEN_METEO_ARCHIVE_ENDPOINT = 'https://archive-api.open-meteo.com/v1/archive';
export const OPEN_METEO_MODEL = 'era5';
export const OPEN_METEO_DAILY_VARIABLES = [
  'temperature_2m_mean',
  'temperature_2m_max',
  'temperature_2m_min',
  'precipitation_sum',
] as const;

export interface OpenMeteoCityLocation {
  id: string;
  name: string;
  state: string;
  latitude: number;
  longitude: number;
}

export interface FetchOpenMeteoOptions {
  startDate: string;
  endDate: string;
  timeoutMs?: number;
  retries?: number;
}

export function buildOpenMeteoUrl(city: OpenMeteoCityLocation, startDate: string, endDate: string): string {
  const params = new URLSearchParams({
    latitude: String(city.latitude),
    longitude: String(city.longitude),
    start_date: startDate,
    end_date: endDate,
    daily: OPEN_METEO_DAILY_VARIABLES.join(','),
    timezone: 'Asia/Kolkata',
    models: OPEN_METEO_MODEL,
  });
  return `${OPEN_METEO_ARCHIVE_ENDPOINT}?${params.toString()}`;
}

interface OpenMeteoResponse {
  latitude?: number;
  longitude?: number;
  elevation?: number;
  timezone?: string;
  daily?: {
    time?: string[];
    temperature_2m_mean?: (number | null)[];
    temperature_2m_max?: (number | null)[];
    temperature_2m_min?: (number | null)[];
    precipitation_sum?: (number | null)[];
  };
}

const round1 = (v: number | null | undefined): NullableNumber =>
  typeof v === 'number' && Number.isFinite(v) ? Math.round(v * 10) / 10 : null;

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

async function fetchWithTimeout(url: string, timeoutMs: number): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { signal: controller.signal, headers: { accept: 'application/json' } });
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchOpenMeteoRange(
  city: OpenMeteoCityLocation,
  options: FetchOpenMeteoOptions,
): Promise<CityRangeData> {
  const { startDate, endDate, timeoutMs = 12_000, retries = 1 } = options;
  const url = buildOpenMeteoUrl(city, startDate, endDate);

  let lastError: unknown = null;
  for (let attempt = 0; attempt <= retries; attempt += 1) {
    try {
      const res = await fetchWithTimeout(url, timeoutMs);
      if (!res.ok) {
        const error = new Error(`Open-Meteo returned HTTP ${res.status}`) as Error & { status?: number };
        error.status = res.status;
        throw error;
      }
      const data = (await res.json()) as OpenMeteoResponse;
      const daily = data.daily;
      if (!daily || !Array.isArray(daily.time) || daily.time.length === 0) {
        throw new Error('Open-Meteo response did not contain daily data.');
      }
      const len = daily.time.length;
      const col = (values: (number | null)[] | undefined, label: string): NullableNumber[] => {
        if (!Array.isArray(values) || values.length !== len) {
          throw new Error(`Open-Meteo response column ${label} is missing or misaligned.`);
        }
        return values.map(round1);
      };

      return {
        cityId: city.id,
        name: city.name,
        state: city.state,
        latitude: city.latitude,
        longitude: city.longitude,
        gridLatitude: typeof data.latitude === 'number' ? data.latitude : city.latitude,
        gridLongitude: typeof data.longitude === 'number' ? data.longitude : city.longitude,
        elevationM: typeof data.elevation === 'number' ? data.elevation : 0,
        timezone: data.timezone ?? 'Asia/Kolkata',
        dates: [...daily.time],
        tmean: col(daily.temperature_2m_mean, 'temperature_2m_mean'),
        tmax: col(daily.temperature_2m_max, 'temperature_2m_max'),
        tmin: col(daily.temperature_2m_min, 'temperature_2m_min'),
        precip: col(daily.precipitation_sum, 'precipitation_sum'),
        origin: 'live',
        retrievedAt: new Date().toISOString(),
      };
    } catch (error) {
      lastError = error;
      if (attempt < retries) await sleep(700);
    }
  }

  const message = lastError instanceof Error ? lastError.message : 'Unknown network error';
  throw new Error(`Live retrieval failed: ${message}`);
}

/** Adapt a live range result to the CityDaily shape used by the statistics engine. */
export function rangeDataToCityDaily(range: CityRangeData): CityDaily {
  return {
    id: range.cityId,
    name: range.name,
    state: range.state,
    latitude: range.latitude,
    longitude: range.longitude,
    gridLatitude: range.gridLatitude,
    gridLongitude: range.gridLongitude,
    elevationM: range.elevationM,
    timezone: range.timezone,
    tmean: range.tmean,
    tmax: range.tmax,
    tmin: range.tmin,
    precip: range.precip,
  };
}
