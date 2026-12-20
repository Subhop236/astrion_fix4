/** Live NASA feeds used by ASTRION. All feeds are public and read-only. */
export interface NasaEvent {
  id: string; title: string; category: string; date: string | null; latitude: number | null; longitude: number | null;
  sourceUrl: string; source: string; description?: string;
}
export interface NasaImage {
  image: string; date: string; caption: string; instrument: string; imageUrl: string;
}
export interface NasaLiveSnapshot {
  events: NasaEvent[]; spaceWeather: { id: string; type: string; time: string; detail: string }[];
  epic: NasaImage | null; retrievedAt: string; sources: { id: string; ok: boolean; count: number; retrievedAt?: string; error?: string }[];
}
const DONKI = 'https://ccmc.gsfc.nasa.gov/DONKI-API/get';
const EONET = 'https://eonet.gsfc.nasa.gov/api/v3/events?status=open&limit=40&days=30';
const EPIC = 'https://epic.gsfc.nasa.gov/api/natural';
const CACHE_KEY = 'astrion:nasa-live-cache:v1';
const EPIC_CACHE_KEY = 'astrion:nasa-epic-cache:v1';
const EPIC_CACHE_TTL = 6 * 60 * 60_000;

function wait(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) { reject(new DOMException('Request aborted', 'AbortError')); return; }
    const timer = setTimeout(() => { signal.removeEventListener('abort', onAbort); resolve(); }, ms);
    const onAbort = () => { clearTimeout(timer); reject(new DOMException('Request aborted', 'AbortError')); };
    signal.addEventListener('abort', onAbort, { once: true });
  });
}
async function getJson<T>(url: string, signal: AbortSignal): Promise<T> {
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      const response = await fetch(url, { signal, headers: { Accept: 'application/json' } });
      if (!response.ok) {
        const retryable = response.status === 429 || response.status >= 500;
        if (!retryable || attempt === 2) throw new Error(`HTTP ${response.status}`);
        const retryAfter = Number(response.headers.get('Retry-After'));
        await wait(Number.isFinite(retryAfter) && retryAfter > 0 ? Math.min(5000, retryAfter * 1000) : 600 * (2 ** attempt), signal);
        continue;
      }
      return await response.json() as T;
    } catch (error) {
      if (signal.aborted || attempt === 2 || (error instanceof Error && error.message.startsWith('HTTP 4'))) throw error;
      await wait(600 * (2 ** attempt), signal);
    }
  }
  throw new Error('NASA feed retry limit reached');
}
function isoDate(daysAgo = 7): string {
  const d = new Date(Date.now() - daysAgo * 86_400_000);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
}
function asArray(value: unknown): Record<string, unknown>[] {
  return Array.isArray(value) ? value.filter((v): v is Record<string, unknown> => !!v && typeof v === 'object') : [];
}
function safeText(value: unknown, fallback = 'Unspecified'): string {
  return typeof value === 'string' && value.trim() ? value : fallback;
}

export async function fetchNasaLive(signal?: AbortSignal): Promise<NasaLiveSnapshot> {
  const previousSnapshot = readNasaCache();
  const controller = new AbortController();
  const abort = () => controller.abort();
  signal?.addEventListener('abort', abort, { once: true });
  const timeout = setTimeout(abort, 18_000);
  const startDate = isoDate(7); const endDate = isoDate(0);
  const cachedEpic = readEpicCache();
  const settled = await Promise.allSettled([
    getJson<{ events?: unknown[] }>(EONET, controller.signal),
    cachedEpic ? Promise.resolve(cachedEpic.items) : getJson<unknown[]>(EPIC, controller.signal),
    Promise.allSettled([
      getJson<unknown>(`${DONKI}/CME?startDate=${startDate}&endDate=${endDate}`, controller.signal),
      getJson<unknown>(`${DONKI}/FLR?startDate=${startDate}&endDate=${endDate}`, controller.signal),
      getJson<unknown>(`${DONKI}/GST?startDate=${startDate}&endDate=${endDate}`, controller.signal),
    ]),
  ]);
  clearTimeout(timeout); signal?.removeEventListener('abort', abort);
  const retrievedAt = new Date().toISOString();
  const sources: NasaLiveSnapshot['sources'] = [];
  let events: NasaEvent[] = []; let epic: NasaImage | null = null;
  const spaceWeather: NasaLiveSnapshot['spaceWeather'] = [];
  const e = settled[0];
  if (e.status === 'fulfilled' && Array.isArray(e.value.events)) {
    const records = asArray(e.value.events);
    events = records.map((item) => {
      const geometry = asArray(item.geometry); const point = geometry[geometry.length - 1] || {};
      const coordinates = Array.isArray(point.coordinates) ? point.coordinates : [];
      const category = asArray(item.categories)[0];
      return { id: safeText(item.id), title: safeText(item.title), category: safeText(category?.title), date: typeof point.date === 'string' ? point.date : null,
        latitude: typeof coordinates[1] === 'number' ? coordinates[1] : null, longitude: typeof coordinates[0] === 'number' ? coordinates[0] : null,
        sourceUrl: safeText(item.link, 'https://eonet.gsfc.nasa.gov/'), source: 'NASA EONET', description: typeof item.description === 'string' ? item.description : undefined };
    });
    sources.push({ id: 'EONET', ok: true, count: events.length, retrievedAt });
  } else sources.push({ id: 'EONET', ok: false, count: 0, error: e.status === 'rejected' ? (e.reason instanceof Error ? e.reason.message : 'Request failed') : 'Malformed EONET response' });
  const p = settled[1];
  if (p.status === 'fulfilled' && Array.isArray(p.value)) {
    const epicItems = asArray(p.value);
    if (!cachedEpic && epicItems.length) { try { localStorage.setItem(EPIC_CACHE_KEY, JSON.stringify({ items: epicItems, retrievedAt })); } catch { /* Optional cache. */ } }
    const item = epicItems.reduce<Record<string, unknown> | undefined>((latest, candidate) => {
      if (!latest) return candidate;
      return Date.parse(String(candidate.date ?? '')) > Date.parse(String(latest.date ?? '')) ? candidate : latest;
    }, undefined);
    if (item && typeof item.image === 'string' && typeof item.date === 'string') {
      const [year, month, day] = item.date.slice(0, 10).split('-');
      epic = { image: item.image, date: item.date, caption: safeText(item.caption, 'DSCOVR EPIC natural-colour Earth image'), instrument: 'DSCOVR Earth Polychromatic Imaging Camera (EPIC)',
        imageUrl: `https://epic.gsfc.nasa.gov/archive/natural/${year}/${month}/${day}/jpg/${item.image}.jpg` };
    }
    sources.push({ id: 'EPIC', ok: !!epic, count: epic ? 1 : 0, retrievedAt: cachedEpic?.retrievedAt ?? retrievedAt, ...(!epic ? { error: 'No latest image metadata returned' } : {}) });
  } else sources.push({ id: 'EPIC', ok: false, count: 0, error: p.status === 'rejected' ? (p.reason instanceof Error ? p.reason.message : 'Request failed') : 'Malformed EPIC response' });
  const s = settled[2];
  if (s.status === 'fulfilled') {
    const labels = [
      ['Coronal mass ejection', 'startTime', 'note'],
      ['Solar flare', 'beginTime', 'classType'],
      ['Geomagnetic storm', 'startTime', 'link'],
    ] as const;
    let feedSuccesses = 0; const feedErrors: string[] = [];
    s.value.forEach((result, index) => {
      const [type, timeKey, detailKey] = labels[index];
      if (result.status === 'rejected') { feedErrors.push(`${type}: ${result.reason instanceof Error ? result.reason.message : 'Request failed'}`); return; }
      if (!Array.isArray(result.value)) { feedErrors.push(`${type}: malformed response`); return; }
      feedSuccesses += 1;
      asArray(result.value).forEach((item) => spaceWeather.push({
        id: safeText(item.activityID, `${type}-${spaceWeather.length}`), type,
        time: safeText(item[timeKey], 'Time not supplied'), detail: safeText(item[detailKey], 'No additional measurements supplied'),
      }));
    });
    sources.push({ id: 'DONKI', ok: feedSuccesses > 0, count: spaceWeather.length, retrievedAt, ...(feedErrors.length ? { error: feedErrors.join(' · ') } : {}) });
  } else sources.push({ id: 'DONKI', ok: false, count: 0, error: s.reason instanceof Error ? s.reason.message : 'Request failed' });
  if (!sources.some((source) => source.ok)) throw new Error(sources.map((source) => `${source.id}: ${source.error}`).join(' · ') || 'All NASA feeds failed');
  const mergedSources = sources.map((source) => {
    const previous = previousSnapshot?.sources.find((item) => item.id === source.id);
    return !source.ok && previous?.ok
      ? { ...source, count: previous.count, retrievedAt: previous.retrievedAt }
      : source;
  });
  const snapshot = {
    events: sources.find((source) => source.id === 'EONET')?.ok ? events : previousSnapshot?.events ?? [],
    spaceWeather: sources.find((source) => source.id === 'DONKI')?.ok ? spaceWeather : previousSnapshot?.spaceWeather ?? [],
    epic: sources.find((source) => source.id === 'EPIC')?.ok ? epic : previousSnapshot?.epic ?? null,
    retrievedAt, sources: mergedSources,
  };
  try { localStorage.setItem(CACHE_KEY, JSON.stringify(snapshot)); } catch { /* Storage is optional. */ }
  return snapshot;
}
function readEpicCache(): { items: Record<string, unknown>[]; retrievedAt: string } | null {
  try {
    const raw = localStorage.getItem(EPIC_CACHE_KEY); if (!raw) return null;
    const parsed = JSON.parse(raw) as { items?: unknown; retrievedAt?: string };
    if (!Array.isArray(parsed.items) || typeof parsed.retrievedAt !== 'string' || Date.now() - Date.parse(parsed.retrievedAt) > EPIC_CACHE_TTL) return null;
    return { items: asArray(parsed.items), retrievedAt: parsed.retrievedAt };
  } catch { return null; }
}

export function readNasaCache(): NasaLiveSnapshot | null {
  try {
    const raw = localStorage.getItem(CACHE_KEY); if (!raw) return null;
    const parsed = JSON.parse(raw) as NasaLiveSnapshot;
    return parsed;
  } catch { return null; }
}
