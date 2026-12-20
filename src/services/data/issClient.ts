/**
 * Optional ISS position client using the public wheretheiss.at API.
 *
 * Verified on 2026-12-19: `GET https://api.wheretheiss.at/v1/satellites/25544`
 * returns JSON with `Access-Control-Allow-Origin: *`. It is an independent
 * community service, not NASA. Values are shown exactly as returned; ASTRION
 * never invents a trajectory or interpolates positions.
 */
import type { IssPosition } from '../../types';

export const ISS_ENDPOINT = 'https://api.wheretheiss.at/v1/satellites/25544';
export const ISS_TTL_MS = 30_000;
export const ISS_REFRESH_MS = 30_000;

export type IssErrorCode = 'offline' | 'timeout' | 'http' | 'network' | 'parse' | 'aborted';

export class IssError extends Error {
  code: IssErrorCode;
  status?: number;
  constructor(code: IssErrorCode, message: string, status?: number) {
    super(message);
    this.name = 'IssError';
    this.code = code;
    this.status = status;
  }
}

const finite = (value: unknown): number | null => (typeof value === 'number' && Number.isFinite(value) ? value : null);

export function parseIssPosition(raw: unknown, fetchedAt = new Date().toISOString()): IssPosition {
  if (!raw || typeof raw !== 'object') throw new IssError('parse', 'The ISS response was not an object.');
  const obj = raw as Record<string, unknown>;
  const latitude = finite(obj.latitude);
  const longitude = finite(obj.longitude);
  if (latitude === null || longitude === null || latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) {
    throw new IssError('parse', 'The ISS response did not contain valid coordinates.');
  }
  const timestampSec = finite(obj.timestamp);
  return {
    latitude,
    longitude,
    altitudeKm: finite(obj.altitude),
    velocityKmh: finite(obj.velocity),
    visibility: typeof obj.visibility === 'string' ? obj.visibility : null,
    timestampMs: timestampSec !== null ? Math.round(timestampSec * 1000) : null,
    fetchedAt,
  };
}

let lastFetch: { data: IssPosition; expiresAt: number } | null = null;

export function clearIssCache(): void {
  lastFetch = null;
}

export function peekCachedIss(): IssPosition | null {
  return lastFetch && lastFetch.expiresAt > Date.now() ? lastFetch.data : null;
}

export async function fetchIssPosition(options: { signal?: AbortSignal; timeoutMs?: number; force?: boolean } = {}): Promise<IssPosition> {
  const { signal, timeoutMs = 10_000, force = false } = options;
  if (!force && lastFetch && lastFetch.expiresAt > Date.now()) return lastFetch.data;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) throw new IssError('offline', 'This device is offline.');
  if (signal?.aborted) throw new IssError('aborted', 'The ISS request was cancelled.');

  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);
  const onAbort = () => controller.abort();
  signal?.addEventListener('abort', onAbort, { once: true });

  try {
    const response = await fetch(ISS_ENDPOINT, { signal: controller.signal, headers: { accept: 'application/json' } });
    if (!response.ok) throw new IssError('http', `ISS service returned HTTP ${response.status}.`, response.status);
    const raw = (await response.json()) as unknown;
    const data = parseIssPosition(raw);
    lastFetch = { data, expiresAt: Date.now() + ISS_TTL_MS };
    return data;
  } catch (error) {
    if (error instanceof IssError) throw error;
    if (signal?.aborted) throw new IssError('aborted', 'The ISS request was cancelled.');
    if (timedOut) throw new IssError('timeout', 'The ISS request timed out.');
    throw new IssError('network', error instanceof Error ? error.message : 'The ISS request failed.');
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', onAbort);
  }
}

/** North/South and East/West notation, e.g. "22.80°N, 86.20°E". */
export function formatCoordinates(lat: number, lon: number, digits = 2): string {
  const ns = lat >= 0 ? 'N' : 'S';
  const ew = lon >= 0 ? 'E' : 'W';
  return `${Math.abs(lat).toFixed(digits)}°${ns}, ${Math.abs(lon).toFixed(digits)}°${ew}`;
}
