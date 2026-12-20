import { describe, expect, it } from 'vitest';
import {
  EARTH_PERIOD_DAYS,
  EARTH_SIZED_RANGE,
  TRAPPIST_HOST,
  classifyMassProvenance,
  countShorterThanEarth,
  earthReferenceAsPlanet,
  earthSizedPlanets,
  emptyPlanetFilter,
  eqTempHistogram,
  filterPlanets,
  getPlanet,
  getTrappistPlanets,
  hasActiveRangeFilter,
  isEarthSized,
  methodCounts,
  percentile,
  summarizeCatalogue,
  yearCounts,
} from '../engine/space/exoplanets';
import { median, minMax } from '../engine/statistics/core';
import { loadRealExoplanets } from './fixtures';
import { makePlanet } from './builders';

describe('exoplanet filtering', () => {
  const planets = [
    makePlanet('Kepler-1 b', { host: 'Kepler-1', radius: 1.2, mass: 2.5, period: 2.5, method: 'Transit', year: 2010, eqTemp: 1200 }),
    makePlanet('TRAPPIST-1 e', { host: 'TRAPPIST-1', radius: 0.92, mass: 0.69, period: 6.1, method: 'Transit', year: 2017, eqTemp: 250 }),
    makePlanet('TRAPPIST-1 b', { host: 'TRAPPIST-1', radius: 1.12, mass: 1.37, period: 1.51, method: 'Transit', year: 2016, eqTemp: 398 }),
    makePlanet('55 Cnc d', { host: '55 Cnc', radius: null, mass: 1230, period: 4800, method: 'Radial Velocity', year: 2002, eqTemp: null }),
    makePlanet('No Data b', { host: 'No Data', radius: null, mass: null, period: null, method: null, year: null }),
  ];

  it('treats a missing value as failing any active range filter (never as zero)', () => {
    const radiusFilter = { ...emptyPlanetFilter(), radiusMin: 0 };
    expect(hasActiveRangeFilter(radiusFilter)).toBe(true);
    const withRadius = filterPlanets(planets, radiusFilter);
    // Every planet with radius >= 0 qualifies — but null radius planets must NOT qualify as 0.
    expect(withRadius.map((p) => p.name)).toEqual(['Kepler-1 b', 'TRAPPIST-1 e', 'TRAPPIST-1 b']);
    expect(withRadius.some((p) => p.name === '55 Cnc d')).toBe(false);
  });

  it('applies inclusive numeric bounds and does not mutate the catalogue', () => {
    const filtered = filterPlanets(planets, { ...emptyPlanetFilter(), radiusMin: 0.8, radiusMax: 1.4 });
    expect(filtered.map((p) => p.name)).toEqual(['Kepler-1 b', 'TRAPPIST-1 e', 'TRAPPIST-1 b']);
    const narrow = filterPlanets(planets, { ...emptyPlanetFilter(), radiusMin: 0.8, radiusMax: 1.12 });
    expect(narrow.map((p) => p.name)).toEqual(['TRAPPIST-1 e', 'TRAPPIST-1 b']);
    const period = filterPlanets(planets, { ...emptyPlanetFilter(), periodMin: 1.51, periodMax: 6.1 });
    expect(period.map((p) => p.name)).toEqual(['Kepler-1 b', 'TRAPPIST-1 e', 'TRAPPIST-1 b']);
    const mass = filterPlanets(planets, { ...emptyPlanetFilter(), massMin: 1, massMax: 100 });
    expect(mass.map((p) => p.name)).toEqual(['Kepler-1 b', 'TRAPPIST-1 b']);
    const light = filterPlanets(planets, { ...emptyPlanetFilter(), massMax: 1 });
    expect(light.map((p) => p.name)).toEqual(['TRAPPIST-1 e']);
    expect(planets).toHaveLength(5);
  });

  it('searches planet and host names case-insensitively and filters by method', () => {
    expect(filterPlanets(planets, { ...emptyPlanetFilter(), search: 'trappist' }).map((p) => p.name)).toEqual(['TRAPPIST-1 e', 'TRAPPIST-1 b']);
    expect(filterPlanets(planets, { ...emptyPlanetFilter(), search: '55 cnc' }).map((p) => p.name)).toEqual(['55 Cnc d']);
    expect(filterPlanets(planets, { ...emptyPlanetFilter(), search: 'nothing' })).toEqual([]);
    const rv = filterPlanets(planets, { ...emptyPlanetFilter(), method: 'Radial Velocity' });
    expect(rv.map((p) => p.name)).toEqual(['55 Cnc d']);
    expect(filterPlanets(planets, emptyPlanetFilter())).toHaveLength(5);
  });

  it('looks up planets by exact name and sorts TRAPPIST-1 planets by period', () => {
    expect(getPlanet(planets, 'TRAPPIST-1 e')?.name).toBe('TRAPPIST-1 e');
    expect(getPlanet(planets, 'trappist-1 e')).toBeUndefined();
    const trappist = getTrappistPlanets(planets);
    expect(trappist.map((p) => p.name)).toEqual(['TRAPPIST-1 b', 'TRAPPIST-1 e']);
    expect(TRAPPIST_HOST).toBe('TRAPPIST-1');
  });
});

describe('Earth-sized working definition and catalogue statistics', () => {
  it('uses the inclusive 0.8–1.4 R⊕ radius range and excludes null radii', () => {
    expect(EARTH_SIZED_RANGE).toEqual({ min: 0.8, max: 1.4 });
    expect(isEarthSized(makePlanet('a', { radius: 0.8 }))).toBe(true);
    expect(isEarthSized(makePlanet('b', { radius: 1.4 }))).toBe(true);
    expect(isEarthSized(makePlanet('c', { radius: 0.79 }))).toBe(false);
    expect(isEarthSized(makePlanet('d', { radius: 1.41 }))).toBe(false);
    expect(isEarthSized(makePlanet('e', { radius: null }))).toBe(false);
  });

  it('counts methods and discovery years, grouping missing methods as “Not reported”', () => {
    const methods = methodCounts([
      makePlanet('a', { method: 'Transit' }),
      makePlanet('b', { method: 'Transit' }),
      makePlanet('c', { method: 'Radial Velocity' }),
      makePlanet('d'),
    ]);
    expect(methods[0]).toEqual({ method: 'Transit', count: 2 });
    expect(methods.find((m) => m.method === 'Radial Velocity')?.count).toBe(1);
    expect(methods.find((m) => m.method === 'Not reported')?.count).toBe(1);

    const years = yearCounts([
      makePlanet('a', { year: 2010 }),
      makePlanet('b', { year: 2012 }),
      makePlanet('c', { year: 2012 }),
      makePlanet('d', { year: null }),
    ]);
    expect(years).toEqual([
      { year: 2010, count: 1 },
      { year: 2011, count: 0 },
      { year: 2012, count: 2 },
    ]);
    expect(yearCounts([])).toEqual([]);
    expect(methodCounts([])).toEqual([]);
  });

  it('summarises a catalogue with missing counts separated from present counts', () => {
    const summary = summarizeCatalogue([
      makePlanet('a', { radius: 1, mass: 2, period: 10, eqTemp: 300, insolation: 1, distance: 10, method: 'Transit', year: 2016 }),
      makePlanet('b', { radius: null, mass: null, period: 20, method: 'Transit', year: 2020 }),
      makePlanet('c', { radius: 2, method: 'Radial Velocity', year: 2005 }),
    ]);
    expect(summary.total).toBe(3);
    expect(summary.withRadius).toBe(2);
    expect(summary.missingRadius).toBe(1);
    expect(summary.withMass).toBe(1);
    expect(summary.missingMass).toBe(2);
    expect(summary.withPeriod).toBe(2);
    expect(summary.withEqTemp).toBe(1);
    expect(summary.missingEqTemp).toBe(2);
    expect(summary.withInsolation).toBe(1);
    expect(summary.withDistance).toBe(1);
    expect(summary.earliestYear).toBe(2005);
    expect(summary.latestYear).toBe(2020);
    expect(summary.topMethod).toEqual({ method: 'Transit', count: 2 });
    expect(summarizeCatalogue([]).earliestYear).toBeNull();
  });

  it('classifies mass provenance without overstating certainty', () => {
    expect(classifyMassProvenance('M-R relationship').kind).toBe('estimated');
    expect(classifyMassProvenance('Msini').kind).toBe('minimum');
    expect(classifyMassProvenance('Mass').kind).toBe('measured');
    expect(classifyMassProvenance('Msin(i)/sin(i)').kind).toBe('measured');
    expect(classifyMassProvenance(null).kind).toBe('unknown');
    expect(classifyMassProvenance('Something new').kind).toBe('unknown');
    expect(classifyMassProvenance('Something new').label).toBe('Something new');
  });

  it('builds an equilibrium-temperature histogram that partitions all reported values', () => {
    const planets = [
      makePlanet('a', { eqTemp: 100 }),
      makePlanet('b', { eqTemp: 150 }),
      makePlanet('c', { eqTemp: 299.9 }),
      makePlanet('d', { eqTemp: 300 }),
      makePlanet('e', { eqTemp: 6000 }),
      makePlanet('f', { eqTemp: null }),
    ];
    const bins = eqTempHistogram(planets);
    expect(bins.reduce((acc, b) => acc + b.count, 0)).toBe(5);
    expect(bins.find((b) => b.label === '< 150')?.count).toBe(1);
    expect(bins.find((b) => b.label === '150–200')?.count).toBe(1);
    expect(bins.find((b) => b.label === '250–300')?.count).toBe(1);
    expect(bins.find((b) => b.label === '300–400')?.count).toBe(1);
    expect(bins.find((b) => b.label === '≥ 5000')?.count).toBe(1);
  });

  it('computes linear-interpolated percentiles and period counts against Earth', () => {
    expect(percentile([], 0.5)).toBeNull();
    expect(percentile([10, 20, 30], 0.5)).toBe(20);
    expect(percentile([10, 20, 30, 40], 0.5)).toBe(25);
    expect(percentile([10, 20, 30, 40], 0.25)).toBe(17.5);
    expect(percentile([10, 20, 30], 1.5)).toBe(30);
    expect(EARTH_PERIOD_DAYS).toBe(365.256);
    const planets = [
      makePlanet('fast', { period: 10 }),
      makePlanet('earth-equal', { period: 365.256 }),
      makePlanet('slow', { period: 400 }),
      makePlanet('unknown', { period: null }),
    ];
    expect(countShorterThanEarth(planets)).toBe(1);
    expect(countShorterThanEarth(planets, 500)).toBe(3);
  });

  it('turns Earth reference constants into a labelled comparison row, not an archive planet', () => {
    const exoplanets = loadRealExoplanets();
    const earth = earthReferenceAsPlanet(exoplanets.earthReference);
    expect(earth.name).toBe(exoplanets.earthReference.name);
    expect(earth.radius).toBe(1);
    expect(earth.mass).toBe(1);
    expect(earth.period).toBeCloseTo(365.256, 3);
    expect(earth.eqTemp).toBe(255);
    expect(earth.year).toBeNull();
    expect(earth.method).toBe('Reference');
    expect(exoplanets.planets.some((p) => p.name === earth.name)).toBe(false);
  });
});

describe('bundled NASA Exoplanet Archive snapshot (real data)', () => {
  const dataset = loadRealExoplanets();
  const planets = dataset.planets;

  it('contains 6,488 confirmed planets and keeps missing values as null', () => {
    expect(planets).toHaveLength(6488);
    expect(dataset.retrieval.rowCount).toBe(6488);
    const summary = summarizeCatalogue(planets);
    expect(summary.total).toBe(6488);
    expect(summary.withRadius).toBe(6438);
    expect(summary.missingRadius).toBe(50);
    expect(summary.withEqTemp).toBe(5939);
    expect(summary.missingEqTemp).toBe(549);
    expect(summary.withPeriod).toBe(6130);
    expect(summary.missingPeriod).toBe(358);
    // The documented missing-by-field metadata agrees with the actual rows.
    expect(dataset.retrieval.missingByField.radius).toBe(50);
    expect(dataset.retrieval.missingByField.eqTemp).toBe(549);
    expect(dataset.retrieval.missingByField.period).toBe(358);
    // No field is ever undefined or coerced to zero for a missing measurement.
    const withMissingRadius = planets.filter((p) => p.radius === null);
    expect(withMissingRadius).toHaveLength(50);
    expect(withMissingRadius.every((p) => p.radius === null)).toBe(true);
    expect(planets.some((p) => p.period === null && p.radius === null)).toBe(true);
    // A planet with a missing period exists and is not assigned period 0.
    const noPeriod = planets.find((p) => p.period === null)!;
    expect(noPeriod.period).toBeNull();
    expect(planets.every((p) => p.period === null || p.period > 0)).toBe(true);
  });

  it('reproduces the Earth-sized statistics quoted by the Evidence Engine', () => {
    const earthSized = earthSizedPlanets(planets);
    expect(earthSized).toHaveLength(764);
    const withEq = earthSized.filter((p) => p.eqTemp !== null).map((p) => p.eqTemp as number);
    expect(withEq).toHaveLength(723);
    const range = minMax(withEq)!;
    expect(range.min).toBeCloseTo(148, 0);
    expect(range.min).toBeGreaterThan(140);
    expect(range.min).toBeLessThan(150);
    expect(Math.round(range.max)).toBe(6911);
    expect(Math.round(median(withEq)!)).toBe(910);
    const inRange = withEq.filter((v) => v >= 200 && v <= 350).length;
    expect(inRange).toBe(34);
    const withMass = earthSized.filter((p) => p.mass !== null);
    const estimated = withMass.filter((p) => p.massProvenance === 'M-R relationship').length;
    expect(withMass).toHaveLength(764);
    expect(estimated).toBe(590);
  });

  it('has all seven TRAPPIST-1 planets with the documented ranges', () => {
    const trappist = getTrappistPlanets(planets);
    expect(trappist).toHaveLength(7);
    expect(trappist.map((p) => p.name)).toEqual([
      'TRAPPIST-1 b',
      'TRAPPIST-1 c',
      'TRAPPIST-1 d',
      'TRAPPIST-1 e',
      'TRAPPIST-1 f',
      'TRAPPIST-1 g',
      'TRAPPIST-1 h',
    ]);
    const periods = trappist.map((p) => p.period as number);
    expect(periods[0]).toBeCloseTo(1.51, 2);
    expect(periods[6]).toBeCloseTo(18.77, 2);
    const fluxes = trappist.map((p) => p.insolation as number);
    expect(Math.min(...fluxes)).toBeCloseTo(0.14, 2);
    expect(Math.max(...fluxes)).toBeCloseTo(4.15, 2);
    const eqTemps = trappist.map((p) => p.eqTemp as number);
    expect(Math.min(...eqTemps)).toBeCloseTo(171.7, 1);
    expect(Math.max(...eqTemps)).toBeCloseTo(397.6, 1);
    expect(trappist.every((p) => p.radius !== null && p.period !== null && p.eqTemp !== null)).toBe(true);
  });

  it('resolves the five suggested comparison planets and three have shorter periods than Earth', () => {
    const names = ['TRAPPIST-1 e', 'Proxima Cen b', 'Kepler-442 b', 'Kepler-452 b', '55 Cnc d'];
    const selected = names.map((n) => getPlanet(planets, n));
    expect(selected.every(Boolean)).toBe(true);
    const shorts = selected.filter((p) => p!.period !== null && p!.period < EARTH_PERIOD_DAYS).map((p) => p!.name);
    expect(shorts).toEqual(['TRAPPIST-1 e', 'Proxima Cen b', 'Kepler-442 b']);
    expect(countShorterThanEarth(selected as NonNullable<(typeof selected)[number]>[])).toBe(3);
  });

  it('keeps provenance flags honest across the catalogue', () => {
    const flags = new Set(planets.map((p) => p.massProvenance));
    expect(flags.has('M-R relationship')).toBe(true);
    expect(flags.has('Msini')).toBe(true);
    // Every Earth-sized planet's mass provenance is one of the archive's known flags.
    for (const p of earthSizedPlanets(planets)) {
      expect(['M-R relationship', 'Mass', 'Msini', 'Msin(i)/sin(i)']).toContain(p.massProvenance);
    }
  });
});
