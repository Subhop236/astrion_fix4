#!/usr/bin/env node
/**
 * ASTRION — reproducible climate data download.
 *
 * Source: Open-Meteo Historical Weather API (ERA5 reanalysis)
 *   https://open-meteo.com/en/docs/historical-weather-api
 *   https://archive-api.open-meteo.com/v1/archive
 *
 * Retrieves complete calendar years 1991–2025 for eight Indian cities and writes a
 * compact, validated snapshot to public/data/climate-daily.json that the app bundles.
 *
 * Usage: node scripts/download-climate.mjs
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const OUT_FILE = resolve(ROOT, 'public/data/climate-daily.json');
const CACHE_DIR = resolve(ROOT, '.cache/climate');

const API_URL = 'https://archive-api.open-meteo.com/v1/archive';
const MODEL = 'era5';
const START_YEAR = 1991;
const END_YEAR = 2025;
const START_DATE = `${START_YEAR}-01-01`;
const END_DATE = `${END_YEAR}-12-31`;
const DAILY_VARIABLES = [
  'temperature_2m_mean',
  'temperature_2m_max',
  'temperature_2m_min',
  'precipitation_sum',
];

/** Verified city-centre coordinates (decimal degrees, WGS 84). */
export const CITIES = [
  { id: 'jamshedpur', name: 'Jamshedpur', state: 'Jharkhand', latitude: 22.8046, longitude: 86.2029 },
  { id: 'ranchi', name: 'Ranchi', state: 'Jharkhand', latitude: 23.3441, longitude: 85.3096 },
  { id: 'mumbai', name: 'Mumbai', state: 'Maharashtra', latitude: 19.076, longitude: 72.8777 },
  { id: 'delhi', name: 'Delhi', state: 'National Capital Territory of Delhi', latitude: 28.6139, longitude: 77.209 },
  { id: 'chennai', name: 'Chennai', state: 'Tamil Nadu', latitude: 13.0827, longitude: 80.2707 },
  { id: 'kolkata', name: 'Kolkata', state: 'West Bengal', latitude: 22.5726, longitude: 88.3639 },
  { id: 'bengaluru', name: 'Bengaluru', state: 'Karnataka', latitude: 12.9716, longitude: 77.5946 },
  { id: 'nagpur', name: 'Nagpur', state: 'Maharashtra', latitude: 21.1458, longitude: 79.0882 },
];

function buildExpectedDates() {
  const dates = [];
  const cursor = new Date(Date.UTC(START_YEAR, 0, 1));
  const end = new Date(Date.UTC(END_YEAR, 11, 31));
  while (cursor <= end) {
    dates.push(cursor.toISOString().slice(0, 10));
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return dates;
}

function buildUrl(city) {
  const params = new URLSearchParams({
    latitude: String(city.latitude),
    longitude: String(city.longitude),
    start_date: START_DATE,
    end_date: END_DATE,
    daily: DAILY_VARIABLES.join(','),
    timezone: 'Asia/Kolkata',
    models: MODEL,
  });
  return `${API_URL}?${params.toString()}`;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

class RateLimitError extends Error {}

async function fetchJson(url, attempt = 1) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 90_000);
  try {
    const res = await fetch(url, { signal: controller.signal, headers: { accept: 'application/json' } });
    if (res.status === 429) {
      const body = await res.text().catch(() => '');
      throw new RateLimitError(`HTTP 429 ${body.slice(0, 160)}`);
    }
    if (!res.ok) {
      const body = await res.text().catch(() => '');
      const error = new Error(`HTTP ${res.status} ${res.statusText} ${body.slice(0, 200)}`);
      error.retryable = res.status >= 500;
      throw error;
    }
    return await res.json();
  } catch (err) {
    const maxAttempts = err instanceof RateLimitError ? 8 : 4;
    if (attempt < maxAttempts) {
      // Open-Meteo's free tier enforces a per-minute weighted request limit. Wait out the window.
      const wait = err instanceof RateLimitError ? 65_000 : 2500 * attempt;
      console.warn(`  retry ${attempt}/${maxAttempts - 1} — ${err.message.slice(0, 90)} (waiting ${Math.round(wait / 1000)} s)`);
      await sleep(wait);
      return fetchJson(url, attempt + 1);
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

/** Raw responses are cached on disk so a rate-limited rerun resumes instead of refetching. */
async function fetchCityJson(city, url) {
  await mkdir(CACHE_DIR, { recursive: true });
  const cacheFile = resolve(CACHE_DIR, `${city.id}.json`);
  try {
    const cached = JSON.parse(await readFile(cacheFile, 'utf8'));
    if (cached?.daily?.time?.length > 0) {
      console.log('  using cached response');
      return cached;
    }
  } catch {
    // no usable cache entry — fetch below
  }
  const data = await fetchJson(url);
  await writeFile(cacheFile, JSON.stringify(data));
  return data;
}

const round1 = (v) => (v === null || v === undefined || Number.isNaN(v) ? null : Math.round(v * 10) / 10);

function validateSeries(label, values, expectedLength, min, max) {
  if (!Array.isArray(values) || values.length !== expectedLength) {
    throw new Error(`${label}: expected ${expectedLength} values, got ${values?.length}`);
  }
  let missing = 0;
  const clean = values.map((raw, i) => {
    if (raw === null || raw === undefined) {
      missing += 1;
      return null;
    }
    if (typeof raw !== 'number' || !Number.isFinite(raw)) {
      throw new Error(`${label}[${i}]: non-finite value ${raw}`);
    }
    if (raw < min || raw > max) {
      throw new Error(`${label}[${i}]: value ${raw} outside plausible range [${min}, ${max}]`);
    }
    return round1(raw);
  });
  return { clean, missing };
}

async function main() {
  const expectedDates = buildExpectedDates();
  console.log(`Fetching ERA5 daily data for ${CITIES.length} cities, ${START_DATE} → ${END_DATE} (${expectedDates.length} days)`);

  const cities = [];
  const requests = [];

  for (const city of CITIES) {
    const url = buildUrl(city);
    requests.push({ cityId: city.id, url });
    console.log(`• ${city.name} (${city.latitude}, ${city.longitude})`);
    const data = await fetchCityJson(city, url);

    if (!data.daily || !Array.isArray(data.daily.time)) {
      throw new Error(`${city.name}: response missing daily data — ${JSON.stringify(data).slice(0, 200)}`);
    }
    if (data.daily.time.length !== expectedDates.length) {
      throw new Error(`${city.name}: expected ${expectedDates.length} days, got ${data.daily.time.length}`);
    }
    for (let i = 0; i < expectedDates.length; i += 1) {
      if (data.daily.time[i] !== expectedDates[i]) {
        throw new Error(`${city.name}: date mismatch at index ${i}: ${data.daily.time[i]} vs ${expectedDates[i]}`);
      }
    }

    const tmean = validateSeries(`${city.id}.tmean`, data.daily.temperature_2m_mean, expectedDates.length, -60, 60);
    const tmax = validateSeries(`${city.id}.tmax`, data.daily.temperature_2m_max, expectedDates.length, -60, 60);
    const tmin = validateSeries(`${city.id}.tmin`, data.daily.temperature_2m_min, expectedDates.length, -60, 60);
    const precip = validateSeries(`${city.id}.precip`, data.daily.precipitation_sum, expectedDates.length, 0, 2000);

    cities.push({
      id: city.id,
      name: city.name,
      state: city.state,
      latitude: city.latitude,
      longitude: city.longitude,
      gridLatitude: data.latitude,
      gridLongitude: data.longitude,
      elevationM: data.elevation,
      timezone: data.timezone,
      tmean: tmean.clean,
      tmax: tmax.clean,
      tmin: tmin.clean,
      precip: precip.clean,
    });

    console.log(
      `  grid ${data.latitude}, ${data.longitude} · elevation ${data.elevation} m · missing: tmean ${tmean.missing}, tmax ${tmax.missing}, tmin ${tmin.missing}, precip ${precip.missing}`,
    );

    await sleep(1200); // stay well inside Open-Meteo's free request limits
  }

  const payload = {
    schemaVersion: 1,
    id: 'climate-daily',
    title: 'Indian City Climate — ERA5 daily reanalysis',
    description:
      'Daily mean, maximum and minimum 2 m air temperature and precipitation total for eight Indian cities, 1991–2025, from the Open-Meteo Historical Weather API using the ERA5 reanalysis model.',
    source: {
      provider: 'Open-Meteo (Historical Weather API)',
      underlyingModel: 'ERA5 reanalysis (Copernicus Climate Change Service / ECMWF)',
      url: 'https://open-meteo.com/en/docs/historical-weather-api',
      endpoint: API_URL,
      model: MODEL,
      attribution:
        'Weather data by Open-Meteo.com (CC BY 4.0). ERA5: Contains modified Copernicus Climate Change Service information. Neither Open-Meteo nor ECMWF endorses ASTRION.',
      licence: 'CC BY 4.0 (Open-Meteo); ERA5 data subject to the Copernicus licence',
    },
    retrieval: {
      retrievedAt: new Date().toISOString(),
      period: { start: START_DATE, end: END_DATE, completeYears: END_YEAR - START_YEAR + 1 },
      timezone: 'Asia/Kolkata',
      dailyVariables: DAILY_VARIABLES,
      requests,
      note: 'ERA5 is a gridded reanalysis (model-based estimate at a ~0.25° grid), not a direct measurement at a weather station.',
    },
    units: {
      tmean: '°C',
      tmax: '°C',
      tmin: '°C',
      precip: 'mm/day (daily precipitation total)',
    },
    dates: expectedDates,
    cities,
  };

  await mkdir(dirname(OUT_FILE), { recursive: true });
  await writeFile(OUT_FILE, JSON.stringify(payload));
  const { size } = await import('node:fs').then((fs) => fs.promises.stat(OUT_FILE));
  console.log(`Wrote ${OUT_FILE} (${(size / 1024 / 1024).toFixed(2)} MB, ${expectedDates.length} days × ${cities.length} cities)`);
}

main().catch((err) => {
  console.error('Climate download failed:', err.message);
  process.exitCode = 1;
});
