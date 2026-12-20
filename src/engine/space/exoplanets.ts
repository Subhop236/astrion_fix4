/**
 * Exoplanet catalogue helpers — filtering, distributions, Earth comparison.
 * All values are raw archive values; null means "not reported" and is never
 * converted to zero.
 */
import type { EarthReference, Exoplanet } from '../../types/data';

/** ASTRION working definition of "Earth-sized": radius 0.8–1.4 R⊕ (documented, not an official category). */
export const EARTH_SIZED_RANGE = { min: 0.8, max: 1.4 } as const;
export const TRAPPIST_HOST = 'TRAPPIST-1';
/** Sidereal orbital period of Earth in days (reference constant). */
export const EARTH_PERIOD_DAYS = 365.256;

export interface PlanetFilter {
  search: string;
  method: string;
  radiusMin: number | null;
  radiusMax: number | null;
  massMin: number | null;
  massMax: number | null;
  periodMin: number | null;
  periodMax: number | null;
}

export function emptyPlanetFilter(): PlanetFilter {
  return {
    search: '',
    method: 'all',
    radiusMin: null,
    radiusMax: null,
    massMin: null,
    massMax: null,
    periodMin: null,
    periodMax: null,
  };
}

export function hasActiveRangeFilter(filter: PlanetFilter): boolean {
  return (
    filter.radiusMin !== null ||
    filter.radiusMax !== null ||
    filter.massMin !== null ||
    filter.massMax !== null ||
    filter.periodMin !== null ||
    filter.periodMax !== null
  );
}

/** Apply search, discovery-method and numeric range filters. Null values fail an active range filter. */
export function filterPlanets(planets: readonly Exoplanet[], filter: PlanetFilter): Exoplanet[] {
  const query = filter.search.trim().toLowerCase();
  const method = filter.method === 'all' ? '' : filter.method;

  return planets.filter((p) => {
    if (query) {
      const name = p.name.toLowerCase();
      const host = (p.host ?? '').toLowerCase();
      if (!name.includes(query) && !host.includes(query)) return false;
    }
    if (method && p.method !== method) return false;

    if (filter.radiusMin !== null || filter.radiusMax !== null) {
      if (p.radius === null) return false;
      if (filter.radiusMin !== null && p.radius < filter.radiusMin) return false;
      if (filter.radiusMax !== null && p.radius > filter.radiusMax) return false;
    }
    if (filter.massMin !== null || filter.massMax !== null) {
      if (p.mass === null) return false;
      if (filter.massMin !== null && p.mass < filter.massMin) return false;
      if (filter.massMax !== null && p.mass > filter.massMax) return false;
    }
    if (filter.periodMin !== null || filter.periodMax !== null) {
      if (p.period === null) return false;
      if (filter.periodMin !== null && p.period < filter.periodMin) return false;
      if (filter.periodMax !== null && p.period > filter.periodMax) return false;
    }
    return true;
  });
}

export function getPlanet(planets: readonly Exoplanet[], name: string): Exoplanet | undefined {
  return planets.find((p) => p.name === name);
}

export function getTrappistPlanets(planets: readonly Exoplanet[]): Exoplanet[] {
  return planets
    .filter((p) => p.host === TRAPPIST_HOST)
    .sort((a, b) => (a.period ?? Number.POSITIVE_INFINITY) - (b.period ?? Number.POSITIVE_INFINITY));
}

export function isEarthSized(planet: Exoplanet): boolean {
  return (
    planet.radius !== null && planet.radius >= EARTH_SIZED_RANGE.min && planet.radius <= EARTH_SIZED_RANGE.max
  );
}

export function earthSizedPlanets(planets: readonly Exoplanet[]): Exoplanet[] {
  return planets.filter(isEarthSized);
}

/** Counts per discovery method, descending by count. */
export function methodCounts(planets: readonly Exoplanet[]): { method: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const p of planets) {
    const key = p.method ?? 'Not reported';
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return [...counts.entries()].map(([method, count]) => ({ method, count })).sort((a, b) => b.count - a.count || a.method.localeCompare(b.method));
}

export interface YearCount {
  year: number;
  count: number;
}

/** Planets per discovery year across the full range present in the supplied list. */
export function yearCounts(planets: readonly Exoplanet[]): YearCount[] {
  let min = Infinity;
  let max = -Infinity;
  for (const p of planets) {
    if (p.year === null) continue;
    if (p.year < min) min = p.year;
    if (p.year > max) max = p.year;
  }
  if (min === Infinity || max === -Infinity) return [];
  const counts = new Map<number, number>();
  for (const p of planets) {
    if (p.year === null) continue;
    counts.set(p.year, (counts.get(p.year) ?? 0) + 1);
  }
  const out: YearCount[] = [];
  for (let year = min; year <= max; year += 1) out.push({ year, count: counts.get(year) ?? 0 });
  return out;
}

export interface CatalogueSummary {
  total: number;
  withRadius: number;
  withMass: number;
  withPeriod: number;
  withInsolation: number;
  withEqTemp: number;
  withDistance: number;
  missingRadius: number;
  missingMass: number;
  missingPeriod: number;
  missingEqTemp: number;
  earliestYear: number | null;
  latestYear: number | null;
  topMethod: { method: string; count: number } | null;
}

export function summarizeCatalogue(planets: readonly Exoplanet[]): CatalogueSummary {
  let withRadius = 0;
  let withMass = 0;
  let withPeriod = 0;
  let withInsolation = 0;
  let withEqTemp = 0;
  let withDistance = 0;
  let earliestYear: number | null = null;
  let latestYear: number | null = null;
  for (const p of planets) {
    if (p.radius !== null) withRadius += 1;
    if (p.mass !== null) withMass += 1;
    if (p.period !== null) withPeriod += 1;
    if (p.insolation !== null) withInsolation += 1;
    if (p.eqTemp !== null) withEqTemp += 1;
    if (p.distance !== null) withDistance += 1;
    if (p.year !== null) {
      if (earliestYear === null || p.year < earliestYear) earliestYear = p.year;
      if (latestYear === null || p.year > latestYear) latestYear = p.year;
    }
  }
  const total = planets.length;
  return {
    total,
    withRadius,
    withMass,
    withPeriod,
    withInsolation,
    withEqTemp,
    withDistance,
    missingRadius: total - withRadius,
    missingMass: total - withMass,
    missingPeriod: total - withPeriod,
    missingEqTemp: total - withEqTemp,
    earliestYear,
    latestYear,
    topMethod: methodCounts(planets)[0] ?? null,
  };
}

export type MassProvenanceKind = 'measured' | 'minimum' | 'estimated' | 'unknown';

/** Interpret the archive's pl_bmassprov flag without overstating certainty. */
export function classifyMassProvenance(provenance: string | null): { kind: MassProvenanceKind; label: string } {
  if (!provenance) return { kind: 'unknown', label: 'Not reported' };
  if (provenance === 'M-R relationship') return { kind: 'estimated', label: 'Estimated from a mass–radius relationship' };
  if (provenance === 'Mass') return { kind: 'measured', label: 'Reported mass (measured/derived from observations)' };
  if (provenance === 'Msini') return { kind: 'minimum', label: 'Minimum mass (M sin i)' };
  if (provenance === 'Msin(i)/sin(i)') return { kind: 'measured', label: 'Reported mass (corrected for inclination)' };
  return { kind: 'unknown', label: provenance };
}

/** Histogram bins for equilibrium temperature (K) of Earth-sized planets. */
export const EQ_TEMP_BINS: { from: number; to: number; label: string }[] = [
  { from: 0, to: 150, label: '< 150' },
  { from: 150, to: 200, label: '150–200' },
  { from: 200, to: 250, label: '200–250' },
  { from: 250, to: 300, label: '250–300' },
  { from: 300, to: 400, label: '300–400' },
  { from: 400, to: 600, label: '400–600' },
  { from: 600, to: 1000, label: '600–1000' },
  { from: 1000, to: 2000, label: '1000–2000' },
  { from: 2000, to: 5000, label: '2000–5000' },
  { from: 5000, to: Number.POSITIVE_INFINITY, label: '≥ 5000' },
];

export function eqTempHistogram(planets: readonly Exoplanet[]): { label: string; from: number; to: number; count: number }[] {
  const bins = EQ_TEMP_BINS.map((b) => ({ ...b, count: 0 }));
  for (const p of planets) {
    if (p.eqTemp === null) continue;
    const bin = bins.find((b) => p.eqTemp! >= b.from && p.eqTemp! < b.to);
    if (bin) bin.count += 1;
  }
  return bins;
}

/** Linear interpolation of sorted percentile (0–1); null for empty input. */
export function percentile(values: readonly number[], q: number): number | null {
  const sorted = [...values].sort((a, b) => a - b);
  if (sorted.length === 0) return null;
  const pos = (sorted.length - 1) * Math.min(1, Math.max(0, q));
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  if (lo === hi) return sorted[lo];
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo);
}

export function countShorterThanEarth(planets: readonly Exoplanet[], earthPeriod = EARTH_PERIOD_DAYS): number {
  return planets.filter((p) => p.period !== null && p.period < earthPeriod).length;
}

export interface PlanetComparisonRow {
  label: string;
  unit: string;
  planetValue: string;
  planetNumeric: number | null;
  earthValue: string;
  earthNumeric: number | null;
  note?: string;
}

/** Reference Earth values are constants, not archive rows. */
export function earthReferenceAsPlanet(earth: EarthReference): Exoplanet {
  return {
    name: earth.name,
    host: 'Sun',
    year: null,
    method: 'Reference',
    radius: earth.radius,
    radiusErrPlus: null,
    radiusErrMinus: null,
    mass: earth.mass,
    massErrPlus: null,
    massErrMinus: null,
    massProvenance: null,
    period: earth.period,
    periodErrPlus: null,
    periodErrMinus: null,
    distance: null,
    distanceErrPlus: null,
    distanceErrMinus: null,
    insolation: earth.insolation,
    insolationErrPlus: null,
    insolationErrMinus: null,
    eqTemp: earth.eqTemp,
    eqTempErrPlus: null,
    eqTempErrMinus: null,
    stellarTemp: earth.stellarTemp,
  };
}
