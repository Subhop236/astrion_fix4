/**
 * Pure spherical-Earth math shared by the Three.js globe, its DOM city markers
 * and unit tests. No rendering dependency lives here.
 *
 * Texture / geometry convention (Three.js SphereGeometry with an equirectangular
 * image whose left edge is 180°W and centre is 0°):
 *   local position of (lat, lon) = (cosφ·cosλ, sinφ, −cosφ·sinλ)
 * The globe is first rotated about Y by θ = −π/2 + initialRotation + spin and
 * then tilted about X by `tilt`. With initialRotation = −1.36 and spin = 0,
 * 78°E (India) faces the camera at +Z.
 */

export const DEG2RAD = Math.PI / 180;
export const EARTH_DEFAULT_INITIAL_ROTATION = -1.36;
export const EARTH_CAMERA = {
  baseDistance: 4.1,
  fovDeg: 34,
  /** Camera distance when zoom = 1. */
  minZoom: 0.82,
  maxZoom: 1.14,
} as const;

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface GeoPoint {
  lat: number;
  lon: number;
}

export interface EarthOrientation {
  /** Extra rotation about the polar axis in radians. */
  spin: number;
  /** Tilt about the camera-horizontal axis in radians (positive shows more of the north). */
  tilt: number;
  /** Camera zoom, 1 = fitted globe. */
  zoom?: number;
  /** Legacy initial rotation; −1.36 centres 78°E. */
  initialRotation?: number;
}

export function latLonToLocalVector(latDeg: number, lonDeg: number): Vec3 {
  const lat = latDeg * DEG2RAD;
  const lon = lonDeg * DEG2RAD;
  const cosLat = Math.cos(lat);
  return {
    x: cosLat * Math.cos(lon),
    y: Math.sin(lat),
    z: -cosLat * Math.sin(lon),
  };
}

/** Rotate a local Earth vector by Y(spin + initial) and then X(tilt). */
export function rotateEarthVector(v: Vec3, spin: number, tilt: number, initialRotation = EARTH_DEFAULT_INITIAL_ROTATION): Vec3 {
  const theta = -Math.PI / 2 + initialRotation + spin;
  const cy = Math.cos(theta);
  const sy = Math.sin(theta);
  const x1 = cy * v.x + sy * v.z;
  const z1 = -sy * v.x + cy * v.z;

  const cx = Math.cos(tilt);
  const sx = Math.sin(tilt);
  return {
    x: x1,
    y: cx * v.y - sx * z1,
    z: sx * v.y + cx * z1,
  };
}

/** Spin/tilt that bring a city to the centre of the visible disc. */
export function orientationForCity(latDeg: number, lonDeg: number, initialRotation = EARTH_DEFAULT_INITIAL_ROTATION): { spin: number; tilt: number } {
  const lon = lonDeg * DEG2RAD;
  const lat = latDeg * DEG2RAD;
  const maxTilt = 0.62;
  return {
    spin: -lon - initialRotation,
    tilt: Math.max(-maxTilt, Math.min(maxTilt, lat)),
  };
}

export interface MarkerProjection {
  x: number;
  y: number;
  /** World-space z of the rotated unit vector. Positive faces the camera. */
  z: number;
  visible: boolean;
  /** 0 at the limb, 1 at the sub-camera point. */
  facing: number;
}

export function projectEarthMarker(
  marker: { lat: number; lon: number },
  orientation: EarthOrientation,
  viewport: { width: number; height: number },
): MarkerProjection {
  const spin = orientation.spin;
  const tilt = orientation.tilt;
  const zoom = Math.max(EARTH_CAMERA.minZoom, Math.min(EARTH_CAMERA.maxZoom, orientation.zoom ?? 1));
  const initial = orientation.initialRotation ?? EARTH_DEFAULT_INITIAL_ROTATION;
  const v = rotateEarthVector(latLonToLocalVector(marker.lat, marker.lon), spin, tilt, initial);

  const distance = EARTH_CAMERA.baseDistance / zoom;
  const focal = (Math.min(viewport.width, viewport.height) / 2) / Math.tan((EARTH_CAMERA.fovDeg * DEG2RAD) / 2);
  const depth = distance - v.z;
  const safeDepth = Math.max(0.05, depth);
  const x = viewport.width / 2 + (v.x * focal) / safeDepth;
  const y = viewport.height / 2 - (v.y * focal) / safeDepth;

  return {
    x,
    y,
    z: v.z,
    visible: v.z > 0.035 && depth > 0,
    facing: Math.max(0, Math.min(1, v.z)),
  };
}

/** Normalise a longitude in degrees to the half-open range [−180, 180). */
export function wrapLongitude(lonDeg: number): number {
  return ((((lonDeg + 180) % 360) + 360) % 360) - 180;
}

/**
 * Approximate subsolar point (the point where the sun is directly overhead)
 * for a UTC instant, using the NOAA fractional-year solar equations: solar
 * declination, equation of time and UTC time of day.
 *
 * This is a low-precision astronomical approximation (roughly a fraction of a
 * degree) used only to orient the illustrative day/night terminator on the
 * globe. It is never used for weather, climate or any reasoning calculation.
 */
export function subsolarPoint(date: Date): GeoPoint {
  const time = date.getTime();
  const year = date.getUTCFullYear();
  const yearStart = Date.UTC(year, 0);
  const nextYearStart = Date.UTC(year + 1, 0);
  const gamma = (2 * Math.PI * (time - yearStart - 43_200_000)) / (nextYearStart - yearStart);
  const c = Math.cos(gamma);
  const s = Math.sin(gamma);
  const c2 = Math.cos(2 * gamma);
  const s2 = Math.sin(2 * gamma);
  const equationOfTimeMinutes = 229.18 * (0.000075 + 0.001868 * c - 0.032077 * s - 0.014615 * c2 - 0.040849 * s2);
  const declination =
    0.006918 -
    0.399912 * c +
    0.070257 * s -
    0.006758 * c2 +
    0.000907 * s2 -
    0.002697 * Math.cos(3 * gamma) +
    0.00148 * Math.sin(3 * gamma);
  const minutesUtc = ((((time - yearStart) % 86_400_000) + 86_400_000) % 86_400_000) / 60_000;
  return {
    lat: declination / DEG2RAD,
    lon: wrapLongitude(180 - (minutesUtc + equationOfTimeMinutes) / 4),
  };
}

/**
 * World-space unit vector pointing from Earth's centre towards the sun for a
 * subsolar point and the same spin/tilt orientation used to draw the sphere
 * and project its markers. With the globe's orientation applied, the subsolar
 * point therefore faces the sun. No rendering dependency lives here.
 */
export function sunDirectionFor(subsolar: GeoPoint, orientation: EarthOrientation): Vec3 {
  const local = latLonToLocalVector(subsolar.lat, subsolar.lon);
  return rotateEarthVector(
    local,
    orientation.spin,
    orientation.tilt,
    orientation.initialRotation ?? EARTH_DEFAULT_INITIAL_ROTATION,
  );
}

/** Great-circle distance in kilometres (used for tests and city-focus checks). */
export function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const r = 6371;
  const dLat = (lat2 - lat1) * DEG2RAD;
  const dLon = (lon2 - lon1) * DEG2RAD;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * DEG2RAD) * Math.cos(lat2 * DEG2RAD) * Math.sin(dLon / 2) ** 2;
  return 2 * r * Math.asin(Math.min(1, Math.sqrt(a)));
}
