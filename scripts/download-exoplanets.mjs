#!/usr/bin/env node
/**
 * ASTRION — reproducible exoplanet catalogue download.
 *
 * Source: NASA Exoplanet Archive, Planetary Systems Composite Parameters (PSCompPars)
 *   https://exoplanetarchive.ipac.caltech.edu/
 *   TAP endpoint: https://exoplanetarchive.ipac.caltech.edu/TAP/sync
 *
 * Writes a validated, compact snapshot to public/data/exoplanets.json.
 * Missing measurements are preserved as null — never as zero.
 *
 * Usage: node scripts/download-exoplanets.mjs
 */
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const OUT_FILE = resolve(ROOT, 'public/data/exoplanets.json');

const TAP_URL = 'https://exoplanetarchive.ipac.caltech.edu/TAP/sync';

const QUERY = `select pl_name, hostname, disc_year, discoverymethod, pl_rade, pl_radeerr1, pl_radeerr2, pl_bmasse, pl_bmasseerr1, pl_bmasseerr2, pl_bmassprov, pl_orbper, pl_orbpererr1, pl_orbpererr2, sy_dist, sy_disterr1, sy_disterr2, pl_insol, pl_insolerr1, pl_insolerr2, pl_eqt, pl_eqterr1, pl_eqterr2, st_teff from PSCompPars`;

const FIELDS = {
  name: { source: 'pl_name', label: 'Planet name', unit: '—' },
  host: { source: 'hostname', label: 'Host star', unit: '—' },
  year: { source: 'disc_year', label: 'Discovery year', unit: 'year' },
  method: { source: 'discoverymethod', label: 'Discovery method', unit: '—' },
  radius: { source: 'pl_rade', label: 'Planetary radius', unit: 'Earth radii (R⊕)' },
  radiusErrPlus: { source: 'pl_radeerr1', label: 'Radius upper uncertainty', unit: 'R⊕' },
  radiusErrMinus: { source: 'pl_radeerr2', label: 'Radius lower uncertainty', unit: 'R⊕' },
  mass: { source: 'pl_bmasse', label: 'Planetary mass', unit: 'Earth masses (M⊕)' },
  massErrPlus: { source: 'pl_bmasseerr1', label: 'Mass upper uncertainty', unit: 'M⊕' },
  massErrMinus: { source: 'pl_bmasseerr2', label: 'Mass lower uncertainty', unit: 'M⊕' },
  massProvenance: { source: 'pl_bmassprov', label: 'Mass provenance', unit: '—' },
  period: { source: 'pl_orbper', label: 'Orbital period', unit: 'days' },
  periodErrPlus: { source: 'pl_orbpererr1', label: 'Period upper uncertainty', unit: 'days' },
  periodErrMinus: { source: 'pl_orbpererr2', label: 'Period lower uncertainty', unit: 'days' },
  distance: { source: 'sy_dist', label: 'Distance from Earth', unit: 'parsecs (pc)' },
  distanceErrPlus: { source: 'sy_disterr1', label: 'Distance upper uncertainty', unit: 'pc' },
  distanceErrMinus: { source: 'sy_disterr2', label: 'Distance lower uncertainty', unit: 'pc' },
  insolation: { source: 'pl_insol', label: 'Incident stellar flux', unit: 'Earth flux (S⊕)' },
  insolationErrPlus: { source: 'pl_insolerr1', label: 'Insolation upper uncertainty', unit: 'S⊕' },
  insolationErrMinus: { source: 'pl_insolerr2', label: 'Insolation lower uncertainty', unit: 'S⊕' },
  eqTemp: { source: 'pl_eqt', label: 'Equilibrium temperature', unit: 'kelvin (K)' },
  eqTempErrPlus: { source: 'pl_eqterr1', label: 'Equilibrium temperature upper uncertainty', unit: 'K' },
  eqTempErrMinus: { source: 'pl_eqterr2', label: 'Equilibrium temperature lower uncertainty', unit: 'K' },
  stellarTemp: { source: 'st_teff', label: 'Host-star effective temperature', unit: 'kelvin (K)' },
};

/** Map archive row → compact app row. Absent measurements stay null. */
function mapRow(row) {
  const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
  const str = (v) => (typeof v === 'string' && v.trim() !== '' ? v.trim() : null);
  return {
    name: str(row.pl_name),
    host: str(row.hostname),
    year: num(row.disc_year),
    method: str(row.discoverymethod),
    radius: num(row.pl_rade),
    radiusErrPlus: num(row.pl_radeerr1),
    radiusErrMinus: num(row.pl_radeerr2),
    mass: num(row.pl_bmasse),
    massErrPlus: num(row.pl_bmasseerr1),
    massErrMinus: num(row.pl_bmasseerr2),
    massProvenance: str(row.pl_bmassprov),
    period: num(row.pl_orbper),
    periodErrPlus: num(row.pl_orbpererr1),
    periodErrMinus: num(row.pl_orbpererr2),
    distance: num(row.sy_dist),
    distanceErrPlus: num(row.sy_disterr1),
    distanceErrMinus: num(row.sy_disterr2),
    insolation: num(row.pl_insol),
    insolationErrPlus: num(row.pl_insolerr1),
    insolationErrMinus: num(row.pl_insolerr2),
    eqTemp: num(row.pl_eqt),
    eqTempErrPlus: num(row.pl_eqterr1),
    eqTempErrMinus: num(row.pl_eqterr2),
    stellarTemp: num(row.st_teff),
  };
}

async function main() {
  const params = new URLSearchParams({ query: QUERY, format: 'json' });
  const url = `${TAP_URL}?${params.toString()}`;
  console.log('Querying NASA Exoplanet Archive TAP (PSCompPars)…');
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 120_000);
  let raw;
  try {
    const res = await fetch(url, { signal: controller.signal, headers: { accept: 'application/json' } });
    if (!res.ok) throw new Error(`HTTP ${res.status} ${res.statusText}`);
    raw = await res.json();
  } finally {
    clearTimeout(timer);
  }

  if (!Array.isArray(raw) || raw.length === 0) {
    throw new Error('Archive returned no rows');
  }

  const seen = new Set();
  const planets = [];
  for (const row of raw) {
    const mapped = mapRow(row);
    if (!mapped.name) throw new Error(`Row without planet name: ${JSON.stringify(row).slice(0, 120)}`);
    if (seen.has(mapped.name)) throw new Error(`Duplicate planet name: ${mapped.name}`);
    seen.add(mapped.name);
    if (mapped.radius !== null && mapped.radius <= 0) throw new Error(`${mapped.name}: non-positive radius`);
    if (mapped.period !== null && mapped.period <= 0) throw new Error(`${mapped.name}: non-positive period`);
    if (mapped.mass !== null && mapped.mass <= 0) throw new Error(`${mapped.name}: non-positive mass`);
    planets.push(mapped);
  }
  planets.sort((a, b) => a.name.localeCompare(b.name));

  const missing = {};
  for (const key of Object.keys(FIELDS)) {
    if (['name', 'host', 'method'].includes(key)) continue;
    missing[key] = planets.filter((p) => p[key] === null).length;
  }

  const methods = {};
  for (const p of planets) methods[p.method ?? 'Unknown'] = (methods[p.method ?? 'Unknown'] ?? 0) + 1;

  const payload = {
    schemaVersion: 1,
    id: 'exoplanets-pscomppars',
    title: 'NASA Exoplanet Archive — Planetary Systems Composite Parameters',
    description:
      'Confirmed exoplanets with archival radius, mass, orbital period, distance, incident stellar flux, equilibrium temperature and host-star effective temperature from the NASA Exoplanet Archive PSCompPars table.',
    source: {
      provider: 'NASA Exoplanet Archive (Caltech/IPAC)',
      url: 'https://exoplanetarchive.ipac.caltech.edu/',
      endpoint: TAP_URL,
      table: 'PSCompPars',
      attribution:
        'Data from the NASA Exoplanet Archive, California Institute of Technology. NASA Exoplanet Archive does not endorse ASTRION.',
      licence: 'Publicly available archive data; cite the NASA Exoplanet Archive and original references.',
    },
    retrieval: {
      retrievedAt: new Date().toISOString(),
      query: QUERY,
      tapUrl: url,
      rowCount: planets.length,
      missingByField: missing,
      methods,
      note: 'PSCompPars is a composite table: values may be measured directly, derived from observations, or (for some masses) estimated through mass–radius relationships. Check massProvenance and uncertainty fields.',
    },
    fields: FIELDS,
    earthReference: {
      name: 'Earth (reference)',
      radius: 1,
      mass: 1,
      period: 365.256,
      insolation: 1,
      eqTemp: 255,
      stellarTemp: 5772,
      note: 'Reference constants for Earth, not rows from the exoplanet archive. Equilibrium temperature 255 K is the blackbody effective temperature; Earth’s actual mean surface temperature is warmer because of its atmosphere.',
    },
    planets,
  };

  await mkdir(dirname(OUT_FILE), { recursive: true });
  await writeFile(OUT_FILE, JSON.stringify(payload));
  const { size } = await import('node:fs').then((fs) => fs.promises.stat(OUT_FILE));
  console.log(`Wrote ${OUT_FILE} (${(size / 1024 / 1024).toFixed(2)} MB, ${planets.length} planets)`);
  console.log('Discovery methods:', methods);
  console.log('Missing values by field:', missing);
}

main().catch((err) => {
  console.error('Exoplanet download failed:', err.message);
  process.exitCode = 1;
});
