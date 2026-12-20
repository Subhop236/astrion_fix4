/** Test-only builders for deterministic synthetic climate and exoplanet data. */
import type { ClimateDataset, CityDaily, Exoplanet, ExoplanetDataset } from '../types';

export interface CityYearSpec {
  year: number;
  /** Constant daily mean temperature for every day of the year (°C). */
  temp: number;
  /** Annual precipitation total (mm), placed on 1 January so yearly sums are exact. */
  annualPrecip: number;
}

export interface CitySpec {
  id: string;
  name: string;
  years: CityYearSpec[];
}

/** Build a complete, gap-free climate dataset from yearly constants. */
export function makeYearlyClimate(cities: CitySpec[]): ClimateDataset {
  const years = [...new Set(cities.flatMap((c) => c.years.map((y) => y.year)))].sort((a, b) => a - b);
  const dates: string[] = [];
  const yearIndex = new Map<number, { start: number; days: number }>();
  for (const year of years) {
    const start = dates.length;
    const leap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
    const days = leap ? 366 : 365;
    for (let d = 0; d < days; d += 1) {
      dates.push(new Date(Date.UTC(year, 0, 1 + d)).toISOString().slice(0, 10));
    }
    yearIndex.set(year, { start, days });
  }

  const built: CityDaily[] = cities.map((city) => {
    const tmean: (number | null)[] = new Array(dates.length).fill(null);
    const tmax: (number | null)[] = new Array(dates.length).fill(null);
    const tmin: (number | null)[] = new Array(dates.length).fill(null);
    const precip: (number | null)[] = new Array(dates.length).fill(null);
    for (const spec of city.years) {
      const range = yearIndex.get(spec.year);
      if (!range) continue;
      for (let d = 0; d < range.days; d += 1) {
        const i = range.start + d;
        tmean[i] = spec.temp;
        tmax[i] = spec.temp + 5;
        tmin[i] = spec.temp - 5;
        precip[i] = d === 0 ? spec.annualPrecip : 0;
      }
    }
    return {
      id: city.id,
      name: city.name,
      state: 'Test',
      latitude: 0,
      longitude: 0,
      gridLatitude: 0,
      gridLongitude: 0,
      elevationM: 0,
      timezone: 'Asia/Kolkata',
      tmean,
      tmax,
      tmin,
      precip,
    };
  });

  const first = dates[0];
  const last = dates[dates.length - 1];
  return {
    schemaVersion: 1,
    id: 'synthetic-yearly',
    title: 'Synthetic yearly climate',
    description: 'Deterministic test fixture',
    source: {
      provider: 'Test fixture',
      underlyingModel: 'none',
      url: 'https://example.invalid',
      endpoint: 'https://example.invalid',
      model: 'test',
      attribution: 'Test fixture',
      licence: 'MIT',
    },
    retrieval: {
      retrievedAt: '2026-01-01T00:00:00.000Z',
      period: { start: first, end: last, completeYears: years.length },
      timezone: 'Asia/Kolkata',
      dailyVariables: [],
      requests: [],
      note: 'Test fixture',
    },
    units: { tmean: '°C', tmax: '°C', tmin: '°C', precip: 'mm/day' },
    dates,
    cities: built,
  };
}

/** Build an exoplanet record with all fields defaulting to null (missing). */
export function makePlanet(name: string, patch: Partial<Exoplanet> = {}): Exoplanet {
  return {
    name,
    host: null,
    year: null,
    method: null,
    radius: null,
    radiusErrPlus: null,
    radiusErrMinus: null,
    mass: null,
    massErrPlus: null,
    massErrMinus: null,
    massProvenance: null,
    period: null,
    periodErrPlus: null,
    periodErrMinus: null,
    distance: null,
    distanceErrPlus: null,
    distanceErrMinus: null,
    insolation: null,
    insolationErrPlus: null,
    insolationErrMinus: null,
    eqTemp: null,
    eqTempErrPlus: null,
    eqTempErrMinus: null,
    stellarTemp: null,
    ...patch,
  };
}

/** Build a minimal but shape-correct exoplanet dataset around the supplied planets. */
export function makeExoplanetDataset(planets: Exoplanet[]): ExoplanetDataset {
  return {
    schemaVersion: 1,
    id: 'synthetic-exoplanets',
    title: 'Synthetic exoplanet catalogue',
    description: 'Deterministic test fixture',
    source: {
      provider: 'Test fixture',
      url: 'https://example.invalid',
      endpoint: 'https://example.invalid',
      table: 'TEST',
      attribution: 'Test fixture',
      licence: 'MIT',
    },
    retrieval: {
      retrievedAt: '2026-01-01T00:00:00.000Z',
      query: 'SELECT * FROM test',
      tapUrl: 'https://example.invalid/tap',
      rowCount: planets.length,
      missingByField: {},
      methods: {},
      note: 'Test fixture',
    },
    fields: {},
    earthReference: {
      name: 'Earth (reference)',
      radius: 1,
      mass: 1,
      period: 365.256,
      insolation: 1,
      eqTemp: 255,
      stellarTemp: 5772,
      note: 'Reference constants for Earth',
    },
    planets,
  };
}
