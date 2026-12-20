#!/usr/bin/env node
/**
 * ASTRION — bundled data validator.
 *
 * Checks the two shipped snapshots for structural integrity, date alignment,
 * value plausibility and the invariants the reasoning engine relies on.
 * Exits with code 1 on any failed check.
 *
 * Usage: node scripts/validate-data.mjs
 */
import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

let failures = 0;
function check(condition, message) {
  if (condition) {
    console.log(`  ✓ ${message}`);
  } else {
    failures += 1;
    console.error(`  ✗ FAIL: ${message}`);
  }
}

function numericSeriesOk(values, expectedLength, { min, max, allowNull = true }) {
  if (!Array.isArray(values) || values.length !== expectedLength) return { ok: false, missing: 0 };
  let missing = 0;
  for (const v of values) {
    if (v === null) {
      if (!allowNull) return { ok: false, missing };
      missing += 1;
      continue;
    }
    if (typeof v !== 'number' || !Number.isFinite(v) || v < min || v > max) return { ok: false, missing };
  }
  return { ok: true, missing };
}

function isLeapYear(y) {
  return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
}

async function validateClimate() {
  console.log('\nClimate snapshot — public/data/climate-daily.json');
  const raw = JSON.parse(await readFile(resolve(ROOT, 'public/data/climate-daily.json'), 'utf8'));
  const dates = raw.dates;
  const expectedCities = ['jamshedpur', 'ranchi', 'mumbai', 'delhi', 'chennai', 'kolkata', 'bengaluru', 'nagpur'];

  check(raw.schemaVersion === 1, 'schemaVersion is 1');
  check(dates[0] === '1991-01-01' && dates[dates.length - 1] === '2025-12-31', 'date range is 1991-01-01 → 2025-12-31');
  check(dates.length === 12784, `date column has 12,784 days (found ${dates.length})`);
  check(new Set(dates).size === dates.length, 'dates are unique');

  // Verify contiguous daily calendar.
  let contiguous = true;
  for (let i = 1; i < dates.length; i += 1) {
    const prev = new Date(`${dates[i - 1]}T00:00:00Z`);
    const cur = new Date(`${dates[i]}T00:00:00Z`);
    if (cur - prev !== 86400000) {
      contiguous = false;
      break;
    }
  }
  check(contiguous, 'dates are contiguous calendar days');

  let allYearsComplete = true;
  for (let y = 1991; y <= 2025; y += 1) {
    const n = dates.filter((d) => d.startsWith(`${y}-`)).length;
    if (n !== (isLeapYear(y) ? 366 : 365)) allYearsComplete = false;
  }
  check(allYearsComplete, 'each of the 35 years has 365/366 days (leap years handled)');

  check(Array.isArray(raw.cities) && raw.cities.length === 8, 'exactly 8 cities');
  check(
    expectedCities.every((id) => raw.cities.some((c) => c.id === id)),
    'all 8 expected city ids present',
  );

  for (const city of raw.cities) {
    const tmean = numericSeriesOk(city.tmean, dates.length, { min: -40, max: 55 });
    const tmax = numericSeriesOk(city.tmax, dates.length, { min: -40, max: 60 });
    const tmin = numericSeriesOk(city.tmin, dates.length, { min: -50, max: 45 });
    const precip = numericSeriesOk(city.precip, dates.length, { min: 0, max: 2000 });
    let ordered = true;
    let meanSum = 0;
    let n = 0;
    for (let i = 0; i < dates.length; i += 1) {
      const a = city.tmin[i];
      const b = city.tmean[i];
      const c = city.tmax[i];
      if (a === null || b === null || c === null) continue;
      if (a > c + 0.05) ordered = false;
      meanSum += b;
      n += 1;
    }
    const mean = n > 0 ? meanSum / n : NaN;
    check(
      tmean.ok && tmax.ok && tmin.ok && precip.ok && ordered && mean > 5 && mean < 40,
      `${city.name}: series aligned, plausible ranges, tmin ≤ tmax, missing ${tmean.missing}/${tmax.missing}/${tmin.missing}/${precip.missing}, mean ${mean.toFixed(1)} °C`,
    );
    check(
      typeof city.gridLatitude === 'number' && Math.abs(city.gridLatitude - city.latitude) <= 0.6 && typeof city.elevationM === 'number',
      `${city.name}: grid cell (${city.gridLatitude}, ${city.gridLongitude}) within 0.6° of city centre; elevation ${city.elevationM} m`,
    );
  }
  check(typeof raw.retrieval?.retrievedAt === 'string' && !Number.isNaN(Date.parse(raw.retrieval.retrievedAt)), `retrievedAt recorded (${raw.retrieval?.retrievedAt})`);
  check(raw.source?.model === 'era5', 'source model is era5');
  check(typeof raw.source?.attribution === 'string' && raw.source.attribution.includes('Open-Meteo'), 'attribution present');
}

async function validateExoplanets() {
  console.log('\nExoplanet snapshot — public/data/exoplanets.json');
  const raw = JSON.parse(await readFile(resolve(ROOT, 'public/data/exoplanets.json'), 'utf8'));
  const planets = raw.planets;
  check(raw.schemaVersion === 1, 'schemaVersion is 1');
  check(Array.isArray(planets) && planets.length > 5000, `planet table loaded (${planets.length} rows)`);
  check(raw.retrieval?.rowCount === planets.length, 'retrieval.rowCount matches planet array length');
  check(new Set(planets.map((p) => p.name)).size === planets.length, 'planet names are unique');

  const requiredKeys = [
    'name', 'host', 'year', 'method', 'radius', 'radiusErrPlus', 'radiusErrMinus', 'mass', 'massErrPlus', 'massErrMinus',
    'massProvenance', 'period', 'periodErrPlus', 'periodErrMinus', 'distance', 'distanceErrPlus', 'distanceErrMinus',
    'insolation', 'insolationErrPlus', 'insolationErrMinus', 'eqTemp', 'eqTempErrPlus', 'eqTempErrMinus', 'stellarTemp',
  ];
  const keysOk = planets.every((p) => requiredKeys.every((k) => k in p));
  check(keysOk, 'all rows contain the full field set');
  const shapesOk = planets.every((p) =>
    ['radius', 'mass', 'period', 'distance', 'insolation', 'eqTemp', 'stellarTemp'].every(
      (k) => p[k] === null || (typeof p[k] === 'number' && Number.isFinite(p[k])),
    ),
  );
  check(shapesOk, 'numeric fields are finite numbers or null (never strings, never undefined)');

  const negative = planets.filter((p) => p.radius !== null && p.radius <= 0);
  check(negative.length === 0, 'no non-positive radii');
  const zeroPeriod = planets.filter((p) => p.period !== null && p.period <= 0);
  check(zeroPeriod.length === 0, 'no non-positive orbital periods');

  const counts = {
    radius: planets.filter((p) => p.radius === null).length,
    mass: planets.filter((p) => p.mass === null).length,
    period: planets.filter((p) => p.period === null).length,
    insolation: planets.filter((p) => p.insolation === null).length,
    eqTemp: planets.filter((p) => p.eqTemp === null).length,
  };
  console.log(`  missing values: ${JSON.stringify(counts)}`);
  for (const [field, count] of Object.entries(counts)) {
    check(raw.retrieval.missingByField?.[field] === count, `retrieval.missingByField.${field} matches (${count})`);
  }

  const earthSized = planets.filter((p) => p.radius !== null && p.radius >= 0.8 && p.radius <= 1.4);
  check(earthSized.length > 500, `Earth-sized working definition 0.8–1.4 R⊕ selects ${earthSized.length} planets`);
  const trappist = planets.filter((p) => p.host === 'TRAPPIST-1');
  check(trappist.length === 7, `TRAPPIST-1 has 7 planets in the snapshot (found ${trappist.length})`);
  const earthLike = earthSized.filter((p) => p.eqTemp !== null && p.eqTemp >= 200 && p.eqTemp <= 350);
  check(earthLike.length < earthSized.length * 0.25, `only ${earthLike.length} of ${earthSized.length} Earth-sized planets have 200–350 K equilibrium temperature`);
  const er = raw.earthReference;
  check(
    er && er.radius === 1 && er.mass === 1 && Math.abs(er.period - 365.256) < 0.001 && er.eqTemp === 255,
    'Earth reference constants present (1 R⊕, 1 M⊕, 365.256 d, 255 K)',
  );
  const prov = new Set(planets.map((p) => p.massProvenance));
  console.log(`  mass provenance values: ${[...prov].join(' | ')}`);
  check(typeof raw.retrieval?.retrievedAt === 'string' && !Number.isNaN(Date.parse(raw.retrieval.retrievedAt)), `retrievedAt recorded (${raw.retrieval?.retrievedAt})`);
  check(raw.source?.table === 'PSCompPars', 'source table is PSCompPars');
}

try {
  await validateClimate();
  await validateExoplanets();
} catch (error) {
  failures += 1;
  console.error('\nValidation crashed:', error instanceof Error ? error.message : error);
}

console.log(failures === 0 ? '\nAll data validation checks passed.' : `\n${failures} data validation check(s) FAILED.`);
process.exitCode = failures === 0 ? 0 : 1;
