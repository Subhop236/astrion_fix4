/** Loads the real bundled snapshots for tests (read-only, same files the app ships). */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { ClimateDataset, ExoplanetDataset } from '../types';

let climateCache: ClimateDataset | null = null;
let exoplanetCache: ExoplanetDataset | null = null;

export function loadRealClimate(): ClimateDataset {
  if (!climateCache) {
    const raw = readFileSync(resolve(process.cwd(), 'public/data/climate-daily.json'), 'utf8');
    climateCache = JSON.parse(raw) as ClimateDataset;
  }
  return climateCache;
}

export function loadRealExoplanets(): ExoplanetDataset {
  if (!exoplanetCache) {
    const raw = readFileSync(resolve(process.cwd(), 'public/data/exoplanets.json'), 'utf8');
    exoplanetCache = JSON.parse(raw) as ExoplanetDataset;
  }
  return exoplanetCache;
}

/** Small synthetic climate fixture for deterministic unit tests (2 years, 2 cities, controlled values). */
export function makeSyntheticClimate(): ClimateDataset {
  const dates: string[] = [];
  for (const year of [2020, 2021]) {
    const isLeap = year === 2020;
    const days = isLeap ? 366 : 365;
    for (let d = 0; d < days; d += 1) {
      const dt = new Date(Date.UTC(year, 0, 1 + d));
      dates.push(dt.toISOString().slice(0, 10));
    }
  }
  const days2020 = 366;
  const days2021 = 365;
  return {
    schemaVersion: 1,
    id: 'synthetic',
    title: 'Synthetic test climate',
    description: 'Test fixture',
    source: {
      provider: 'Test',
      underlyingModel: 'none',
      url: 'https://example.invalid',
      endpoint: 'https://example.invalid',
      model: 'test',
      attribution: 'Test fixture',
      licence: 'MIT',
    },
    retrieval: {
      retrievedAt: '2026-01-01T00:00:00.000Z',
      period: { start: '2020-01-01', end: '2021-12-31', completeYears: 2 },
      timezone: 'Asia/Kolkata',
      dailyVariables: [],
      requests: [],
      note: 'Test fixture',
    },
    units: { tmean: '°C', tmax: '°C', tmin: '°C', precip: 'mm/day' },
    dates,
    cities: [
      {
        id: 'city-a',
        name: 'City A',
        state: 'Test',
        latitude: 0,
        longitude: 0,
        gridLatitude: 0,
        gridLongitude: 0,
        elevationM: 0,
        timezone: 'Asia/Kolkata',
        // 2020 every day 20 °C and 10 mm; 2021 every day 21 °C and 20 mm (leap-aware lengths)
        tmean: [...new Array(days2020).fill(20), ...new Array(days2021).fill(21)],
        tmax: [...new Array(days2020).fill(25), ...new Array(days2021).fill(26)],
        tmin: [...new Array(days2020).fill(15), ...new Array(days2021).fill(16)],
        precip: [...new Array(days2020).fill(10), ...new Array(days2021).fill(20)],
      },
      {
        id: 'city-b',
        name: 'City B',
        state: 'Test',
        latitude: 0,
        longitude: 0,
        gridLatitude: 0,
        gridLongitude: 0,
        elevationM: 0,
        timezone: 'Asia/Kolkata',
        // 2020 every day 30 °C and 1 mm; one missing mean-temperature day is set to null below
        tmean: [...new Array(days2020).fill(30), ...new Array(days2021).fill(31)],
        tmax: [...new Array(days2020).fill(35), ...new Array(days2021).fill(36)],
        tmin: [...new Array(days2020).fill(25), ...new Array(days2021).fill(26)],
        precip: [...new Array(days2020).fill(1), ...new Array(days2021).fill(1)],
      },
    ].map((city, index) => {
      if (index === 1) city.tmean[days2020 + 10] = null;
      return city;
    }) as ClimateDataset['cities'],
  };
}
