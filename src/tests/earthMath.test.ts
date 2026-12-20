/** Unit tests for the pure spherical-Earth math behind the 3D globe and its DOM city markers. */
import { describe, expect, it } from 'vitest';
import {
  EARTH_DEFAULT_INITIAL_ROTATION,
  haversineKm,
  latLonToLocalVector,
  orientationForCity,
  projectEarthMarker,
  rotateEarthVector,
  subsolarPoint,
  sunDirectionFor,
  wrapLongitude,
} from '../components/earthMath';

const VIEWPORT = { width: 800, height: 600 };

/** The eight cities in the bundled climate snapshot (from public/data/climate-daily.json). */
const BUNDLED_CITIES = [
  { id: 'jamshedpur', lat: 22.8046, lon: 86.2029 },
  { id: 'ranchi', lat: 23.3441, lon: 85.3096 },
  { id: 'mumbai', lat: 19.076, lon: 72.8777 },
  { id: 'delhi', lat: 28.6139, lon: 77.209 },
  { id: 'chennai', lat: 13.0827, lon: 80.2707 },
  { id: 'kolkata', lat: 22.5726, lon: 88.3639 },
  { id: 'bengaluru', lat: 12.9716, lon: 77.5946 },
  { id: 'nagpur', lat: 21.1458, lon: 79.0882 },
];

describe('Earth texture coordinates', () => {
  it('places the prime meridian and equator at +X and the north pole at +Y', () => {
    const origin = latLonToLocalVector(0, 0);
    expect(origin.x).toBeCloseTo(1, 12);
    expect(origin.y).toBeCloseTo(0, 12);
    expect(origin.z).toBeCloseTo(0, 12);

    const north = latLonToLocalVector(90, 0);
    expect(north.x).toBeCloseTo(0, 12);
    expect(north.y).toBeCloseTo(1, 12);
    expect(north.z).toBeCloseTo(0, 12);

    // 90°E lies at −Z in the local frame so that, after the globe's Y rotation,
    // India (≈78°E) faces the camera at +Z.
    const east = latLonToLocalVector(0, 90);
    expect(east.x).toBeCloseTo(0, 12);
    expect(east.z).toBeCloseTo(-1, 12);
  });

  it('keeps every surface vector on the unit sphere for all eight cities', () => {
    for (const city of BUNDLED_CITIES) {
      const v = latLonToLocalVector(city.lat, city.lon);
      expect(Math.hypot(v.x, v.y, v.z)).toBeCloseTo(1, 12);
    }
  });

  it('rotates the local vector without changing its length', () => {
    const v = latLonToLocalVector(28.6139, 77.209);
    const rotated = rotateEarthVector(v, 0.4, 0.2);
    expect(Math.hypot(rotated.x, rotated.y, rotated.z)).toBeCloseTo(1, 12);
  });

  it('centres India with the default initial rotation', () => {
    const expected = -Math.PI / 2 - (78 * Math.PI) / 180 + Math.PI / 2;
    expect(EARTH_DEFAULT_INITIAL_ROTATION).toBeGreaterThanOrEqual(expected - 0.05);
    expect(EARTH_DEFAULT_INITIAL_ROTATION).toBeLessThanOrEqual(expected + 0.05);
  });
});

describe('city marker projection', () => {
  it('shows all eight Indian cities on the front of the default globe', () => {
    for (const city of BUNDLED_CITIES) {
      const p = projectEarthMarker({ lat: city.lat, lon: city.lon }, { spin: 0, tilt: 0 }, VIEWPORT);
      expect(p.visible, city.id).toBe(true);
      expect(p.z, city.id).toBeGreaterThan(0.5);
      expect(p.facing, city.id).toBeGreaterThan(0.5);
      // Projected inside the viewport at the default zoom.
      expect(p.x).toBeGreaterThan(0);
      expect(p.x).toBeLessThan(VIEWPORT.width);
      expect(p.y).toBeGreaterThan(0);
      expect(p.y).toBeLessThan(VIEWPORT.height);
    }
  });

  it('hides markers on the far side of the globe', () => {
    const rear = projectEarthMarker({ lat: 0, lon: -100 }, { spin: 0, tilt: 0 }, VIEWPORT);
    expect(rear.visible).toBe(false);
    expect(rear.z).toBeLessThan(0);
    expect(rear.facing).toBe(0);
  });

  it('spreads the eight cities across the visible disc instead of stacking them', () => {
    const positions = BUNDLED_CITIES.map((city) => projectEarthMarker({ lat: city.lat, lon: city.lon }, { spin: 0, tilt: 0 }, VIEWPORT));
    const xs = positions.map((p) => p.x);
    const ys = positions.map((p) => p.y);
    // India spans ~16° of longitude and ~16° of latitude, so markers must differ measurably.
    expect(Math.max(...xs) - Math.min(...xs)).toBeGreaterThan(15);
    expect(Math.max(...ys) - Math.min(...ys)).toBeGreaterThan(25);
    const unique = new Set(positions.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`));
    expect(unique.size).toBe(BUNDLED_CITIES.length);
  });

  it('brings a selected city to the centre of the viewport', () => {
    for (const city of BUNDLED_CITIES) {
      const orientation = orientationForCity(city.lat, city.lon);
      const p = projectEarthMarker({ lat: city.lat, lon: city.lon }, orientation, VIEWPORT);
      expect(p.visible, city.id).toBe(true);
      expect(Math.abs(p.x - VIEWPORT.width / 2), city.id).toBeLessThan(1);
      expect(Math.abs(p.y - VIEWPORT.height / 2), city.id).toBeLessThan(2);
      expect(p.facing, city.id).toBeGreaterThan(0.99);
    }
  });

  it('clamps zoom to the documented range and scales marker distance from the centre', () => {
    const orientation = { spin: 0, tilt: 0 };
    const base = projectEarthMarker({ lat: 28.6139, lon: 65 }, orientation, VIEWPORT);
    const zoomedIn = projectEarthMarker({ lat: 28.6139, lon: 65 }, { ...orientation, zoom: 1.14 }, VIEWPORT);
    const clampedLow = projectEarthMarker({ lat: 28.6139, lon: 65 }, { ...orientation, zoom: 0.01 }, VIEWPORT);
    const clampedMin = projectEarthMarker({ lat: 28.6139, lon: 65 }, { ...orientation, zoom: 0.82 }, VIEWPORT);
    expect(Math.abs(zoomedIn.x - VIEWPORT.width / 2)).toBeGreaterThan(Math.abs(base.x - VIEWPORT.width / 2));
    expect(clampedLow.x).toBeCloseTo(clampedMin.x, 6);
    expect(Number.isFinite(clampedLow.y)).toBe(true);
  });
});

describe('approximate day/night lighting', () => {
  it('wraps longitudes into [−180, 180)', () => {
    expect(wrapLongitude(0)).toBe(0);
    expect(wrapLongitude(181)).toBeCloseTo(-179, 9);
    expect(wrapLongitude(-181)).toBeCloseTo(179, 9);
    expect(wrapLongitude(540)).toBeCloseTo(-180, 9);
  });

  it('places the subsolar point at the solstices and equinoxes', () => {
    expect(subsolarPoint(new Date('2026-06-21T12:00:00Z')).lat).toBeCloseTo(23.44, 0);
    expect(subsolarPoint(new Date('2026-12-21T12:00:00Z')).lat).toBeCloseTo(-23.44, 0);
    expect(Math.abs(subsolarPoint(new Date('2026-03-20T12:00:00Z')).lat)).toBeLessThan(1.2);
    expect(Math.abs(subsolarPoint(new Date('2026-09-22T12:00:00Z')).lat)).toBeLessThan(1.2);
    expect(Math.abs(subsolarPoint(new Date('2026-06-21T12:00:00Z')).lon)).toBeLessThan(2);
  });

  it('tracks UTC time of day around the globe', () => {
    expect(subsolarPoint(new Date('2026-06-21T06:00:00Z')).lon).toBeCloseTo(90, 0);
    expect(subsolarPoint(new Date('2026-06-21T18:00:00Z')).lon).toBeCloseTo(-90, 0);
    expect(Math.abs(subsolarPoint(new Date('2026-06-21T00:00:00Z')).lon)).toBeGreaterThan(178);
  });

  it('aligns the sun direction with the projected subsolar point', () => {
    const subsolar = subsolarPoint(new Date('2026-12-19T12:00:00Z'));
    const orientation = orientationForCity(subsolar.lat, subsolar.lon);
    const sun = sunDirectionFor(subsolar, orientation);
    expect(Math.hypot(sun.x, sun.y, sun.z)).toBeCloseTo(1, 12);
    // Bringing the subsolar point to the centre of the disc points the sun at the camera (+Z).
    expect(sun.z).toBeCloseTo(1, 9);
    const marker = projectEarthMarker(subsolar, orientation, VIEWPORT);
    expect(marker.facing).toBeCloseTo(1, 9);
  });

  it('keeps the sun direction on the unit sphere for the default orientation', () => {
    const subsolar = subsolarPoint(new Date('2026-06-21T12:00:00Z'));
    const sun = sunDirectionFor(subsolar, { spin: 0, tilt: 0 });
    expect(Math.hypot(sun.x, sun.y, sun.z)).toBeCloseTo(1, 12);
  });
});

describe('great-circle distance helper', () => {
  it('matches known city-to-city distances within 1%', () => {
    // Delhi–Mumbai is about 1,148 km; Delhi–Kolkata is about 1,304 km.
    const delhiMumbai = haversineKm(28.6139, 77.209, 19.076, 72.8777);
    expect(delhiMumbai).toBeGreaterThan(1136);
    expect(delhiMumbai).toBeLessThan(1160);
    const delhiKolkata = haversineKm(28.6139, 77.209, 22.5726, 88.3639);
    expect(delhiKolkata).toBeGreaterThan(1290);
    expect(delhiKolkata).toBeLessThan(1320);
    expect(haversineKm(22.8046, 86.2029, 22.8046, 86.2029)).toBe(0);
  });
});
