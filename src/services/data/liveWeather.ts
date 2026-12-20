/**
 * Optional keyless live current-weather client (Open-Meteo forecast API).
 *
 * This is intentionally separate from the bundled ERA5 historical snapshot and
 * from the reasoning engine. Current weather is model-derived, describes "now",
 * and is never used as evidence about long-term climate change.
 */
import type { CurrentWeather, HourlyForecastPoint, WeatherConditionKey } from '../../types';

export const OPEN_METEO_FORECAST_ENDPOINT = 'https://api.open-meteo.com/v1/forecast';
export const CURRENT_WEATHER_TTL_MS = 10 * 60 * 1000;
export const CURRENT_WEATHER_VARIABLES = [
  'temperature_2m',
  'relative_humidity_2m',
  'apparent_temperature',
  'precipitation',
  'weather_code',
  'wind_speed_10m',
  'wind_direction_10m',
  'is_day',
] as const;

export const HOURLY_FORECAST_VARIABLES = ['temperature_2m', 'precipitation_probability', 'weather_code'] as const;

export interface WeatherCity {
  id: string;
  name: string;
  state?: string;
  latitude: number;
  longitude: number;
}

export interface FetchCurrentWeatherOptions {
  signal?: AbortSignal;
  timeoutMs?: number;
  force?: boolean;
}

export type LiveWeatherErrorCode = 'offline' | 'timeout' | 'http' | 'network' | 'parse' | 'aborted';

export class LiveWeatherError extends Error {
  code: LiveWeatherErrorCode;
  status?: number;
  constructor(code: LiveWeatherErrorCode, message: string, status?: number) {
    super(message);
    this.name = 'LiveWeatherError';
    this.code = code;
    this.status = status;
  }
}

export function buildForecastUrl(city: Pick<WeatherCity, 'latitude' | 'longitude'>): string {
  const params = new URLSearchParams({
    latitude: String(city.latitude),
    longitude: String(city.longitude),
    current: CURRENT_WEATHER_VARIABLES.join(','),
    hourly: HOURLY_FORECAST_VARIABLES.join(','),
    daily: 'sunrise,sunset',
    timezone: 'auto',
    forecast_days: '1',
    wind_speed_unit: 'kmh',
    temperature_unit: 'celsius',
  });
  return `${OPEN_METEO_FORECAST_ENDPOINT}?${params.toString()}`;
}

const numOrNull = (value: unknown): number | null => (typeof value === 'number' && Number.isFinite(value) ? value : null);
const roundOrNull = (value: number | null, digits = 1): number | null =>
  value === null ? null : Math.round(value * 10 ** digits) / 10 ** digits;
const strOrNull = (value: unknown): string | null => (typeof value === 'string' && value.length > 0 ? value : null);

export interface ForecastPayload {
  latitude?: unknown;
  longitude?: unknown;
  elevation?: unknown;
  timezone?: unknown;
  current?: Record<string, unknown>;
  daily?: Record<string, unknown>;
  hourly?: Record<string, unknown>;
}

/** Parse the optional hourly block into up to 24 labelled points. Missing values stay null. */
function parseHourlyForecast(payload: ForecastPayload): HourlyForecastPoint[] | undefined {
  const hourly = payload.hourly;
  if (!hourly || typeof hourly !== 'object' || !Array.isArray(hourly.time)) return undefined;
  const times = hourly.time as unknown[];
  const temps = Array.isArray(hourly.temperature_2m) ? (hourly.temperature_2m as unknown[]) : [];
  const probs = Array.isArray(hourly.precipitation_probability) ? (hourly.precipitation_probability as unknown[]) : [];
  const codes = Array.isArray(hourly.weather_code) ? (hourly.weather_code as unknown[]) : [];
  const points: HourlyForecastPoint[] = [];
  for (let i = 0; i < times.length && points.length < 48; i += 1) {
    const time = strOrNull(times[i]);
    if (!time) continue;
    const code = numOrNull(codes[i]);
    points.push({
      time,
      temperatureC: roundOrNull(numOrNull(temps[i]), 1),
      precipitationProbabilityPct: roundOrNull(numOrNull(probs[i]), 0),
      weatherCode: code === null ? null : Math.round(code),
    });
  }
  return points.length > 0 ? points : undefined;
}

/** Parse an Open-Meteo response into the app's CurrentWeather shape. Missing fields stay null. */
export function parseCurrentWeather(payload: ForecastPayload, cityId: string, fetchedAt = new Date().toISOString()): CurrentWeather {
  const current = payload.current;
  if (!current || typeof current !== 'object') {
    throw new LiveWeatherError('parse', 'The weather response did not include current conditions.');
  }
  const temp = numOrNull(current.temperature_2m);
  const code = numOrNull(current.weather_code);
  const isDayRaw = numOrNull(current.is_day);
  if (temp === null && code === null) {
    throw new LiveWeatherError('parse', 'The weather response did not include a temperature or weather code.');
  }
  const sunriseArr = Array.isArray(payload.daily?.sunrise) ? (payload.daily?.sunrise as unknown[]) : [];
  const sunsetArr = Array.isArray(payload.daily?.sunset) ? (payload.daily?.sunset as unknown[]) : [];
  const hourly = parseHourlyForecast(payload);

  const base: CurrentWeather = {
    cityId,
    observedAt: strOrNull(current.time),
    temperatureC: roundOrNull(temp, 1),
    apparentC: roundOrNull(numOrNull(current.apparent_temperature), 1),
    humidityPct: roundOrNull(numOrNull(current.relative_humidity_2m), 0),
    precipitationMm: roundOrNull(numOrNull(current.precipitation), 1),
    weatherCode: code === null ? null : Math.round(code),
    windSpeedKmh: roundOrNull(numOrNull(current.wind_speed_10m), 1),
    windDirectionDeg: roundOrNull(numOrNull(current.wind_direction_10m), 0),
    isDay: isDayRaw === null ? null : isDayRaw === 1,
    sunrise: strOrNull(sunriseArr[0]),
    sunset: strOrNull(sunsetArr[0]),
    timezone: strOrNull(payload.timezone),
    fetchedAt,
    modelLatitude: numOrNull(payload.latitude),
    modelLongitude: numOrNull(payload.longitude),
    elevationM: numOrNull(payload.elevation),
  };
  if (hourly) base.hourly = hourly;
  return base;
}

interface CacheEntry {
  data: CurrentWeather;
  expiresAt: number;
}

const weatherCache = new Map<string, CacheEntry>();

function cacheKey(city: WeatherCity): string {
  return `${city.id}:${city.latitude.toFixed(3)}:${city.longitude.toFixed(3)}`;
}

export function clearWeatherCache(): void {
  weatherCache.clear();
}

/** Return a cached snapshot if it is still fresh, without starting a network request. */
export function peekCachedWeather(city: WeatherCity): CurrentWeather | null {
  const entry = weatherCache.get(cacheKey(city));
  if (!entry || entry.expiresAt <= Date.now()) return null;
  return entry.data;
}

export async function fetchCurrentWeather(city: WeatherCity, options: FetchCurrentWeatherOptions = {}): Promise<CurrentWeather> {
  const { signal, timeoutMs = 10_000, force = false } = options;
  const cached = weatherCache.get(cacheKey(city));
  if (!force && cached && cached.expiresAt > Date.now()) return cached.data;

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    throw new LiveWeatherError('offline', 'This device is offline.');
  }
  if (signal?.aborted) throw new LiveWeatherError('aborted', 'The weather request was cancelled.');

  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);
  const onAbort = () => controller.abort();
  signal?.addEventListener('abort', onAbort, { once: true });

  try {
    const response = await fetch(buildForecastUrl(city), {
      signal: controller.signal,
      headers: { accept: 'application/json' },
    });
    if (!response.ok) {
      throw new LiveWeatherError('http', `Open-Meteo forecast returned HTTP ${response.status}.`, response.status);
    }
    const payload = (await response.json()) as ForecastPayload;
    const data = parseCurrentWeather(payload, city.id);
    weatherCache.set(cacheKey(city), { data, expiresAt: Date.now() + CURRENT_WEATHER_TTL_MS });
    return data;
  } catch (error) {
    if (error instanceof LiveWeatherError) throw error;
    if (signal?.aborted) throw new LiveWeatherError('aborted', 'The weather request was cancelled.');
    if (timedOut) throw new LiveWeatherError('timeout', 'The weather request timed out.');
    throw new LiveWeatherError('network', error instanceof Error ? error.message : 'The weather request failed.');
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', onAbort);
  }
}

/* ------------------------- WMO weather code table ------------------------ */

export interface WeatherCondition {
  key: WeatherConditionKey;
  en: string;
  hi: string;
}

const WMO_CONDITIONS: Record<WeatherConditionKey, WeatherCondition> = {
  clear: { key: 'clear', en: 'Clear sky', hi: 'साफ़ आसमान' },
  'mainly-clear': { key: 'mainly-clear', en: 'Mainly clear', hi: 'मुख्यतः साफ़' },
  'partly-cloudy': { key: 'partly-cloudy', en: 'Partly cloudy', hi: 'कुछ बादल' },
  overcast: { key: 'overcast', en: 'Overcast', hi: 'घने बादल' },
  fog: { key: 'fog', en: 'Fog', hi: 'कोहरा' },
  drizzle: { key: 'drizzle', en: 'Drizzle', hi: 'फुहार' },
  rain: { key: 'rain', en: 'Rain', hi: 'वर्षा' },
  'freezing-rain': { key: 'freezing-rain', en: 'Freezing rain', hi: 'जमी हुई वर्षा' },
  snow: { key: 'snow', en: 'Snow', hi: 'हिमपात' },
  showers: { key: 'showers', en: 'Rain showers', hi: 'वर्षा की बौछारें' },
  'snow-showers': { key: 'snow-showers', en: 'Snow showers', hi: 'हिमपात की बौछारें' },
  thunderstorm: { key: 'thunderstorm', en: 'Thunderstorm', hi: 'गरज के साथ तूफ़ान' },
};

/** WMO weather interpretation codes used by Open-Meteo. Unknown codes are reported as unknown. */
export function describeWeatherCode(code: number | null | undefined): WeatherCondition | null {
  if (code === null || code === undefined || !Number.isFinite(code)) return null;
  if (code === 0) return WMO_CONDITIONS.clear;
  if (code === 1) return WMO_CONDITIONS['mainly-clear'];
  if (code === 2) return WMO_CONDITIONS['partly-cloudy'];
  if (code === 3) return WMO_CONDITIONS.overcast;
  if (code === 45 || code === 48) return WMO_CONDITIONS.fog;
  if (code === 51 || code === 53 || code === 55) return WMO_CONDITIONS.drizzle;
  if (code === 56 || code === 57) return WMO_CONDITIONS['freezing-rain'];
  if (code === 61 || code === 63 || code === 65) return WMO_CONDITIONS.rain;
  if (code === 66 || code === 67) return WMO_CONDITIONS['freezing-rain'];
  if (code === 71 || code === 73 || code === 75 || code === 77) return WMO_CONDITIONS.snow;
  if (code === 80 || code === 81 || code === 82) return WMO_CONDITIONS.showers;
  if (code === 85 || code === 86) return WMO_CONDITIONS['snow-showers'];
  if (code === 95 || code === 96 || code === 99) return WMO_CONDITIONS.thunderstorm;
  return null;
}

const COMPASS_POINTS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'] as const;

/** Convert a meteorological wind direction (degrees, 0 = from the north) to an 8-point compass label. */
export function compassDirection(degrees: number | null | undefined): string | null {
  if (degrees === null || degrees === undefined || !Number.isFinite(degrees)) return null;
  const normalized = ((degrees % 360) + 360) % 360;
  return COMPASS_POINTS[Math.round(normalized / 45) % 8];
}

export function compassDirectionHi(point: string | null): string | null {
  if (!point) return null;
  const map: Record<string, string> = {
    N: 'उत्तर',
    NE: 'उत्तर-पूर्व',
    E: 'पूर्व',
    SE: 'दक्षिण-पूर्व',
    S: 'दक्षिण',
    SW: 'दक्षिण-पश्चिम',
    W: 'पश्चिम',
    NW: 'उत्तर-पश्चिम',
  };
  return map[point] ?? point;
}
