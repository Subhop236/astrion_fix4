import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fetchNasaLive, readNasaCache } from '../services/data/nasaLive';

function response(payload: unknown, ok = true) {
  return { ok, status: ok ? 200 : 503, json: async () => payload } as Response;
}

describe('NASA live data normalization', () => {
  beforeEach(() => { localStorage.clear(); });
  afterEach(() => { vi.unstubAllGlobals(); });

  it('normalizes EONET, latest EPIC image and independent DONKI feeds', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('eonet.gsfc.nasa.gov')) return response({ events: [{ id: 'E1', title: 'Wildfire', link: 'https://eonet.gsfc.nasa.gov/event/E1', categories: [{ title: 'Wildfires' }], geometry: [{ date: '2026-12-19T12:00:00Z', coordinates: [12, 34] }] }] });
      if (url.includes('epic.gsfc.nasa.gov')) return response([{ image: 'epic_old', date: '2026-12-18 00:00:00' }, { image: 'epic_latest', date: '2026-12-19 00:00:00' }]);
      return response([{ activityID: url.split('/').pop()?.split('?')[0], startTime: '2026-12-19T00:00Z', beginTime: '2026-12-19T00:00Z', classType: 'M2.0' }]);
    });
    vi.stubGlobal('fetch', fetchMock);
    const result = await fetchNasaLive();
    expect(result.events[0]).toMatchObject({ title: 'Wildfire', category: 'Wildfires', latitude: 34, longitude: 12 });
    expect(result.epic?.image).toBe('epic_latest');
    expect(result.spaceWeather).toHaveLength(3);
    expect(result.sources.every((source) => source.ok)).toBe(true);
    expect(readNasaCache()?.retrievedAt).toBe(result.retrievedAt);
  });

  it('rejects when every configured NASA source fails', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => response({}, false)));
    await expect(fetchNasaLive()).rejects.toThrow(/EONET: HTTP 503.*EPIC: HTTP 503.*DONKI:/);
  });
});
