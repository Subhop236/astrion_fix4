/** Space Lab — explore confirmed exoplanets from the bundled NASA Exoplanet Archive snapshot. */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Download,
  Filter,
  GitCompareArrows,
  Info,
  Orbit,
  Plus,
  RotateCcw,
  Search,
  Star,
  Telescope,
  X,
} from 'lucide-react';
import type { EarthReference, Exoplanet } from '../types';
import { usePageTitle, useUi } from '../app/hooks';
import { MAX_SELECTED_PLANETS, useActivity, useCompareStore, useDataStore } from '../app/store';
import {
  EARTH_SIZED_RANGE,
  classifyMassProvenance,
  earthReferenceAsPlanet,
  earthSizedPlanets,
  emptyPlanetFilter,
  eqTempHistogram,
  filterPlanets,
  getPlanet,
  getTrappistPlanets,
  hasActiveRangeFilter,
  methodCounts,
  summarizeCatalogue,
  yearCounts,
} from '../engine/space/exoplanets';
import { median } from '../engine/statistics/core';
import { GlossaryTerm } from '../components/glossary';
import { SimpleBarChart } from '../components/charts';
import { OrbitSimulator, PlanetSizeComparison, PlanetVisual } from '../components/spaceVisuals';
import { NasaLiveFeed } from '../components/NasaLiveFeed';
import { assetUrl } from '../services/data/assets';
import {
  Callout,
  ClassificationBadge,
  EmptyState,
  ErrorState,
  LoadingBlock,
  Modal,
  PageHeader,
} from '../components/ui';
import { downloadText } from '../utils/download';
import {
  classNames,
  formatCount,
  formatDateTimeUtc,
  formatNumber,
  formatUncertainty,
  parsecsToLightYears,
} from '../utils/format';

const PAGE_SIZE = 40;

const QUICK_FILTERS: { id: string; en: string; hi: string; patch: Record<string, string | null> }[] = [
  { id: 'earth-sized', en: 'Earth-sized (0.8–1.4 R⊕)', hi: 'पृथ्वी-आकार (0.8–1.4 R⊕)', patch: { rmin: '0.8', rmax: '1.4' } },
  { id: 'trappist', en: 'TRAPPIST-1 system', hi: 'TRAPPIST-1 प्रणाली', patch: { q: 'TRAPPIST-1' } },
  { id: 'short-period', en: 'Orbital period < 10 days', hi: 'परिक्रमा काल < 10 दिन', patch: { pmin: null, pmax: '10' } },
  { id: 'long-period', en: 'Orbital period > 1,000 days', hi: 'परिक्रमा काल > 1,000 दिन', patch: { pmin: '1000', pmax: null } },
  { id: 'temperate', en: 'Eq. temp 200–350 K', hi: 'संतुलन तापमान 200–350 K', patch: { tmin: '200', tmax: '350' } },
];

function parseOptionalNumber(raw: string | null): number | null {
  if (raw === null || raw.trim() === '') return null;
  const n = Number(raw);
  return Number.isFinite(n) ? n : null;
}

export default function SpacePage() {
  const { t } = useUi();
  const [searchParams, setSearchParams] = useSearchParams();
  const exoplanets = useDataStore((s) => s.exoplanets);
  const status = useDataStore((s) => s.exoplanetStatus);
  const error = useDataStore((s) => s.exoplanetError);
  const ensureExoplanets = useDataStore((s) => s.ensureExoplanets);
  const retryExoplanets = useDataStore((s) => s.retryExoplanets);
  const addRecent = useActivity((s) => s.addRecent);

  const selected = useCompareStore((s) => s.planetSelection);
  const togglePlanet = useCompareStore((s) => s.togglePlanet);
  const removePlanet = useCompareStore((s) => s.removePlanet);
  const resetPlanets = useCompareStore((s) => s.resetPlanets);

  const [page, setPage] = useState(0);
  const [detailName, setDetailName] = useState<string | null>(null);
  const [stageMode, setStageMode] = useState<'trappist' | 'selected'>('trappist');
  const [activeStageName, setActiveStageName] = useState<string>('TRAPPIST-1 e');

  usePageTitle(t('Space Lab', 'स्पेस लैब'));

  useEffect(() => {
    void ensureExoplanets();
  }, [ensureExoplanets]);

  const update = useCallback(
    (patch: Record<string, string | null>) => {
      setPage(0);
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          for (const [key, value] of Object.entries(patch)) {
            if (value === null || value === '') next.delete(key);
            else next.set(key, value);
          }
          return next;
        },
        { replace: true },
      );
    },
    [setSearchParams],
  );

  const filter = useMemo(() => {
    const base = emptyPlanetFilter();
    return {
      ...base,
      search: searchParams.get('q') ?? '',
      method: searchParams.get('method') ?? 'all',
      radiusMin: parseOptionalNumber(searchParams.get('rmin')),
      radiusMax: parseOptionalNumber(searchParams.get('rmax')),
      massMin: parseOptionalNumber(searchParams.get('mmin')),
      massMax: parseOptionalNumber(searchParams.get('mmax')),
      periodMin: parseOptionalNumber(searchParams.get('pmin')),
      periodMax: parseOptionalNumber(searchParams.get('pmax')),
    };
  }, [searchParams]);

  const eqTempMin = parseOptionalNumber(searchParams.get('tmin'));
  const eqTempMax = parseOptionalNumber(searchParams.get('tmax'));
  const yearMin = parseOptionalNumber(searchParams.get('ymin'));
  const yearMax = parseOptionalNumber(searchParams.get('ymax'));

  const planets = useMemo(() => exoplanets?.planets ?? [], [exoplanets]);
  const methods = useMemo(() => methodCounts(planets), [planets]);

  const filtered = useMemo(() => {
    const base = filterPlanets(planets, filter);
    return base.filter((p) => {
      if (eqTempMin !== null || eqTempMax !== null) {
        if (p.eqTemp === null) return false;
        if (eqTempMin !== null && p.eqTemp < eqTempMin) return false;
        if (eqTempMax !== null && p.eqTemp > eqTempMax) return false;
      }
      if (yearMin !== null || yearMax !== null) {
        if (p.year === null) return false;
        if (yearMin !== null && p.year < yearMin) return false;
        if (yearMax !== null && p.year > yearMax) return false;
      }
      return true;
    });
  }, [planets, filter, eqTempMin, eqTempMax, yearMin, yearMax]);

  const anyFilter = hasActiveRangeFilter(filter) || eqTempMin !== null || eqTempMax !== null || yearMin !== null || yearMax !== null || filter.search.trim() !== '' || filter.method !== 'all';

  const summary = useMemo(() => summarizeCatalogue(filtered), [filtered]);
  const earthSized = useMemo(() => earthSizedPlanets(filtered), [filtered]);
  const histogram = useMemo(() => eqTempHistogram(earthSized.length > 0 ? earthSized : filtered), [earthSized, filtered]);
  const eqTemps = useMemo(() => filtered.map((p) => p.eqTemp).filter((v): v is number => v !== null), [filtered]);

  const detail = detailName ? planets.find((p) => p.name === detailName) ?? null : null;

  const selectedObjects = useMemo(
    () => selected.map((name) => getPlanet(planets, name)).filter((p): p is Exoplanet => Boolean(p)),
    [selected, planets],
  );
  const trappistSystem = useMemo(() => getTrappistPlanets(planets), [planets]);
  const visualPlanets = selectedObjects.length > 0 ? selectedObjects : trappistSystem;
  const allYears = useMemo(() => yearCounts(planets), [planets]);
  const visibleTrappist = useMemo(
    () => filtered.filter((p) => p.host === 'TRAPPIST-1' && p.period !== null),
    [filtered],
  );

  useEffect(() => {
    if (!detailName) return;
    addRecent({ kind: 'space', title: detailName, route: `/space?planet=${encodeURIComponent(detailName)}` });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [detailName]);

  /* Open the detail dialog from a deep link (?planet=...). */
  const planetParam = searchParams.get('planet');
  useEffect(() => {
    if (planetParam && exoplanets) setDetailName(planetParam);
  }, [planetParam, exoplanets]);

  const closeDetail = () => {
    setDetailName(null);
    if (searchParams.has('planet')) update({ planet: null });
  };

  const resetFilters = () => {
    setPage(0);
    setSearchParams(searchParams.has('planet') && planetParam ? { planet: planetParam } : {}, { replace: true });
  };

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, pageCount - 1);
  const pageRows = filtered.slice(safePage * PAGE_SIZE, safePage * PAGE_SIZE + PAGE_SIZE);

  const exportFilteredCsv = () => {
    const header = ['name', 'host', 'discovery_year', 'discovery_method', 'radius_rearth', 'radius_err_plus', 'radius_err_minus', 'mass_mearth', 'mass_provenance', 'orbital_period_days', 'distance_pc', 'insolation_searth', 'eq_temp_k', 'stellar_temp_k'];
    const rows = filtered.map((p) => [
      p.name,
      p.host ?? '',
      p.year ?? '',
      p.method ?? '',
      p.radius ?? '',
      p.radiusErrPlus ?? '',
      p.radiusErrMinus ?? '',
      p.mass ?? '',
      p.massProvenance ?? '',
      p.period ?? '',
      p.distance ?? '',
      p.insolation ?? '',
      p.eqTemp ?? '',
      p.stellarTemp ?? '',
    ]);
    const escape = (cell: string | number) => {
      const s = String(cell);
      return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    downloadText('astrion-exoplanets-filtered.csv', [header, ...rows].map((row) => row.map(escape).join(',')).join('\n'));
  };

  if (status === 'idle' || status === 'loading') {
    return (
      <div className="page-enter">
        <PageHeader eyebrow={t('Space', 'अंतरिक्ष')} title={t('Space Lab', 'स्पेस लैब')} description={t('Loading the bundled NASA Exoplanet Archive snapshot…', 'बंडल NASA Exoplanet Archive स्नैपशॉट लोड हो रहा है…')} />
        <LoadingBlock label={t('Loading 6,488 confirmed exoplanets…', '6,488 पुष्ट बाह्यग्रह लोड हो रहे हैं…')} />
      </div>
    );
  }

  if (status === 'error' || !exoplanets) {
    return (
      <div className="page-enter">
        <PageHeader eyebrow={t('Space', 'अंतरिक्ष')} title={t('Space Lab', 'स्पेस लैब')} />
        <ErrorState
          title={t('The exoplanet dataset could not be loaded', 'बाह्यग्रह डेटासेट लोड नहीं हो सका')}
          message={error ?? t('Unknown error', 'अज्ञात त्रुटि')}
          onRetry={() => void retryExoplanets()}
        />
      </div>
    );
  }

  const earth = exoplanets.earthReference;
  const topMethod = methods[0];
  const years = yearCounts(filtered);
  const earthRowForStage = earthReferenceAsPlanet(earth);
  const trappistStage = trappistSystem
    .slice()
    .sort((a, b) => (a.period ?? Number.POSITIVE_INFINITY) - (b.period ?? Number.POSITIVE_INFINITY));
  const stageList = stageMode === 'selected' && selectedObjects.length > 0 ? selectedObjects : trappistStage;
  const activePlanet = stageList.find((p) => p.name === activeStageName) ?? stageList[0] ?? null;
  const earthComparisons: { label: string; ratio: number | null; display: string }[] = activePlanet
    ? [
        {
          label: t('Radius vs Earth', 'पृथ्वी से त्रिज्या'),
          ratio: activePlanet.radius !== null && earthRowForStage.radius ? activePlanet.radius / (earthRowForStage.radius as number) : null,
          display:
            activePlanet.radius !== null && earthRowForStage.radius
              ? `${formatNumber(activePlanet.radius / (earthRowForStage.radius as number), 2)}×`
              : '—',
        },
        {
          label: t('Orbital period vs Earth', 'पृथ्वी से परिक्रमा काल'),
          ratio: activePlanet.period !== null && earthRowForStage.period ? activePlanet.period / (earthRowForStage.period as number) : null,
          display:
            activePlanet.period !== null && earthRowForStage.period
              ? `${formatNumber(activePlanet.period / (earthRowForStage.period as number), 2)}×`
              : '—',
        },
        {
          label: t('Eq. temperature vs Earth', 'पृथ्वी से संतुलन तापमान'),
          ratio: activePlanet.eqTemp !== null && earthRowForStage.eqTemp ? activePlanet.eqTemp / (earthRowForStage.eqTemp as number) : null,
          display:
            activePlanet.eqTemp !== null && earthRowForStage.eqTemp
              ? `${formatNumber(activePlanet.eqTemp / (earthRowForStage.eqTemp as number), 2)}×`
              : '—',
        },
      ]
    : [];
  const visibleFiltersSummary = anyFilter
    ? t(`${formatCount(filtered.length)} matching planets`, `${formatCount(filtered.length)} मेल खाते ग्रह`)
    : t(`${formatCount(planets.length)} confirmed exoplanets`, `${formatCount(planets.length)} पुष्ट बाह्यग्रह`);

  return (
    <div className="page-enter space-y-4">
      {/* Compact astronomy header */}
      <header className="astro-scene relative overflow-hidden rounded-[1.4rem] border border-white/10 px-4 py-4 sm:px-5">
        <div className="scene-photo" style={{ backgroundImage: `url(${assetUrl('space/carina-nebula.jpg')})`, opacity: 0.2 }} aria-hidden="true" />
        <div className="relative flex flex-wrap items-end justify-between gap-3">
          <div className="min-w-0">
            <p className="sci-label sci-label-dark mb-1">{t('Exoplanets · NASA archive', 'बाह्यग्रह · NASA आर्काइव')}</p>
            <h1 className="h-page text-white">{t('Space Lab', 'स्पेस लैब')}</h1>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <span className="badge border border-white/15 bg-white/10 text-white/85">
                <Star size={11} aria-hidden="true" />
                {t('Static snapshot · not real-time', 'स्थिर स्नैपशॉट · रीयल-टाइम नहीं')}
              </span>
              <span className="text-[0.66rem] text-white/55">
                {visibleFiltersSummary} · {t('Retrieved', 'प्राप्त')} {formatDateTimeUtc(exoplanets.retrieval.retrievedAt)}
              </span>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link to="/compare?tab=planets" className="btn btn-on-dark btn-sm">
              <GitCompareArrows size={14} aria-hidden="true" />
              {t('Compare Studio', 'तुलना स्टूडियो')}
            </Link>
            <button type="button" className="btn btn-on-dark btn-sm" onClick={resetFilters} disabled={!anyFilter}>
              <RotateCcw size={14} aria-hidden="true" />
              {t('Reset filters', 'फ़िल्टर रीसेट करें')}
            </button>
            <button type="button" className="btn btn-amber btn-sm" onClick={exportFilteredCsv} data-testid="export-filtered">
              <Download size={14} aria-hidden="true" />
              {t(`Export ${formatCount(filtered.length)} rows`, `${formatCount(filtered.length)} पंक्तियाँ निर्यात करें`)}
            </button>
          </div>
        </div>
      </header>
      <NasaLiveFeed kind="space" />

      {/* Large interactive planetary stage */}
      <section className="space-panel relative overflow-hidden p-4 sm:p-5" aria-label={t('Interactive planetary stage', 'इंटरैक्टिव ग्रह मंच')}>
        <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-[radial-gradient(circle,rgba(96,140,215,0.24),transparent_65%)]" aria-hidden="true" />
        <div className="relative grid gap-5 xl:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)]">
          {/* Stage visual + selector */}
          <div className="min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="sci-label sci-label-dark">{t('Interactive planetary stage', 'इंटरैक्टिव ग्रह मंच')}</p>
                <h2 className="mt-0.5 text-base font-semibold text-white">
                  {stageMode === 'selected' && selectedObjects.length > 0
                    ? t('Your selected planets', 'आपके चयनित ग्रह')
                    : t('TRAPPIST-1 · seven neighbouring worlds', 'TRAPPIST-1 · सात पड़ोसी दुनियाँ')}
                </h2>
              </div>
              <div className="flex items-center gap-1 rounded-xl border border-white/10 bg-white/[0.05] p-1" role="group" aria-label={t('Stage mode', 'मंच मोड')}>
                <button
                  type="button"
                  aria-pressed={stageMode === 'trappist'}
                  onClick={() => {
                    setStageMode('trappist');
                    setActiveStageName('TRAPPIST-1 e');
                  }}
                  className={classNames(
                    'rounded-lg px-2.5 py-1 text-[0.68rem] font-semibold transition-colors',
                    stageMode === 'trappist' ? 'bg-glow text-[#071326]' : 'text-white/65 hover:text-white',
                  )}
                >
                  {t('TRAPPIST-1', 'TRAPPIST-1')}
                </button>
                <button
                  type="button"
                  aria-pressed={stageMode === 'selected' && selectedObjects.length > 0}
                  disabled={selectedObjects.length === 0}
                  onClick={() => {
                    setStageMode('selected');
                    if (selectedObjects[0]) setActiveStageName(selectedObjects[0].name);
                  }}
                  className={classNames(
                    'rounded-lg px-2.5 py-1 text-[0.68rem] font-semibold transition-colors disabled:opacity-40',
                    stageMode === 'selected' && selectedObjects.length > 0 ? 'bg-glow text-[#071326]' : 'text-white/65 hover:text-white',
                  )}
                >
                  {t('Selected', 'चयनित')} ({selectedObjects.length})
                </button>
              </div>
            </div>

            {activePlanet ? (
              <>
                <div className="mt-4 grid items-center gap-5 sm:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
                  {/* Planet visual on dark backdrop */}
                  <div className="relative flex min-h-[13.5rem] flex-col items-center justify-center">
                    <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_46%,rgba(96,140,215,0.22),transparent_62%)]" aria-hidden="true" />
                    {activePlanet.radius !== null ? (
                      <div
                        className="relative transition-transform duration-500 ease-out"
                        style={{ transform: `scale(${0.82 + Math.min(0.5, Math.max(0, (activePlanet.radius - 0.6) * 0.42))})` }}
                      >
                        <div className="rounded-full shadow-[0_0_60px_-8px_rgba(96,140,215,0.55)]">
                          <PlanetVisual name={activePlanet.name} radius={activePlanet.radius} eqTemp={activePlanet.eqTemp} size={150} />
                        </div>
                      </div>
                    ) : (
                      <span className="flex h-28 w-28 items-center justify-center rounded-full border border-dashed border-white/35 text-xs text-white/60">
                        {t('Radius not reported', 'त्रिज्या अनुपलब्ध')}
                      </span>
                    )}
                    <p className="relative mt-4 text-center text-base font-semibold text-white">{activePlanet.name}</p>
                    <p className="relative mt-0.5 text-[0.68rem] text-white/55">
                      {t('Host star', 'मेजबान तारा')}: <span className="font-medium text-white/85">{activePlanet.host ?? t('not reported', 'अनुपलब्ध')}</span>
                    </p>
                    <p className="relative mt-1 text-center text-[0.6rem] leading-relaxed text-white/40">
                      {t('Procedural artistic impression — not a photograph.', 'प्रक्रियात्मक कलात्मक चित्रण — फ़ोटो नहीं।')}
                    </p>
                  </div>

                  {/* Measurements */}
                  <div className="space-inset min-w-0 p-3.5">
                    <dl className="grid grid-cols-2 gap-x-4 gap-y-2.5">
                      {[
                        { label: t('Radius', 'त्रिज्या'), value: activePlanet.radius !== null ? `${formatNumber(activePlanet.radius, 2)} R⊕` : '—' },
                        { label: t('Mass', 'द्रव्यमान'), value: activePlanet.mass !== null ? `${formatNumber(activePlanet.mass, 2)} M⊕` : '—', hint: activePlanet.massProvenance ?? undefined },
                        {
                          label: t('Orbital period', 'परिक्रमा काल'),
                          value: activePlanet.period !== null ? `${formatNumber(activePlanet.period, activePlanet.period < 100 ? 3 : 1)} ${t('days', 'दिन')}` : '—',
                        },
                        { label: t('Distance', 'दूरी'), value: activePlanet.distance !== null ? `${formatNumber(activePlanet.distance, 1)} pc` : '—' },
                        { label: t('Equilibrium temp', 'संतुलन तापमान'), value: activePlanet.eqTemp !== null ? `${formatNumber(activePlanet.eqTemp, 0)} K` : '—' },
                        {
                          label: t('Discovery', 'खोज'),
                          value: activePlanet.year !== null || activePlanet.method ? `${activePlanet.year ?? '—'}` : '—',
                          hint: activePlanet.method ?? undefined,
                        },
                      ].map((item) => (
                        <div key={item.label} className="min-w-0 border-b border-white/8 pb-2">
                          <dt className="text-[0.6rem] font-semibold uppercase tracking-[0.08em] text-white/45">{item.label}</dt>
                          <dd className="mono mt-0.5 text-sm font-semibold leading-tight text-white">{item.value}</dd>
                          {item.hint ? <dd className="mt-0.5 truncate text-[0.6rem] text-white/45" title={item.hint}>{item.hint}</dd> : null}
                        </div>
                      ))}
                    </dl>
                    <div className="mt-3 space-y-1.5">
                      <p className="text-[0.6rem] font-semibold uppercase tracking-[0.08em] text-white/45">{t('Compared with Earth', 'पृथ्वी से तुलना')}</p>
                      {earthComparisons.map((row) => (
                        <div key={row.label} className="flex items-center gap-2 text-[0.68rem]">
                          <span className="w-[8.2rem] shrink-0 truncate text-white/65">{row.label}</span>
                          <span className="h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-white/10" aria-hidden="true">
                            <span
                              className="block h-full rounded-full bg-[linear-gradient(90deg,#86bcf7,#6ea3ee)]"
                              style={{ width: `${row.ratio !== null ? Math.min(100, Math.max(4, (row.ratio / 2) * 100)) : 0}%` }}
                            />
                          </span>
                          <span className="mono w-12 shrink-0 text-right font-semibold text-white">{row.display}</span>
                        </div>
                      ))}
                    </div>
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        className={classNames('btn btn-sm', selected.includes(activePlanet.name) ? 'btn-secondary' : 'btn-glow')}
                        onClick={() => togglePlanet(activePlanet.name)}
                        disabled={!selected.includes(activePlanet.name) && selected.length >= MAX_SELECTED_PLANETS}
                      >
                        {selected.includes(activePlanet.name) ? <Check size={13} aria-hidden="true" /> : <Plus size={13} aria-hidden="true" />}
                        {selected.includes(activePlanet.name) ? t('In comparison', 'तुलना में') : t('Add to compare', 'तुलना में जोड़ें')}
                      </button>
                      <button type="button" className="btn btn-on-dark btn-sm" onClick={() => setDetailName(activePlanet.name)}>
                        {t('Full measurements', 'सभी माप')}
                      </button>
                    </div>
                  </div>
                </div>

                {/* Horizontal labelled selector */}
                <div className="mt-4 border-t border-white/10 pt-3.5">
                  <p className="mb-2 text-[0.62rem] font-semibold uppercase tracking-[0.08em] text-white/45">
                    {t('Choose a planet', 'ग्रह चुनिए')}
                  </p>
                  <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-[repeat(auto-fit,minmax(5.5rem,1fr))]" role="group" aria-label={t('Planets on stage', 'मंच के ग्रह')}>
                    {stageList.map((p) => {
                      const active = p.name === activePlanet.name;
                      const letter = p.name.replace('TRAPPIST-1 ', '');
                      return (
                        <button
                          key={p.name}
                          type="button"
                          aria-pressed={active}
                          onClick={() => setActiveStageName(p.name)}
                          className={classNames(
                            'flex min-w-0 flex-col items-center gap-0.5 rounded-xl border px-1.5 py-2 text-center transition-colors',
                            active
                              ? 'border-glow/70 bg-glow/12 text-white'
                              : 'border-white/10 bg-white/[0.04] text-white/70 hover:border-white/25 hover:bg-white/[0.07]',
                          )}
                          title={p.name}
                        >
                          <span className="flex h-9 w-9 items-center justify-center">
                            {p.radius !== null ? (
                              <PlanetVisual name={p.name} radius={p.radius} eqTemp={p.eqTemp} size={Math.max(14, Math.min(36, p.radius * 24))} />
                            ) : (
                              <span className="h-5 w-5 rounded-full border border-dashed border-white/40" aria-hidden="true" />
                            )}
                          </span>
                          <span className="max-w-full truncate text-[0.72rem] font-semibold">{letter}</span>
                          <span className="mono w-full truncate text-[0.58rem] leading-tight text-white/55">
                            {p.radius !== null ? `${formatNumber(p.radius, 2)} R⊕` : '—'}
                          </span>
                          <span className="mono w-full truncate text-[0.55rem] leading-tight text-white/40">
                            {p.period !== null ? `${formatNumber(p.period, p.period < 10 ? 2 : 1)} d` : '—'}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                  <p className="mt-2 text-[0.64rem] leading-relaxed text-white/45">
                    {t(
                      'Radii and periods use archive measurements. Missing values stay “—”. Surfaces are procedural artistic impressions, not photographs.',
                      'त्रिज्या और काल आर्काइव मापों से हैं। अनुपलब्ध मान “—” रहते हैं। सतहें प्रक्रियात्मक कलात्मक चित्रण हैं, फ़ोटो नहीं।',
                    )}
                  </p>
                </div>
              </>
            ) : (
              <p className="mt-4 text-sm text-white/65">{t('No planet is available to show on the stage.', 'मंच पर दिखाने के लिए कोई ग्रह उपलब्ध नहीं है।')}</p>
            )}
          </div>

          {/* Proportional size strip on dark */}
          <div className="space-inset flex min-w-0 flex-col justify-between p-4">
            <div>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="sci-label sci-label-dark">{t('Proportional size', 'आनुपातिक आकार')}</p>
                  <h2 className="mt-0.5 text-base font-semibold text-white">
                    {stageMode === 'selected' && selectedObjects.length > 0
                      ? t('Selected planets vs Earth', 'चयनित ग्रह बनाम पृथ्वी')
                      : t('TRAPPIST-1 worlds vs Earth', 'TRAPPIST-1 दुनियाँ बनाम पृथ्वी')}
                  </h2>
                </div>
                <span className="badge border border-white/12 bg-white/[0.06] text-[0.62rem] text-white/70">R⊕</span>
              </div>
              {(() => {
                const stripPlanets: { name: string; radius: number | null; eqTemp: number | null; isEarth?: boolean }[] = [
                  ...stageList.map((p) => ({ name: p.name, radius: p.radius, eqTemp: p.eqTemp })),
                  { name: earth.name, radius: earthRowForStage.radius ?? null, eqTemp: earth.eqTemp, isEarth: true },
                ];
                const maxR = Math.max(...stripPlanets.map((p) => p.radius ?? 0), 1);
                return (
                  <>
                    <ul className="mt-4 grid grid-cols-4 gap-x-2 gap-y-4" aria-label={t('Planet sizes drawn proportionally to reported radii, with Earth for reference', 'बताई गई त्रिज्याओं के अनुपात में खींचे ग्रह आकार, पृथ्वी संदर्भ सहित')}>
                      {stripPlanets.map((p) => {
                        const diameter = p.radius !== null ? Math.max(14, (p.radius / maxR) * 68) : 32;
                        const isActive = !p.isEarth && p.name === activePlanet?.name;
                        return (
                          <li key={p.name} className="flex min-w-0 flex-col items-center gap-1.5 text-center">
                            <div className="flex h-[5.2rem] w-full items-end justify-center">
                              {p.radius !== null ? (
                                <button
                                  type="button"
                                  className={classNames('rounded-full transition-transform', isActive && 'ring-2 ring-glow ring-offset-2 ring-offset-[#0c1522]')}
                                  onClick={() => {
                                    if (p.isEarth) {
                                      setDetailName(null);
                                      return;
                                    }
                                    setActiveStageName(p.name);
                                  }}
                                  aria-label={p.name}
                                >
                                  <PlanetVisual name={p.name} radius={p.radius} eqTemp={p.eqTemp} size={diameter} earth={p.isEarth} />
                                </button>
                              ) : (
                                <span className="mb-2 flex h-8 w-8 items-center justify-center rounded-full border border-dashed border-white/35 text-[0.66rem] text-white/50">—</span>
                              )}
                            </div>
                            <p className="max-w-full truncate text-[0.66rem] font-semibold text-white" title={p.name}>
                              {p.isEarth ? p.name : p.name.replace('TRAPPIST-1 ', '') || p.name}
                            </p>
                            <p className="mono text-[0.6rem] text-white/55">{p.radius !== null ? `${formatNumber(p.radius, 2)} R⊕` : '—'}</p>
                          </li>
                        );
                      })}
                    </ul>
                    <p className="mt-2 text-[0.64rem] leading-relaxed text-white/45">
                      {t(
                        'Circle diameters scale with reported radius in Earth radii (R⊕). Surfaces are artistic impressions; size is proportional, orbit spacing is not shown here.',
                        'वृत्तों के व्यास बताई गई त्रिज्या (पृथ्वी त्रिज्या, R⊕) के अनुपात में हैं। सतहें कलात्मक चित्रण हैं; आकार आनुपातिक है, कक्षाओं का अंतर यहाँ नहीं दिखाया गया।',
                      )}
                    </p>
                    {(() => {
                      const withPeriods = stageList
                        .filter((p): p is typeof p & { period: number } => p.period !== null)
                        .slice()
                        .sort((a, b) => a.period - b.period)
                        .slice(0, 8);
                      if (withPeriods.length === 0) return null;
                      const maxPeriod = Math.max(...withPeriods.map((p) => p.period));
                      return (
                        <div className="mt-4 border-t border-white/10 pt-3">
                          <div className="flex flex-wrap items-baseline justify-between gap-2">
                            <p className="sci-label sci-label-dark">{t('Orbital period', 'परिक्रमा काल')}</p>
                            <span className="text-[0.58rem] text-white/40">{t('linear scale · days', 'रैखिक पैमाना · दिन')}</span>
                          </div>
                          <ul className="mt-2 space-y-1.5">
                            {withPeriods.map((p) => (
                              <li key={p.name} className="flex items-center gap-2 text-[0.64rem]">
                                <span className="w-[4.6rem] shrink-0 truncate text-white/70" title={p.name}>
                                  {p.name.replace('TRAPPIST-1 ', '') || p.name}
                                </span>
                                <span className="h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-white/10" aria-hidden="true">
                                  <span
                                    className="block h-full rounded-full bg-[linear-gradient(90deg,#86bcf7,#6ea3ee)]"
                                    style={{ width: `${Math.max(4, (p.period / maxPeriod) * 100)}%` }}
                                  />
                                </span>
                                <span className="mono w-14 shrink-0 text-right font-semibold text-white/85">
                                  {formatNumber(p.period, p.period < 10 ? 2 : 1)} d
                                </span>
                              </li>
                            ))}
                          </ul>
                          <p className="mt-1.5 text-[0.58rem] leading-relaxed text-white/35">
                            {t(
                              'Bars share one linear scale from 0 to the longest period shown (up to 8 worlds).',
                              'सभी दंड 0 से दिखाए गए सबसे लंबे काल तक एक ही रैखिक पैमाने पर हैं (अधिकतम 8 ग्रह)।',
                            )}
                          </p>
                        </div>
                      );
                    })()}
                  </>
                );
              })()}
            </div>
            <div className="mt-4 flex flex-wrap gap-2 border-t border-white/10 pt-3.5">
              <Link to="/compare?tab=planets" className="btn btn-on-dark btn-sm">
                <GitCompareArrows size={13} aria-hidden="true" />
                {t('Compare in Studio', 'स्टूडियो में तुलना')}
              </Link>
              <Link to="/evidence?q=space-earth-sized" className="btn btn-on-dark btn-sm">
                {t('Earth-sized investigation', 'पृथ्वी-आकार जाँच')}
                <ArrowRight size={13} aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Orbital timing + selected planets comparison */}
      <section className="grid gap-4 xl:grid-cols-12" aria-label={t('Space visual explorer', 'अंतरिक्ष दृश्य अन्वेषक')}>
        <div className="min-w-0 xl:col-span-7">
          <OrbitSimulator
            className="h-full"
            title={stageMode === 'selected' && selectedObjects.length > 0 ? t('Orbital timing — selected planets', 'कक्षीय समय — चयनित ग्रह') : t('Orbital timing — TRAPPIST-1 system', 'कक्षीय समय — TRAPPIST-1 प्रणाली')}
            planets={visualPlanets.map((p) => ({ name: p.name, period: p.period, radius: p.radius, eqTemp: p.eqTemp }))}
          />
        </div>
        <div className="min-w-0 xl:col-span-5">
          <div className="card flex h-full flex-col p-4 sm:p-5">
            <div className="mb-2 flex flex-wrap items-start justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold text-ink">
                  {selectedObjects.length > 0 ? t('Selected planets at a glance', 'चयनित ग्रह एक नज़र में') : t('TRAPPIST-1 system at a glance', 'TRAPPIST-1 प्रणाली एक नज़र में')}
                </h2>
                <p className="mt-0.5 text-xs text-ink-soft">
                  {t('Proportional radii with Earth as a reference · artistic impressions', 'पृथ्वी संदर्भ के साथ आनुपातिक त्रिज्याएँ · कलात्मक चित्रण')}
                </p>
              </div>
              <Link to="/compare?tab=planets" className="btn btn-ghost btn-sm">
                <GitCompareArrows size={13} aria-hidden="true" />
                {t('Compare', 'तुलना')}
              </Link>
            </div>
            <PlanetSizeComparison
              maxDiameter={74}
              planets={[
                ...visualPlanets.map((p) => ({ name: p.name, radius: p.radius, eqTemp: p.eqTemp })),
                { name: earth.name, radius: earthRowForStage.radius ?? null, eqTemp: earth.eqTemp, isEarth: true },
              ]}
            />
          </div>
        </div>
      </section>

      {visibleTrappist.length > 1 && selectedObjects.length > 0 ? (
        <section aria-label={t('TRAPPIST-1 orbital timing', 'TRAPPIST-1 कक्षीय समय')}>
          <OrbitSimulator
            testId="orbit-simulator-trappist"
            title={t('TRAPPIST-1 system — filtered view', 'TRAPPIST-1 प्रणाली — फ़िल्टर किया दृश्य')}
            planets={visibleTrappist.map((p) => ({ name: p.name, period: p.period, radius: p.radius, eqTemp: p.eqTemp }))}
          />
        </section>
      ) : null}

      {/* Filters */}
      <section className="card mb-5 p-4 sm:p-5" aria-label={t('Exoplanet filters', 'बाह्यग्रह फ़िल्टर')}>
        <div className="mb-3 flex flex-wrap gap-1.5">
          {QUICK_FILTERS.map((q) => (
            <button key={q.id} type="button" className="chip" onClick={() => update(q.patch)} data-testid={`quick-${q.id}`}>
              {t(q.en, q.hi)}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-6">
          <div className="col-span-2">
            <label htmlFor="space-search" className="label">
              {t('Search planet or host star', 'ग्रह या तारे का नाम खोजें')}
            </label>
            <div className="relative">
              <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-soft" aria-hidden="true" />
              <input
                id="space-search"
                type="search"
                className="input !pl-9"
                placeholder={t('e.g. TRAPPIST-1, Kepler-186', 'जैसे TRAPPIST-1, Kepler-186')}
                value={filter.search}
                onChange={(event) => update({ q: event.target.value })}
              />
            </div>
          </div>
          <div>
            <label htmlFor="space-method" className="label">
              {t('Discovery method', 'खोज विधि')}
            </label>
            <select id="space-method" className="select" value={filter.method} onChange={(event) => update({ method: event.target.value === 'all' ? null : event.target.value })}>
              <option value="all">{t('All methods', 'सभी विधियाँ')}</option>
              {methods.map((m) => (
                <option key={m.method} value={m.method}>
                  {m.method} ({formatCount(m.count)})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="space-rmin" className="label">
              {t('Radius min (R⊕)', 'त्रिज्या न्यून (R⊕)')}
            </label>
            <input id="space-rmin" type="number" inputMode="decimal" step="0.1" min="0" className="input mono" placeholder="0.8" value={filter.radiusMin ?? ''} onChange={(event) => update({ rmin: event.target.value })} />
          </div>
          <div>
            <label htmlFor="space-rmax" className="label">
              {t('Radius max (R⊕)', 'त्रिज्या अधिकतम (R⊕)')}
            </label>
            <input id="space-rmax" type="number" inputMode="decimal" step="0.1" min="0" className="input mono" placeholder="1.4" value={filter.radiusMax ?? ''} onChange={(event) => update({ rmax: event.target.value })} />
          </div>
          <div>
            <label htmlFor="space-pmin" className="label">
              {t('Period min (days)', 'काल न्यून (दिन)')}
            </label>
            <input id="space-pmin" type="number" inputMode="decimal" step="1" min="0" className="input mono" placeholder="—" value={filter.periodMin ?? ''} onChange={(event) => update({ pmin: event.target.value })} />
          </div>
          <div>
            <label htmlFor="space-pmax" className="label">
              {t('Period max (days)', 'काल अधिकतम (दिन)')}
            </label>
            <input id="space-pmax" type="number" inputMode="decimal" step="1" min="0" className="input mono" placeholder="—" value={filter.periodMax ?? ''} onChange={(event) => update({ pmax: event.target.value })} />
          </div>
          <div>
            <label htmlFor="space-tmin" className="label">
              {t('Eq. temp min (K)', 'संतुलन ताप. न्यून (K)')}
            </label>
            <input id="space-tmin" type="number" inputMode="decimal" step="10" className="input mono" placeholder="200" value={eqTempMin ?? ''} onChange={(event) => update({ tmin: event.target.value })} />
          </div>
          <div>
            <label htmlFor="space-tmax" className="label">
              {t('Eq. temp max (K)', 'संतुलन ताप. अधिकतम (K)')}
            </label>
            <input id="space-tmax" type="number" inputMode="decimal" step="10" className="input mono" placeholder="350" value={eqTempMax ?? ''} onChange={(event) => update({ tmax: event.target.value })} />
          </div>
          <div>
            <label htmlFor="space-mmin" className="label">
              {t('Mass min (M⊕)', 'द्रव्यमान न्यून (M⊕)')}
            </label>
            <input id="space-mmin" type="number" inputMode="decimal" step="1" min="0" className="input mono" placeholder="—" value={filter.massMin ?? ''} onChange={(event) => update({ mmin: event.target.value })} />
          </div>
          <div>
            <label htmlFor="space-mmax" className="label">
              {t('Mass max (M⊕)', 'द्रव्यमान अधिकतम (M⊕)')}
            </label>
            <input id="space-mmax" type="number" inputMode="decimal" step="1" min="0" className="input mono" placeholder="—" value={filter.massMax ?? ''} onChange={(event) => update({ mmax: event.target.value })} />
          </div>
          <div>
            <label htmlFor="space-ymin" className="label">
              {t('Discovered from', 'खोज वर्ष से')}
            </label>
            <input id="space-ymin" type="number" inputMode="numeric" step="1" className="input mono" placeholder="1992" value={yearMin ?? ''} onChange={(event) => update({ ymin: event.target.value })} />
          </div>
          <div>
            <label htmlFor="space-ymax" className="label">
              {t('Discovered until', 'खोज वर्ष तक')}
            </label>
            <input id="space-ymax" type="number" inputMode="numeric" step="1" className="input mono" placeholder="2026" value={yearMax ?? ''} onChange={(event) => update({ ymax: event.target.value })} />
          </div>
        </div>
        <p className="mt-3 text-xs leading-relaxed text-ink-soft">
          {t(
            'A range filter keeps only planets that have a reported value for that quantity. “Earth-sized” uses ASTRION’s working definition of 0.8–1.4 R⊕ — it is a size label only, not a claim about habitability.',
            'कोई श्रेणी फ़िल्टर केवल उन्हीं ग्रहों को रखता है जिनका उस राशि का मान उपलब्ध है। “पृथ्वी-आकार” ASTRION की 0.8–1.4 R⊕ कार्य-परिभाषा है — यह केवल आकार का लेबल है, निवास-योग्यता का दावा नहीं।',
          )}
        </p>
      </section>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<Filter size={20} aria-hidden="true" />}
          title={t('No planets match these filters', 'इन फ़िल्टरों से कोई ग्रह मेल नहीं खाता')}
          description={t(
            'Try widening a range, clearing the search, or resetting the filters. A planet with a missing value will not appear when a range filter is active for that quantity.',
            'कोई श्रेणी चौड़ी कीजिए, खोज साफ़ कीजिए, या फ़िल्टर रीसेट कीजिए। जिस राशि का फ़िल्टर सक्रिय है, उसका मान अनुपलब्ध वाला ग्रह उसमें नहीं दिखेगा।',
          )}
          action={
            <button type="button" className="btn btn-primary" onClick={resetFilters}>
              {t('Reset filters', 'फ़िल्टर रीसेट करें')}
            </button>
          }
        />
      ) : (
        <div className="space-y-5">
          {/* Summary */}
          <section aria-labelledby="space-summary" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <h2 id="space-summary" className="sr-only">
              {t('Filtered catalogue summary', 'फ़िल्टर किए कैटलॉग का सारांश')}
            </h2>
            <div className="card p-4">
              <p className="text-[0.72rem] font-semibold uppercase tracking-wide text-ink-soft">{t('Matching planets', 'मेल खाते ग्रह')}</p>
              <p className="mono mt-1.5 text-2xl font-semibold" data-testid="match-count">{formatCount(filtered.length)}</p>
              <p className="mt-1 text-xs text-ink-soft">{t(`of ${formatCount(planets.length)} in the snapshot`, `स्नैपशॉट के ${formatCount(planets.length)} में से`)}</p>
            </div>
            <div className="card p-4">
              <p className="text-[0.72rem] font-semibold uppercase tracking-wide text-ink-soft">{t('Earth-sized in selection', 'चयन में पृथ्वी-आकार')}</p>
              <p className="mono mt-1.5 text-2xl font-semibold" data-testid="earth-sized-count">{formatCount(earthSized.length)}</p>
              <p className="mt-1 text-xs text-ink-soft">{t('Radius 0.8–1.4 R⊕ · size label only', 'त्रिज्या 0.8–1.4 R⊕ · केवल आकार लेबल')}</p>
            </div>
            <div className="card p-4">
              <p className="text-[0.72rem] font-semibold uppercase tracking-wide text-ink-soft">{t('With equilibrium temperature', 'संतुलन तापमान उपलब्ध')}</p>
              <p className="mono mt-1.5 text-2xl font-semibold">{formatCount(summary.withEqTemp)}</p>
              <p className="mt-1 text-xs text-ink-soft">
                {t('Not reported', 'अनुपलब्ध')}: {formatCount(summary.missingEqTemp)} · {t('median', 'माध्यिका')} {median(eqTemps) !== null ? `${formatNumber(median(eqTemps), 0)} K` : '—'}
              </p>
            </div>
            <div className="card p-4">
              <p className="text-[0.72rem] font-semibold uppercase tracking-wide text-ink-soft">{t('Discovery years', 'खोज वर्ष')}</p>
              <p className="mono mt-1.5 text-2xl font-semibold">
                {summary.earliestYear ?? '—'}–{summary.latestYear ?? '—'}
              </p>
              <p className="mt-1 text-xs text-ink-soft">
                {topMethod ? t(`Top method: ${topMethod.method} (${formatCount(topMethod.count)})`, `शीर्ष विधि: ${topMethod.method} (${formatCount(topMethod.count)})`) : t('No method data', 'विधि डेटा नहीं')}
              </p>
            </div>
          </section>

          {/* Histogram + method chart */}
          <section className="grid gap-4 xl:grid-cols-2">
            <SimpleBarChart
              data={histogram.map((b) => ({ label: b.label, count: b.count }))}
              xKey="label"
              yKey="count"
              name={t('Planets', 'ग्रह')}
              title={
                earthSized.length > 0 && eqTempMin === null && eqTempMax === null
                  ? t('Equilibrium temperature of Earth-sized planets in view', 'दृश्य में पृथ्वी-आकार ग्रहों का संतुलन तापमान')
                  : t('Equilibrium temperature of matching planets', 'मेल खाते ग्रहों का संतुलन तापमान')
              }
              subtitle={t('Bins in kelvin (K) · archive blackbody estimates', 'केल्विन (K) में श्रेणियाँ · आर्काइव ब्लैकबॉडी अनुमान')}
              summary={t(
                `Histogram of equilibrium temperature for ${formatCount(earthSized.length > 0 && eqTempMin === null && eqTempMax === null ? earthSized.length : filtered.length)} planets. The most populated bin is ${histogram.reduce((best, b) => (b.count > best.count ? b : best), histogram[0])?.label ?? '—'} K. Earth’s blackbody reference is ${earth.eqTemp} K.`,
                `${formatCount(earthSized.length > 0 && eqTempMin === null && eqTempMax === null ? earthSized.length : filtered.length)} ग्रहों के संतुलन तापमान का हिस्टोग्राम। सबसे अधिक ग्रह ${histogram.reduce((best, b) => (b.count > best.count ? b : best), histogram[0])?.label ?? '—'} K श्रेणी में हैं। पृथ्वी का ब्लैकबॉडी संदर्भ ${earth.eqTemp} K है।`,
              )}
              filename="space-eq-temp-histogram"
              highlightKey="label"
              highlightValue="250–300"
            />
            <SimpleBarChart
              data={methods.slice(0, 8).map((m) => ({ method: m.method, count: m.count }))}
              xKey="method"
              yKey="count"
              name={t('Planets', 'ग्रह')}
              title={t('Discovery methods in the current view', 'वर्तमान दृश्य की खोज विधियाँ')}
              subtitle={t('Counts of planets by discovery method (top 8)', 'खोज विधि के अनुसार ग्रहों की गिनती (शीर्ष 8)')}
              summary={t(
                `Bar chart of discovery methods for the ${formatCount(filtered.length)} planets currently shown: ${methods.slice(0, 5).map((m) => `${m.method} ${formatCount(m.count)}`).join(', ')}. Transit surveys find large planets close to their stars more easily, so these counts reflect detectability as well as what exists.`,
                `वर्तमान में दिखाए ${formatCount(filtered.length)} ग्रहों की खोज विधियों का स्तंभ चार्ट: ${methods.slice(0, 5).map((m) => `${m.method} ${formatCount(m.count)}`).join(', ')}। ट्रांज़िट सर्वे बड़े और तारे के पास वाले ग्रहों को आसानी से ढूँढते हैं, इसलिए ये गिनतियाँ पता-लगने की आसानी और वास्तविकता दोनों दर्शाती हैं।`,
              )}
              filename="space-discovery-methods"
              horizontal
            />
          </section>

          <div className="card flex flex-wrap items-center justify-between gap-2 p-4 text-xs leading-relaxed text-ink-soft">
            <p className="flex items-start gap-1.5">
              <Info size={14} className="mt-0.5 shrink-0" aria-hidden="true" />
              <span>
                {t('Detectability matters:', 'पता-लगने की आसानी मायने रखती है:')}{' '}
                <GlossaryTerm id="detection-bias">{t('detection bias', 'खोज पक्षपात')}</GlossaryTerm>. {t('A catalogue count is not a census of all planets that exist.', 'कैटलॉग की गिनती सभी मौजूद ग्रहों की जनगणना नहीं है।')}
              </span>
            </p>
            {years.length > 0 ? (
              <p className="mono text-ink-soft">
                {t('Discoveries by year', 'वर्ष-वार खोजें')}: {years[0].year}–{years[years.length - 1].year} · {t('peak', 'शिखर')} {years.reduce((best, y) => (y.count > best.count ? y : best), years[0]).year} ({formatCount(years.reduce((best, y) => (y.count > best.count ? y : best), years[0]).count)}).
              </p>
            ) : null}
          </div>

          {/* Discovery timeline */}
          {allYears.length > 1 ? (
            <section aria-label={t('Discovery timeline', 'खोज समयरेखा')}>
              <SimpleBarChart
                data={allYears.map((y) => ({ year: String(y.year), count: y.count }))}
                xKey="year"
                yKey="count"
                name={t('Planets discovered', 'खोजे गए ग्रह')}
                title={t('Discovery timeline — confirmed exoplanets per year', 'खोज समयरेखा — प्रति वर्ष पुष्ट बाह्यग्रह')}
                subtitle={t(
                  `Full bundled snapshot · ${formatCount(planets.length)} planets · ${allYears[0].year}–${allYears[allYears.length - 1].year}`,
                  `पूरा बंडल स्नैपशॉट · ${formatCount(planets.length)} ग्रह · ${allYears[0].year}–${allYears[allYears.length - 1].year}`,
                )}
                summary={t(
                  `Bar chart of confirmed exoplanets by discovery year in the bundled NASA Exoplanet Archive snapshot. The peak year is ${allYears.reduce((best, y) => (y.count > best.count ? y : best), allYears[0]).year} with ${formatCount(allYears.reduce((best, y) => (y.count > best.count ? y : best), allYears[0]).count)} planets. Counts reflect detection capability and survey effort as well as the planets that exist. This timeline shows the static snapshot, not a live feed.`,
                  `बंडल NASA Exoplanet Archive स्नैपशॉट में खोज वर्ष के अनुसार पुष्ट बाह्यग्रहों का स्तंभ चार्ट। शिखर वर्ष ${allYears.reduce((best, y) => (y.count > best.count ? y : best), allYears[0]).year} है जिसमें ${formatCount(allYears.reduce((best, y) => (y.count > best.count ? y : best), allYears[0]).count)} ग्रह हैं। गिनतियाँ खोज क्षमता और सर्वेक्षण प्रयास तथा मौजूद ग्रहों को दर्शाती हैं। यह समयरेखा स्थिर स्नैपशॉट दिखाती है, लाइव फ़ीड नहीं।`,
                )}
                filename="space-discovery-timeline"
                color="#426DA9"
              />
            </section>
          ) : null}

          {/* Selection tray */}
          <section className="card p-4 sm:p-5" aria-labelledby="selection-heading">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <h2 id="selection-heading" className="text-sm font-semibold">
                {t('Planets selected for comparison', 'तुलना के लिए चयनित ग्रह')}{' '}
                <span className="mono text-ink-soft">
                  ({selected.length}/{MAX_SELECTED_PLANETS})
                </span>
              </h2>
              <div className="flex flex-wrap gap-1.5">
                <button type="button" className="btn btn-ghost btn-sm" onClick={resetPlanets}>
                  <RotateCcw size={13} aria-hidden="true" />
                  {t('Suggested 5', 'सुझाए 5')}
                </button>
                <Link to="/compare?tab=planets" className="btn btn-secondary btn-sm">
                  <GitCompareArrows size={13} aria-hidden="true" />
                  {t('Compare in Studio', 'स्टूडियो में तुलना करें')}
                </Link>
                <Link to="/evidence?q=space-shorter-period" className="btn btn-primary btn-sm">
                  <Orbit size={13} aria-hidden="true" />
                  {t('Run shorter-period investigation', 'कम-परिकाल जाँच चलाएँ')}
                </Link>
              </div>
            </div>
            {selected.length === 0 ? (
              <p className="text-sm text-ink-soft">
                {t('No planets selected. Use “Add to comparison” on any planet row or detail view.', 'कोई ग्रह चयनित नहीं। किसी भी ग्रह की पंक्ति या विवरण में “तुलना में जोड़ें” दबाइए।')}
              </p>
            ) : (
              <ul className="flex flex-wrap gap-2">
                {selected.map((name) => (
                  <li key={name} className="inline-flex items-center gap-1 rounded-lg bg-surface-2 px-2.5 py-1 text-xs font-semibold text-ink">
                    {name}
                    <button type="button" className="rounded p-0.5 text-ink-soft hover:bg-surface hover:text-danger" onClick={() => removePlanet(name)} aria-label={t(`Remove ${name} from comparison`, `${name} को तुलना से हटाएँ`)}>
                      <X size={13} aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Table */}
          <section className="card min-w-0 p-4 sm:p-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-semibold">
                {t('Matching planets', 'मेल खाते ग्रह')}{' '}
                <span className="font-normal text-ink-soft">
                  {t('showing', 'दिखाए जा रहे')} {formatCount(safePage * PAGE_SIZE + 1)}–{formatCount(Math.min(filtered.length, (safePage + 1) * PAGE_SIZE))} / {formatCount(filtered.length)}
                </span>
              </h2>
              <p className="text-xs text-ink-soft">{t('Select a planet name to inspect all measurements', 'सभी माप देखने के लिए ग्रह का नाम चुनिए')}</p>
            </div>
            <div className="scroll-area overflow-x-auto rounded-xl border border-line/60" tabIndex={0} role="region" aria-label={t('Exoplanet table (scrollable)', 'बाह्यग्रह तालिका (स्क्रॉल करने योग्य)')}>
              <table className="table-sci" data-testid="planet-table">
                <thead className="bg-surface-2">
                  <tr>
                    <th scope="col">{t('Planet', 'ग्रह')}</th>
                    <th scope="col">{t('Method', 'विधि')}</th>
                    <th scope="col">{t('Year', 'वर्ष')}</th>
                    <th scope="col">{t('Radius (R⊕)', 'त्रिज्या (R⊕)')}</th>
                    <th scope="col">{t('Period (days)', 'काल (दिन)')}</th>
                    <th scope="col">{t('Eq. temp (K)', 'संतुलन ताप. (K)')}</th>
                    <th scope="col">{t('Distance (pc)', 'दूरी (pc)')}</th>
                    <th scope="col" className="no-print">
                      {t('Compare', 'तुलना')}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {pageRows.map((p) => {
                    const inSelection = selected.includes(p.name);
                    return (
                      <tr key={p.name} className={classNames(p.name === detailName && 'bg-surface-2/70')}>
                        <th scope="row" className="text-left">
                          <button type="button" className="text-left font-semibold text-accent-strong underline decoration-accent/30 underline-offset-2 hover:text-accent" onClick={() => setDetailName(p.name)}>
                            {p.name}
                          </button>
                          {p.radius !== null && p.radius >= EARTH_SIZED_RANGE.min && p.radius <= EARTH_SIZED_RANGE.max ? (
                            <span className="badge ml-2 bg-success-soft !px-1.5 !py-0 text-[0.62rem] text-success-ink">0.8–1.4 R⊕</span>
                          ) : null}
                        </th>
                        <td className="max-w-[9rem] truncate" title={p.method ?? undefined}>{p.method ?? '—'}</td>
                        <td className="mono">{p.year ?? '—'}</td>
                        <td className="mono">{p.radius !== null ? formatNumber(p.radius, 2) : '—'}</td>
                        <td className="mono">{p.period !== null ? formatNumber(p.period, p.period < 100 ? 2 : 1) : '—'}</td>
                        <td className="mono">{p.eqTemp !== null ? formatNumber(p.eqTemp, 0) : '—'}</td>
                        <td className="mono">{p.distance !== null ? formatNumber(p.distance, 1) : '—'}</td>
                        <td className="no-print">
                          <button
                            type="button"
                            className={classNames('btn btn-sm', inSelection ? 'btn-secondary' : 'btn-ghost')}
                            onClick={() => togglePlanet(p.name)}
                            disabled={!inSelection && selected.length >= MAX_SELECTED_PLANETS}
                            aria-pressed={inSelection}
                            aria-label={t(inSelection ? `Remove ${p.name} from comparison` : `Add ${p.name} to comparison`, inSelection ? `${p.name} को तुलना से हटाएँ` : `${p.name} को तुलना में जोड़ें`)}
                          >
                            {inSelection ? <Check size={13} aria-hidden="true" /> : <Plus size={13} aria-hidden="true" />}
                            {inSelection ? t('Added', 'जोड़ा') : t('Add', 'जोड़ें')}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-ink-soft">
                {t('“—” means the archive does not report that value for this planet.', '“—” का अर्थ है कि आर्काइव इस ग्रह के लिए वह मान नहीं बताता।')}
              </p>
              <div className="flex items-center gap-2 no-print">
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => setPage(Math.max(0, safePage - 1))} disabled={safePage === 0} aria-label={t('Previous page', 'पिछला पृष्ठ')}>
                  <ChevronLeft size={14} aria-hidden="true" />
                  {t('Previous', 'पिछला')}
                </button>
                <span className="mono text-xs text-ink-soft" data-testid="page-indicator">
                  {safePage + 1} / {pageCount}
                </span>
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => setPage(Math.min(pageCount - 1, safePage + 1))} disabled={safePage >= pageCount - 1} aria-label={t('Next page', 'अगला पृष्ठ')}>
                  {t('Next', 'अगला')}
                  <ChevronRight size={14} aria-hidden="true" />
                </button>
              </div>
            </div>
          </section>

          {/* Reference + provenance */}
          <section className="grid gap-4 lg:grid-cols-2">
            <div className="card p-4 text-sm leading-relaxed sm:p-5">
              <h2 className="mb-2 flex items-center gap-2 text-base font-semibold">
                <Telescope size={17} className="text-accent-2" aria-hidden="true" />
                {t('Earth reference values (constants, not archive rows)', 'पृथ्वी संदर्भ मान (स्थिरांक, आर्काइव पंक्तियाँ नहीं)')}
              </h2>
              <p className="mb-3 text-xs text-ink-soft">{t('Used only for comparison in the app. They are not part of the exoplanet catalogue.', 'ऐप में केवल तुलना के लिए उपयोग होते हैं। ये बाह्यग्रह कैटलॉग का हिस्सा नहीं हैं।')}</p>
              {(() => {
                const earthRow = earthReferenceAsPlanet(earth);
                return (
                  <dl className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                    {[
                      ['Radius', `${formatNumber(earthRow.radius, 2)} R⊕`],
                      ['Mass', `${formatNumber(earthRow.mass, 2)} M⊕`],
                      ['Orbital period', `${formatNumber(earthRow.period, 3)} d`],
                      ['Insolation', `${formatNumber(earthRow.insolation, 2)} S⊕`],
                      ['Equilibrium temp', `${formatNumber(earthRow.eqTemp, 0)} K`],
                      ['Stellar temp', `${formatNumber(earthRow.stellarTemp, 0)} K`],
                    ].map(([label, value]) => (
                      <div key={label} className="card-flat p-2.5">
                        <dt className="text-[0.68rem] font-semibold uppercase tracking-wide text-ink-soft">{label}</dt>
                        <dd className="mono mt-0.5 font-semibold">{value}</dd>
                      </div>
                    ))}
                  </dl>
                );
              })()}
              <p className="mt-3 text-xs leading-relaxed text-ink-soft">
                {earth.note} {t('Earth’s equilibrium temperature is a blackbody reference (albedo ignored), not a measured surface temperature.', 'पृथ्वी का संतुलन तापमान ब्लैकबॉडी संदर्भ है (एल्बिडो अनदेखा), मापा गया सतह तापमान नहीं।')}
              </p>
              <div className="mt-3">
                <ClassificationBadge classification="not_supported" short />
                <span className="ml-2 text-xs text-ink-soft">{t('“Earth-sized ⇒ Earth-like” is not supported by radius or equilibrium temperature alone.', '“पृथ्वी-आकार ⇒ पृथ्वी-जैसा” केवल त्रिज्या या संतुलन तापमान से समर्थित नहीं है।')}</span>
              </div>
            </div>

            <div className="card-flat p-4 text-xs leading-relaxed text-ink-soft sm:p-5">
              <h2 className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-ink">
                <Star size={14} aria-hidden="true" /> {t('About this snapshot', 'इस स्नैपशॉट के बारे में')}
              </h2>
              <p>
                <strong className="text-ink">{exoplanets.source.provider}</strong> · {exoplanets.source.table} · {exoplanets.source.attribution} · {exoplanets.source.licence}.
              </p>
              <p className="mt-1.5">
                {t('Retrieved', 'प्राप्त')} {formatDateTimeUtc(exoplanets.retrieval.retrievedAt)} · {formatCount(exoplanets.planets.length)} {t('rows', 'पंक्तियाँ')}.
              </p>
              <p className="mt-1.5">
                {t(
                  `Missing values in the full snapshot — radius: ${formatCount(Object.values(exoplanets.planets).filter((p) => p.radius === null).length)}, mass: ${formatCount(Object.values(exoplanets.planets).filter((p) => p.mass === null).length)}, equilibrium temperature: ${formatCount(Object.values(exoplanets.planets).filter((p) => p.eqTemp === null).length)}.`,
                  `पूरे स्नैपशॉट में अनुपलब्ध मान — त्रिज्या: ${formatCount(Object.values(exoplanets.planets).filter((p) => p.radius === null).length)}, द्रव्यमान: ${formatCount(Object.values(exoplanets.planets).filter((p) => p.mass === null).length)}, संतुलन तापमान: ${formatCount(Object.values(exoplanets.planets).filter((p) => p.eqTemp === null).length)}।`,
                )}
              </p>
              <p className="mt-1.5">
                {t(
                  'Equilibrium temperatures are archive blackbody estimates (pl_eqt). They ignore atmospheres and albedo and are not surface temperatures. ASTRION never labels a planet habitable or Earth-like.',
                  'संतुलन तापमान आर्काइव के ब्लैकबॉडी अनुमान (pl_eqt) हैं। ये वायुमंडल और एल्बिडो को अनदेखा करते हैं और सतह के तापमान नहीं हैं। ASTRION किसी ग्रह को कभी निवास-योग्य या पृथ्वी-जैसा नहीं कहता।',
                )}
              </p>
            </div>
          </section>
        </div>
      )}

      {/* Detail modal */}
      <Modal
        open={Boolean(detail)}
        onClose={closeDetail}
        wide
        title={detail ? detail.name : ''}
        footer={
          detail ? (
            <>
              <button
                type="button"
                className={classNames('btn', selected.includes(detail.name) ? 'btn-secondary' : 'btn-primary')}
                onClick={() => togglePlanet(detail.name)}
                disabled={!selected.includes(detail.name) && selected.length >= MAX_SELECTED_PLANETS}
              >
                {selected.includes(detail.name) ? <Check size={15} aria-hidden="true" /> : <Plus size={15} aria-hidden="true" />}
                {selected.includes(detail.name) ? t('In comparison — remove', 'तुलना में है — हटाएँ') : t('Add to comparison', 'तुलना में जोड़ें')}
              </button>
              {detail.radius !== null && detail.radius >= EARTH_SIZED_RANGE.min && detail.radius <= EARTH_SIZED_RANGE.max ? (
                <Link to="/evidence?q=space-earth-sized" className="btn btn-secondary">
                  {t('Open Earth-sized investigation', 'पृथ्वी-आकार जाँच खोलें')} <ArrowRight size={14} aria-hidden="true" />
                </Link>
              ) : null}
            </>
          ) : null
        }
      >
        {detail ? <PlanetDetail planet={detail} earth={earth} /> : null}
      </Modal>
    </div>
  );
}

function PlanetDetail({ planet, earth }: { planet: Exoplanet; earth: EarthReference }) {
  const { t } = useUi();
  const massInfo = classifyMassProvenance(planet.massProvenance);
  const earthRow = earthReferenceAsPlanet(earth);
  const isEarthSized = planet.radius !== null && planet.radius >= EARTH_SIZED_RANGE.min && planet.radius <= EARTH_SIZED_RANGE.max;

  const rows: { label: string; value: string; note?: string }[] = [
    { label: t('Host star', 'मेजबान तारा'), value: planet.host ?? t('Not reported', 'अनुपलब्ध') },
    { label: t('Discovery', 'खोज'), value: planet.year !== null || planet.method ? `${planet.method ?? t('Method not reported', 'विधि अनुपलब्ध')} · ${planet.year ?? '—'}` : t('Not reported', 'अनुपलब्ध') },
    { label: t('Radius', 'त्रिज्या'), value: formatUncertainty(planet.radius, planet.radiusErrPlus, planet.radiusErrMinus, 2), note: 'R⊕' },
    { label: t('Mass', 'द्रव्यमान'), value: formatUncertainty(planet.mass, planet.massErrPlus, planet.massErrMinus, 2), note: `M⊕ · ${planet.massProvenance ?? t('provenance not reported', 'स्रोत अनुपलब्ध')}` },
    { label: t('Orbital period', 'परिक्रमा काल'), value: formatUncertainty(planet.period, planet.periodErrPlus, planet.periodErrMinus, planet.period !== null && planet.period < 100 ? 3 : 2), note: t('days', 'दिन') },
    { label: t('Distance from Earth', 'पृथ्वी से दूरी'), value: formatUncertainty(planet.distance, planet.distanceErrPlus, planet.distanceErrMinus, 1), note: planet.distance !== null ? `pc · ≈ ${formatNumber(parsecsToLightYears(planet.distance), 1)} ${t('light-years', 'प्रकाश-वर्ष')}` : 'pc' },
    { label: t('Incident stellar flux', 'आपतित तारकीय फ्लक्स'), value: formatUncertainty(planet.insolation, planet.insolationErrPlus, planet.insolationErrMinus, 2), note: 'S⊕' },
    { label: t('Equilibrium temperature', 'संतुलन तापमान'), value: formatUncertainty(planet.eqTemp, planet.eqTempErrPlus, planet.eqTempErrMinus, 1), note: 'K · blackbody estimate, not surface temperature' },
    { label: t('Host-star temperature', 'मेजबान तारे का तापमान'), value: planet.stellarTemp !== null ? `${formatNumber(planet.stellarTemp, 0)} K` : t('Not reported', 'अनुपलब्ध') },
  ];

  const comparison: { label: string; planet: number | null; earth: number | null }[] = [
    { label: t('Radius (R⊕)', 'त्रिज्या (R⊕)'), planet: planet.radius, earth: earthRow.radius ?? null },
    { label: t('Mass (M⊕)', 'द्रव्यमान (M⊕)'), planet: planet.mass, earth: earthRow.mass ?? null },
    { label: t('Period (days)', 'काल (दिन)'), planet: planet.period, earth: earthRow.period ?? null },
    { label: t('Insolation (S⊕)', 'फ्लक्स (S⊕)'), planet: planet.insolation, earth: earthRow.insolation ?? null },
    { label: t('Eq. temp (K)', 'संतुलन ताप. (K)'), planet: planet.eqTemp, earth: earthRow.eqTemp ?? null },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <PlanetVisual name={planet.name} radius={planet.radius} eqTemp={planet.eqTemp} size={58} />
        <div className="flex flex-wrap items-center gap-2">
          {isEarthSized ? <span className="badge bg-success-soft text-success-ink">{t('Earth-sized (0.8–1.4 R⊕)', 'पृथ्वी-आकार (0.8–1.4 R⊕)')}</span> : <span className="badge bg-surface-2 text-ink-soft">{t('Outside the Earth-sized range', 'पृथ्वी-आकार सीमा से बाहर')}</span>}
          <span className="badge bg-surface-2 text-ink-soft">{massInfo.label}</span>
        </div>
      </div>

      <div className="card-flat p-3">
        <h3 className="mb-1 text-sm font-semibold">{t('Proportional size next to Earth', 'पृथ्वी के साथ आनुपातिक आकार')}</h3>
        <PlanetSizeComparison
          maxDiameter={88}
          planets={[
            { name: planet.name, radius: planet.radius, eqTemp: planet.eqTemp },
            { name: earth.name, radius: earthRow.radius ?? null, eqTemp: earth.eqTemp, isEarth: true },
          ]}
        />
      </div>

      <dl className="grid gap-2.5 sm:grid-cols-2">
        {rows.map((row) => (
          <div key={row.label} className="card-flat min-w-0 p-3">
            <dt className="text-[0.7rem] font-semibold uppercase tracking-wide text-ink-soft">{row.label}</dt>
            <dd className="mono mt-1 break-words text-sm font-semibold leading-snug">{row.value}</dd>
            {row.note ? <dd className="mt-0.5 text-[0.7rem] leading-snug text-ink-soft">{row.note}</dd> : null}
          </div>
        ))}
      </dl>

      <div className="card-flat p-3">
        <h3 className="mb-2 text-sm font-semibold">{t('Compared with Earth’s reference values', 'पृथ्वी के संदर्भ मानों से तुलना')}</h3>
        <table className="table-sci">
          <thead>
            <tr>
              <th scope="col">{t('Quantity', 'राशि')}</th>
              <th scope="col">{planet.name}</th>
              <th scope="col">{t('Earth (reference)', 'पृथ्वी (संदर्भ)')}</th>
              <th scope="col">{t('Ratio', 'अनुपात')}</th>
            </tr>
          </thead>
          <tbody>
            {comparison.map((row) => (
              <tr key={row.label}>
                <th scope="row" className="text-left font-medium">{row.label}</th>
                <td className="mono">{row.planet !== null ? formatNumber(row.planet, row.planet < 10 ? 2 : 1) : '—'}</td>
                <td className="mono">{row.earth !== null ? formatNumber(row.earth, row.earth < 10 ? 2 : 1) : '—'}</td>
                <td className="mono">{row.planet !== null && row.earth !== null && row.earth !== 0 ? `${formatNumber(row.planet / row.earth, 2)}×` : '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="mt-2 text-[0.7rem] leading-relaxed text-ink-soft">
          {t(
            'Ratios are simple divisions for orientation. Uncertainties are not propagated, and a value close to Earth’s does not show that a planet is habitable.',
            'अनुपात केवल दिशा समझने के लिए साधारण भाग हैं। अनिश्चितताएँ आगे नहीं बढ़ाई गई हैं, और पृथ्वी के करीब मान यह नहीं दिखाता कि ग्रह निवास-योग्य है।',
          )}
        </p>
      </div>

      {planet.massProvenance === 'M-R relationship' ? (
        <Callout tone="warn" title={t('Mass is estimated, not measured', 'द्रव्यमान अनुमानित है, मापा नहीं')}>
          {t('The archive derives this mass from the planet’s radius using an empirical mass–radius relationship. Treat it as an estimate.', 'आर्काइव यह द्रव्यमान ग्रह की त्रिज्या से अनुभवजन्य द्रव्यमान–त्रिज्या संबंध द्वारा निकालता है। इसे अनुमान मानिए।')}
        </Callout>
      ) : null}
      {planet.massProvenance === 'Msini' ? (
        <Callout tone="info" title={t('Minimum mass (M sin i)', 'न्यूनतम द्रव्यमान (M sin i)')}>
          {t('This is a lower limit from radial-velocity measurements; the true mass may be larger.', 'यह रेडियल वेग मापों से प्राप्त निचली सीमा है; वास्तविक द्रव्यमान अधिक हो सकता है।')}
        </Callout>
      ) : null}

      {planet.host === 'TRAPPIST-1' || getTrappistPlanets([planet]).length > 0 ? (
        <Link to="/evidence?q=space-trappist-differences" className="btn btn-secondary btn-sm">
          {t('Compare all TRAPPIST-1 planets', 'सभी TRAPPIST-1 ग्रहों की तुलना करें')} <ArrowRight size={14} aria-hidden="true" />
        </Link>
      ) : null}
      <div className="flex flex-wrap gap-2">
        <Link to="/compare?tab=planets" className="btn btn-ghost btn-sm">
          <GitCompareArrows size={14} aria-hidden="true" />
          {t('Open Compare Studio', 'तुलना स्टूडियो खोलें')}
        </Link>
      </div>
    </div>
  );
}
