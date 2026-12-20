import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  EM_DASH,
  classNames,
  formatCount,
  formatDateTimeUtc,
  formatIsoDate,
  formatNumber,
  formatPercent,
  formatSigned,
  formatUncertainty,
  isMissingNumber,
  monthName,
  parsecsToLightYears,
  slugify,
} from '../utils/format';
import {
  buildOpenMeteoUrl,
  fetchOpenMeteoRange,
  rangeDataToCityDaily,
  OPEN_METEO_ARCHIVE_ENDPOINT,
  OPEN_METEO_MODEL,
} from '../services/data/openMeteoClient';
import {
  loadClimateDataset,
  loadExoplanetDataset,
  resetDatasetCaches,
  validateClimateDataset,
  validateExoplanetDataset,
} from '../services/data/repositories';
import { dataUrl } from '../services/data/dataUrls';
import { loadRealClimate, loadRealExoplanets } from './fixtures';

describe('formatting helpers', () => {
  it('renders missing or invalid numbers as an em dash, never zero', () => {
    for (const v of [null, undefined, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(isMissingNumber(v)).toBe(true);
      expect(formatNumber(v)).toBe(EM_DASH);
      expect(formatCount(v)).toBe(EM_DASH);
      expect(formatSigned(v)).toBe(EM_DASH);
      expect(formatPercent(v)).toBe(EM_DASH);
      expect(formatUncertainty(v, 1, -1)).toBe(EM_DASH);
    }
    expect(isMissingNumber(0)).toBe(false);
    expect(formatNumber(0, 1)).toBe('0.0');
  });

  it('formats numbers, counts, signed values and percentages', () => {
    expect(formatNumber(1233.6, 1)).toBe('1,233.6');
    expect(formatNumber(6911, 0)).toBe('6,911');
    expect(formatCount(6438)).toBe('6,438');
    expect(formatSigned(0.42)).toBe('+0.42');
    expect(formatSigned(-0.18)).toBe('-0.18');
    expect(formatSigned(0)).toBe('0.00');
    expect(formatPercent(8.5)).toBe('+8.5%');
    expect(formatPercent(-3.2)).toBe('-3.2%');
    expect(formatPercent(0)).toBe('0.0%');
  });

  it('formats dates without timezone drift', () => {
    expect(formatIsoDate('2024-05-01')).toBe('1 May 2024');
    expect(formatIsoDate('2026-12-31')).toBe('31 Dec 2026');
    expect(formatIsoDate(null)).toBe(EM_DASH);
    expect(formatIsoDate('not-a-date')).toBe('not-a-date');
    expect(formatDateTimeUtc('2026-12-19T06:07:02Z')).toBe('19 Dec 2026, 06:07 UTC');
    expect(formatDateTimeUtc('2026-01-02T23:05:00.000Z')).toBe('2 Jan 2026, 23:05 UTC');
    expect(formatDateTimeUtc(null)).toBe(EM_DASH);
    expect(formatDateTimeUtc('garbage')).toBe('garbage');
  });

  it('names months in English and Hindi', () => {
    expect(monthName(1)).toBe('Jan');
    expect(monthName(12)).toBe('Dec');
    expect(monthName(1, 'hi')).toBe('जन');
    expect(monthName(7, 'hi')).toBe('जुल');
    expect(monthName(99)).toBe('99');
  });

  it('formats symmetric and asymmetric uncertainties, and "not reported" when missing', () => {
    expect(formatUncertainty(1.2, 0.1, -0.1)).toBe('1.20 ± 0.10');
    expect(formatUncertainty(1.2, 0.2, -0.1)).toBe('1.20 (+0.20 / −0.10)');
    expect(formatUncertainty(1.2, null, null)).toBe('1.20 ± not reported');
    expect(formatUncertainty(1.2, 0.1, null)).toBe('1.20 (+0.10 / −0.00)');
  });

  it('converts parsecs, slugs and class names', () => {
    expect(parsecsToLightYears(1)).toBeCloseTo(3.26156, 4);
    expect(parsecsToLightYears(10)).toBeCloseTo(32.6156, 3);
    expect(slugify('Jamshedpur Temperature 1991–2025!')).toBe('jamshedpur-temperature-1991-2025');
    expect(slugify('   ')).toBe('');
    expect(slugify('a'.repeat(100))).toHaveLength(60);
    expect(classNames('a', false, null, undefined, 'b')).toBe('a b');
  });
});

describe('data URLs and repositories', () => {
  const originalFetch = globalThis.fetch;
  afterEach(() => {
    globalThis.fetch = originalFetch;
    resetDatasetCaches();
    vi.restoreAllMocks();
  });

  it('resolves data files relative to the configured base', () => {
    expect(dataUrl('climate-daily.json')).toMatch(/data\/climate-daily\.json$/);
    expect(dataUrl('exoplanets.json')).not.toMatch(/\/\/data/);
  });

  it('validates climate datasets and rejects misaligned or empty data', () => {
    const real = loadRealClimate();
    expect(validateClimateDataset(real)).toBe(real);
    expect(() => validateClimateDataset(null as never)).toThrow(/missing/i);
    expect(() => validateClimateDataset({ ...real, dates: [] })).toThrow(/no dates/i);
    expect(() => validateClimateDataset({ ...real, cities: [] })).toThrow(/no cities/i);
    const broken = { ...real, cities: [{ ...real.cities[0], tmean: real.cities[0].tmean.slice(1) }] };
    expect(() => validateClimateDataset(broken as never)).toThrow(/misaligned/);
    const missingCol = { ...real, cities: [{ ...real.cities[0], precip: undefined }] };
    expect(() => validateClimateDataset(missingCol as never)).toThrow(/misaligned/);
  });

  it('validates exoplanet datasets and rejects missing names', () => {
    const real = loadRealExoplanets();
    expect(validateExoplanetDataset(real)).toBe(real);
    expect(() => validateExoplanetDataset(null as never)).toThrow(/missing/i);
    expect(() => validateExoplanetDataset({ ...real, planets: [] })).toThrow(/no planets/i);
    expect(() => validateExoplanetDataset({ ...real, planets: [{ ...real.planets[0], name: 42 }] } as never)).toThrow(/without a name/);
  });

  it('fetches and memoises the climate dataset, retrying after a failure', async () => {
    const real = loadRealClimate();
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify(real), { status: 200 }));
    globalThis.fetch = fetchMock as unknown as typeof fetch;
    resetDatasetCaches();

    const [a, b] = await Promise.all([loadClimateDataset(), loadClimateDataset()]);
    expect(a).toBe(b);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    await loadClimateDataset();
    expect(fetchMock).toHaveBeenCalledTimes(1);

    // A failure clears the cache so the next call can try again.
    resetDatasetCaches();
    fetchMock.mockResolvedValueOnce(new Response('nope', { status: 500 }));
    await expect(loadClimateDataset()).rejects.toThrow(/HTTP 500/);
    fetchMock.mockResolvedValueOnce(new Response(JSON.stringify(real), { status: 200 }));
    await expect(loadClimateDataset()).resolves.toEqual(real);
  });

  it('surfaces network and parse failures with plain-language messages', async () => {
    resetDatasetCaches();
    globalThis.fetch = vi.fn().mockRejectedValue(new TypeError('offline')) as unknown as typeof fetch;
    await expect(loadExoplanetDataset()).rejects.toThrow(/Could not load the bundled data file/);
    globalThis.fetch = vi.fn().mockResolvedValue(new Response('{not json', { status: 200 })) as unknown as typeof fetch;
    await expect(loadExoplanetDataset()).rejects.toThrow(/could not be parsed as JSON/);
    globalThis.fetch = vi.fn().mockResolvedValue(new Response(JSON.stringify(loadRealExoplanets()), { status: 200 })) as unknown as typeof fetch;
    await expect(loadExoplanetDataset()).resolves.toEqual(loadRealExoplanets());
  });
});

describe('Open-Meteo live client (optional)', () => {
  const originalFetch = globalThis.fetch;
  const city = { id: 'jamshedpur', name: 'Jamshedpur', state: 'Jharkhand', latitude: 22.8046, longitude: 86.2029 };

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it('builds a reproducible ERA5 archive request URL', () => {
    const url = new URL(buildOpenMeteoUrl(city, '2024-01-01', '2024-12-31'));
    expect(`${url.origin}${url.pathname}`).toBe(OPEN_METEO_ARCHIVE_ENDPOINT);
    expect(url.searchParams.get('latitude')).toBe('22.8046');
    expect(url.searchParams.get('longitude')).toBe('86.2029');
    expect(url.searchParams.get('start_date')).toBe('2024-01-01');
    expect(url.searchParams.get('end_date')).toBe('2024-12-31');
    expect(url.searchParams.get('models')).toBe(OPEN_METEO_MODEL);
    expect(url.searchParams.get('timezone')).toBe('Asia/Kolkata');
    expect(url.searchParams.get('daily')).toBe(
      'temperature_2m_mean,temperature_2m_max,temperature_2m_min,precipitation_sum',
    );
  });

  it('parses a valid response, rounds to one decimal and never turns nulls into zero', async () => {
    const payload = {
      latitude: 22.8,
      longitude: 86.2,
      elevation: 150,
      timezone: 'Asia/Kolkata',
      daily: {
        time: ['2024-01-01', '2024-01-02'],
        temperature_2m_mean: [18.06, null],
        temperature_2m_max: [25.44, 26.01],
        temperature_2m_min: [10.12, 11.99],
        precipitation_sum: [0, 12.345],
      },
    };
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify(payload), { status: 200 }));
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const range = await fetchOpenMeteoRange(city, { startDate: '2024-01-01', endDate: '2024-01-02', timeoutMs: 1000, retries: 0 });
    expect(range.origin).toBe('live');
    expect(range.dates).toEqual(['2024-01-01', '2024-01-02']);
    expect(range.tmean).toEqual([18.1, null]);
    expect(range.tmax).toEqual([25.4, 26]);
    expect(range.tmin).toEqual([10.1, 12]);
    expect(range.precip).toEqual([0, 12.3]);
    expect(range.gridLatitude).toBe(22.8);
    expect(range.elevationM).toBe(150);
    expect(range.cityId).toBe('jamshedpur');
    expect(Number.isNaN(Date.parse(range.retrievedAt))).toBe(false);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    // The caller must opt out of retries explicitly; default requests would not be made here.
    const adapted = rangeDataToCityDaily(range);
    expect(adapted.tmean).toEqual([18.1, null]);
    expect(adapted.id).toBe('jamshedpur');
    expect(adapted.precip).toEqual([0, 12.3]);
  });

  it('reports an honest error when the service fails, so the caller can keep the bundled snapshot', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(new Response('down', { status: 503 })) as unknown as typeof fetch;
    await expect(
      fetchOpenMeteoRange(city, { startDate: '2024-01-01', endDate: '2024-01-02', timeoutMs: 1000, retries: 0 }),
    ).rejects.toThrow(/Live retrieval failed: Open-Meteo returned HTTP 503/);
  });

  it('rejects responses with empty daily data or misaligned columns', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(new Response(JSON.stringify({ daily: { time: [] } }), { status: 200 })) as unknown as typeof fetch;
    await expect(fetchOpenMeteoRange(city, { startDate: '2024-01-01', endDate: '2024-01-02', retries: 0 })).rejects.toThrow(/did not contain daily data/);

    const misaligned = {
      daily: {
        time: ['2024-01-01', '2024-01-02'],
        temperature_2m_mean: [1],
        temperature_2m_max: [1, 2],
        temperature_2m_min: [1, 2],
        precipitation_sum: [1, 2],
      },
    };
    globalThis.fetch = vi.fn().mockResolvedValue(new Response(JSON.stringify(misaligned), { status: 200 })) as unknown as typeof fetch;
    await expect(fetchOpenMeteoRange(city, { startDate: '2024-01-01', endDate: '2024-01-02', retries: 0 })).rejects.toThrow(/temperature_2m_mean/);
  });

  it('retries once after a transient network failure', async () => {
    vi.useFakeTimers();
    try {
      const payload = {
        daily: {
          time: ['2024-01-01'],
          temperature_2m_mean: [20],
          temperature_2m_max: [25],
          temperature_2m_min: [15],
          precipitation_sum: [1],
        },
      };
      const fetchMock = vi
        .fn()
        .mockRejectedValueOnce(new TypeError('network'))
        .mockResolvedValueOnce(new Response(JSON.stringify(payload), { status: 200 }));
      globalThis.fetch = fetchMock as unknown as typeof fetch;
      const promise = fetchOpenMeteoRange(city, { startDate: '2024-01-01', endDate: '2024-01-01', timeoutMs: 1000, retries: 1 });
      await vi.advanceTimersByTimeAsync(800);
      const range = await promise;
      expect(range.tmean).toEqual([20]);
      expect(fetchMock).toHaveBeenCalledTimes(2);
    } finally {
      vi.useRealTimers();
    }
  });
});
