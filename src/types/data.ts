/** Shared data contracts for the bundled and live scientific datasets. */

export type NullableNumber = number | null;

/* ------------------------------- Climate -------------------------------- */

export interface ClimateSourceInfo {
  provider: string;
  underlyingModel: string;
  url: string;
  endpoint: string;
  model: string;
  attribution: string;
  licence: string;
}

export interface ClimateRetrieval {
  retrievedAt: string;
  period: { start: string; end: string; completeYears: number };
  timezone: string;
  dailyVariables: string[];
  requests: { cityId: string; url: string }[];
  note: string;
}

export interface CityDaily {
  id: string;
  name: string;
  state: string;
  latitude: number;
  longitude: number;
  /** Grid-cell centre returned by Open-Meteo for the requested coordinate. */
  gridLatitude: number;
  gridLongitude: number;
  elevationM: number;
  timezone: string;
  tmean: NullableNumber[];
  tmax: NullableNumber[];
  tmin: NullableNumber[];
  precip: NullableNumber[];
}

export interface ClimateDataset {
  schemaVersion: number;
  id: string;
  title: string;
  description: string;
  source: ClimateSourceInfo;
  retrieval: ClimateRetrieval;
  units: { tmean: string; tmax: string; tmin: string; precip: string };
  dates: string[];
  cities: CityDaily[];
}

export type ClimateVariable = 'tmean' | 'tmax' | 'tmin' | 'precip';

/** A single live-fetch result (or fallback bundle) for one city and period. */
export interface CityRangeData {
  cityId: string;
  name: string;
  state: string;
  latitude: number;
  longitude: number;
  gridLatitude: number;
  gridLongitude: number;
  elevationM: number;
  timezone: string;
  dates: string[];
  tmean: NullableNumber[];
  tmax: NullableNumber[];
  tmin: NullableNumber[];
  precip: NullableNumber[];
  origin: DataOrigin;
  retrievedAt: string;
}

export type DataOrigin = 'bundled' | 'live' | 'live-fallback';

/* ------------------------------ Exoplanets ------------------------------- */

export interface ExoplanetFieldMeta {
  source: string;
  label: string;
  unit: string;
}

export interface Exoplanet {
  name: string;
  host: string | null;
  year: number | null;
  method: string | null;
  radius: number | null;
  radiusErrPlus: number | null;
  radiusErrMinus: number | null;
  mass: number | null;
  massErrPlus: number | null;
  massErrMinus: number | null;
  massProvenance: string | null;
  period: number | null;
  periodErrPlus: number | null;
  periodErrMinus: number | null;
  distance: number | null;
  distanceErrPlus: number | null;
  distanceErrMinus: number | null;
  insolation: number | null;
  insolationErrPlus: number | null;
  insolationErrMinus: number | null;
  eqTemp: number | null;
  eqTempErrPlus: number | null;
  eqTempErrMinus: number | null;
  stellarTemp: number | null;
}

export interface EarthReference {
  name: string;
  radius: number;
  mass: number;
  period: number;
  insolation: number;
  eqTemp: number;
  stellarTemp: number;
  note: string;
}

export interface ExoplanetDataset {
  schemaVersion: number;
  id: string;
  title: string;
  description: string;
  source: {
    provider: string;
    url: string;
    endpoint: string;
    table: string;
    attribution: string;
    licence: string;
  };
  retrieval: {
    retrievedAt: string;
    query: string;
    tapUrl: string;
    rowCount: number;
    missingByField: Record<string, number>;
    methods: Record<string, number>;
    note: string;
  };
  fields: Record<string, ExoplanetFieldMeta>;
  earthReference: EarthReference;
  planets: Exoplanet[];
}
