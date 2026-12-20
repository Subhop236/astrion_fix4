import { ExternalLink, Globe2, Orbit } from 'lucide-react';
import { useNasaLiveStore } from '../app/store/nasaLive';
import { useUi } from '../app/hooks';

/** Small source-backed strip that surfaces live records without changing page structure. */
export function NasaLiveFeed({ kind }: { kind: 'earth' | 'space' }) {
  const { t } = useUi();
  const snapshot = useNasaLiveStore((state) => state.snapshot);
  if (!snapshot) return null;
  const items = kind === 'earth' ? snapshot.events.slice(0, 3) : snapshot.spaceWeather.slice(0, 3);
  const icon = kind === 'earth' ? <Globe2 size={15} /> : <Orbit size={15} />;
  const source = kind === 'earth' ? 'NASA EONET' : 'CCMC DONKI';
  const stale = Date.now() - Date.parse(snapshot.retrievedAt) > 30 * 60_000;
  return (
    <section className="card flex flex-col gap-3 p-3 sm:flex-row sm:items-center sm:justify-between" aria-label={kind === 'earth' ? 'Latest NASA Earth event data' : 'Latest NASA space weather data'}>
      <div className="flex min-w-0 items-start gap-2.5">
        <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-surface-2 text-accent">{icon}</span>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2"><p className="text-xs font-bold tracking-[.08em] text-ink">{kind === 'earth' ? t('NASA EARTH EVENTS', 'NASA पृथ्वी घटनाएँ') : t('NASA SPACE WEATHER', 'NASA अंतरिक्ष मौसम')}</p><span className="badge bg-success-soft text-ink-soft">{source}</span>{stale ? <span className="badge bg-warn-soft text-ink-soft">{t('STALE DATA', 'पुराना डेटा')}</span> : null}</div>
          {kind === 'earth' && snapshot.epic ? <p className="mt-1 text-[0.68rem] text-ink-soft">{t('Latest EPIC image captured', 'नवीनतम EPIC छवि कैप्चर')} {new Date(`${snapshot.epic.date.replace(' ', 'T')}Z`).toLocaleString()} UTC</p> : null}
          {items.length ? <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1">{items.map((item) => <a key={item.id} href={kind === 'earth' && 'sourceUrl' in item ? item.sourceUrl : 'https://ccmc.gsfc.nasa.gov/tools/DONKI/'} target="_blank" rel="noreferrer" className="inline-flex max-w-full items-center gap-1 text-[0.68rem] text-ink-soft hover:text-accent"><span className="truncate">{'title' in item ? item.title : item.type}</span><span className="shrink-0 text-[0.58rem] text-ink-soft/75">{kind === 'earth' && 'latitude' in item && item.latitude !== null && item.longitude !== null ? `${item.latitude.toFixed(2)}°, ${item.longitude.toFixed(2)}° · ` : ''}{'date' in item ? (item.date ? new Date(item.date).toLocaleDateString() : 'Date n/a') : `${item.time} · ${item.detail}`}</span><ExternalLink size={10} className="shrink-0" /></a>)}</div> : <p className="mt-1 text-[0.68rem] text-ink-soft">{kind === 'earth' ? t('No open EONET events in the returned window.', 'इस अवधि में कोई खुली EONET घटना नहीं मिली।') : t('No DONKI events in the returned window.', 'इस अवधि में कोई DONKI घटना नहीं मिली।')}</p>}
        </div>
      </div>
      {kind === 'earth' && snapshot.epic ? <a href={snapshot.epic.imageUrl} target="_blank" rel="noreferrer" className="flex shrink-0 items-center gap-2 text-[0.68rem] font-semibold text-accent"><img src={snapshot.epic.imageUrl} alt="Latest DSCOVR EPIC Earth" className="h-12 w-16 rounded-md object-cover" loading="lazy" />{t('View EPIC image', 'EPIC छवि देखें')}</a> : null}
      <p className="mono shrink-0 text-[0.58rem] text-ink-soft">{t('Fetched', 'प्राप्त')} {new Date(snapshot.retrievedAt).toLocaleString()}</p>
    </section>
  );
}
