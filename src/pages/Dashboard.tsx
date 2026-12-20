/** Dashboard: asymmetric mission-control overview of climate, planets and saved work. */
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  Compass,
  Database,
  FlaskConical,
  GitCompareArrows,
  History,
  NotebookPen,
  Orbit,
  Trash2,
} from 'lucide-react';
import { usePageTitle, useUi } from '../app/hooks';
import { useActivity, useDataStore, useInvestigations } from '../app/store';
import { MISSIONS } from '../data/missions';
import { aggregateAnnual, computeAnomalies, computeTrend } from '../engine/statistics/climate';
import { mean } from '../engine/statistics/core';
import { defaultGuidedRequestFor, runGuidedInvestigation } from '../engine/reasoning';
import type { AnnualClimateRecord, Exoplanet } from '../types';
import { AnnualTemperatureChart } from '../components/charts';
import { WeatherPanel } from '../components/weather';
import { PlanetVisual } from '../components/spaceVisuals';
import { ClassificationBadge, EmptyState, Skeleton } from '../components/ui';
import { formatCount, formatDateTimeUtc, formatNumber, formatSigned } from '../utils/format';
import { localCityName } from '../engine/explanations/helpers';

/* ------------------------- Climate stripes explorer ---------------------- */

function stripeColour(anomaly: number, maxAbs: number): string {
  const f = Math.min(1, Math.abs(anomaly) / Math.max(0.05, maxAbs));
  if (anomaly >= 0) {
    const light = 78 - f * 38;
    return `hsl(${12 + (1 - f) * 24} 58% ${light}%)`;
  }
  const light = 74 - f * 34;
  return `hsl(${210 + (1 - f) * 12} 46% ${light}%)`;
}

function ClimateStripesExplorer({
  annual,
  cityName,
  baselineStart,
  baselineEnd,
}: {
  annual: AnnualClimateRecord[];
  cityName: string;
  baselineStart: number;
  baselineEnd: number;
}) {
  const { t } = useUi();
  const result = useMemo(() => computeAnomalies(annual, 'meanTemp', baselineStart, baselineEnd), [annual, baselineStart, baselineEnd]);
  const [selectedYear, setSelectedYear] = useState<number | null>(null);
  const points = result.points;
  if (points.length === 0) {
    return <p className="text-sm text-ink-soft">{t('No complete years are available for this city.', 'इस शहर के लिए कोई पूर्ण वर्ष उपलब्ध नहीं है।')}</p>;
  }
  const maxAbs = Math.max(...points.map((p) => Math.abs(p.anomaly)), 0.1);
  const selected = points.find((p) => p.year === selectedYear) ?? points[points.length - 1];
  const latest = points[points.length - 1];
  const warmest = points.reduce((a, b) => (b.anomaly > a.anomaly ? b : a), points[0]);
  const coolest = points.reduce((a, b) => (b.anomaly < a.anomaly ? b : a), points[0]);

  return (
    <div className="min-w-0">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="sci-label">{t('Climate stripes', 'जलवायु पट्टियाँ')}</p>
          <p className="mt-0.5 text-sm text-ink-soft">
            {t('Annual mean temperature anomaly vs ', 'वार्षिक औसत तापमान विसंगति बनाम ')}
            <span className="font-semibold text-ink">
              {baselineStart}–{baselineEnd}
            </span>{' '}
            {t('baseline', 'आधार')}
          </p>
        </div>
        <div className="text-right">
          <p className="mono text-2xl font-semibold text-ink">
            {formatSigned(selected.anomaly, 2)} <span className="text-sm font-medium text-ink-soft">°C</span>
          </p>
          <p className="text-xs text-ink-soft">
            {selected.year} · {cityName}
          </p>
        </div>
      </div>

      <div className="climate-stripes mt-4" role="group" aria-label={t('Annual temperature anomalies by year. Use arrow keys or click a year.', 'वर्ष के अनुसार वार्षिक तापमान विसंगतियाँ। तीर कुंजियों से या वर्ष पर क्लिक करें।')}>
        {points.map((point) => {
          const active = point.year === selected.year;
          return (
            <button
              key={point.year}
              type="button"
              className="h-full min-w-0 flex-1 border-0 p-0 transition-[transform,filter] duration-150 hover:z-10 hover:scale-y-110 focus-visible:z-10"
              style={{ background: stripeColour(point.anomaly, maxAbs), outline: active ? '2px solid #142331' : undefined, outlineOffset: active ? '1px' : undefined }}
              aria-label={t(`${point.year}: ${formatSigned(point.anomaly, 2)} °C anomaly`, `${point.year}: ${formatSigned(point.anomaly, 2)} °C विसंगति`)}
              aria-pressed={active}
              title={`${point.year} · ${formatSigned(point.anomaly, 2)} °C`}
              onClick={() => setSelectedYear(point.year)}
            />
          );
        })}
      </div>

      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[0.68rem] text-ink-soft">
        <div className="flex items-center gap-2">
          <span>{t('Cooler', 'ठंडा')}</span>
          <span className="flex h-2.5 w-24 overflow-hidden rounded-full" aria-hidden="true">
            {[0.9, 0.6, 0.3, 0.1, 0.1, 0.3, 0.6, 0.9].map((v, i) => (
              <span key={i} className="flex-1" style={{ background: stripeColour(i < 4 ? -v : v, 1) }} />
            ))}
          </span>
          <span>{t('Warmer', 'गर्म')}</span>
        </div>
        <span className="mono">
          {points[0].year}–{latest.year}
        </span>
      </div>

      <dl className="mt-4 grid grid-cols-3 gap-2.5">
        {[
          { label: t('Warmest anomaly', 'सबसे अधिक गर्म विसंगति'), value: `${formatSigned(warmest.anomaly, 2)} °C`, hint: String(warmest.year) },
          { label: t('Coolest anomaly', 'सबसे अधिक ठंडी विसंगति'), value: `${formatSigned(coolest.anomaly, 2)} °C`, hint: String(coolest.year) },
          { label: t('Latest complete year', 'नवीनतम पूर्ण वर्ष'), value: `${formatSigned(latest.anomaly, 2)} °C`, hint: String(latest.year) },
        ].map((item) => (
          <div key={item.label} className="inset-field min-w-0 px-3 py-2">
            <dt className="text-[0.62rem] font-semibold uppercase leading-tight tracking-wide text-ink-soft">{item.label}</dt>
            <dd className="mono mt-0.5 text-sm font-semibold text-ink">{item.value}</dd>
            <dd className="mono text-[0.64rem] text-ink-soft">{item.hint}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

/* --------------------------------- Page ---------------------------------- */

export default function DashboardPage() {
  const { t, language, level } = useUi();
  const climate = useDataStore((s) => s.climate);
  const exoplanets = useDataStore((s) => s.exoplanets);
  const ensureClimate = useDataStore((s) => s.ensureClimate);
  const ensureExoplanets = useDataStore((s) => s.ensureExoplanets);
  const climateStatus = useDataStore((s) => s.climateStatus);
  const exoplanetStatus = useDataStore((s) => s.exoplanetStatus);
  const recents = useActivity((s) => s.recents);
  const clearRecents = useActivity((s) => s.clearRecents);
  const missions = useActivity((s) => s.missions);
  const saved = useInvestigations((s) => s.items);

  const [cityId, setCityId] = useState('jamshedpur');

  usePageTitle(t('Dashboard', 'डैशबोर्ड'));

  useEffect(() => {
    void ensureClimate();
    void ensureExoplanets();
  }, [ensureClimate, ensureExoplanets]);

  const loading = climateStatus !== 'ready' || exoplanetStatus !== 'ready';
  const completedMissions = MISSIONS.filter((m) => missions[m.id]?.completed).length;
  const startedMissions = MISSIONS.filter((m) => missions[m.id] && !missions[m.id].completed).length;

  const city = climate?.cities.find((c) => c.id === cityId) ?? climate?.cities[0] ?? null;
  const cityName = city ? localCityName(city.id, city.name, language) : '';

  const weatherCity = useMemo(
    () =>
      city
        ? { id: city.id, name: localCityName(city.id, city.name, language), state: city.state, latitude: city.latitude, longitude: city.longitude }
        : null,
    [city, language],
  );

  const annual = useMemo(() => {
    if (!climate || !city) return [];
    const first = Number(climate.dates[0].slice(0, 4));
    const last = Number(climate.dates[climate.dates.length - 1].slice(0, 4));
    return aggregateAnnual(city, climate.dates, first, last);
  }, [climate, city]);

  const trend = useMemo(() => (annual.length > 0 ? computeTrend(annual, 'meanTemp') : null), [annual]);

  const citySummary = useMemo(() => {
    if (!city || annual.length === 0) return null;
    const latest = annual[annual.length - 1];
    const completeTemps = annual.filter((r) => r.tempComplete && r.meanTemp !== null).map((r) => r.meanTemp as number);
    return {
      meanTemp: mean(completeTemps),
      latest,
      warmest: annual.reduce((a, b) => ((b.meanTemp ?? -Infinity) > (a.meanTemp ?? -Infinity) ? b : a), annual[0]),
    };
  }, [annual, city]);

  const earthFinding = useMemo(() => {
    if (climateStatus !== 'ready' || exoplanetStatus !== 'ready') return null;
    const outcome = runGuidedInvestigation(defaultGuidedRequestFor('space-earth-sized'), { climate, exoplanets }, language, level);
    return outcome.ok ? outcome.result : null;
  }, [climate, exoplanets, climateStatus, exoplanetStatus, language, level]);

  const coverage = useMemo(() => {
    if (!climate || !exoplanets) return null;
    const planets = exoplanets.planets;
    const earthSized = planets.filter((p) => p.radius !== null && p.radius >= 0.8 && p.radius <= 1.4).length;
    const withEqTemp = planets.filter((p) => p.eqTemp !== null).length;
    const missingRadius = planets.filter((p) => p.radius === null).length;
    const trappist = planets
      .filter((p) => p.host === 'TRAPPIST-1')
      .slice()
      .sort((a, b) => (a.period ?? Infinity) - (b.period ?? Infinity));
    const earthSizedWithEq = planets.filter((p) => p.radius !== null && p.radius >= 0.8 && p.radius <= 1.4 && p.eqTemp !== null).length;
    return {
      earthSized,
      earthSizedWithEq,
      withEqTemp,
      missingRadius,
      methods: Object.keys(exoplanets.retrieval.methods).length,
      completeYears: climate.retrieval.period.completeYears,
      days: climate.dates.length,
      cities: climate.cities.length,
      trappist,
      earth: exoplanets.earthReference,
    };
  }, [climate, exoplanets]);

  const nextMission = useMemo(() => {
    const inProgress = MISSIONS.find((m) => missions[m.id] && !missions[m.id].completed);
    if (inProgress) return { mission: inProgress, started: true };
    const next = MISSIONS.find((m) => !missions[m.id]?.completed) ?? MISSIONS[0];
    return { mission: next, started: Boolean(missions[next.id]) };
  }, [missions]);

  return (
    <div className="page-enter">
      {/* Compact header */}
      <header className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <p className="sci-label mb-1">{t('Workspace', 'कार्यक्षेत्र')}</p>
          <h1 className="h-page text-ink">{t('Dashboard', 'डैशबोर्ड')}</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2 no-print">
          <Link to="/evidence" className="btn btn-primary btn-sm">
            <FlaskConical size={15} aria-hidden="true" />
            {t('Evidence Engine', 'साक्ष्य इंजन')}
          </Link>
          <Link to="/compare" className="btn btn-secondary btn-sm">
            <GitCompareArrows size={15} aria-hidden="true" />
            {t('Compare Studio', 'तुलना स्टूडियो')}
          </Link>
        </div>
      </header>

      {/* Row 1: 8-col featured visualization + 4-col conditions & selected city */}
      <section className="mb-5 grid gap-4 xl:grid-cols-12" aria-label={t('Featured climate visualization and current conditions', 'चयनित जलवायु दृश्य और वर्तमान स्थिति')}>
        <div className="min-w-0 space-y-4 xl:col-span-8">
        <div className="card min-w-0 p-4 sm:p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="sci-label flex items-center gap-1.5">
                <span className="h-1.5 w-1.5 rounded-full bg-accent" aria-hidden="true" />
                {t('Featured visualization', 'चयनित दृश्य')}
              </p>
              <h2 className="mt-0.5 text-base font-semibold text-ink sm:text-lg">
                {t('35 years of Indian climate in stripes', 'भारतीय जलवायु के 35 वर्ष, पट्टियों में')}
              </h2>
            </div>
            <div className="flex max-w-full flex-wrap items-center gap-1" role="group" aria-label={t('Select city', 'शहर चुनिए')}>
              {climate?.cities.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  className={`chip !min-h-7 !px-2.5 !text-[0.7rem] ${c.id === city?.id ? 'chip-active' : ''}`}
                  aria-pressed={c.id === city?.id}
                  onClick={() => setCityId(c.id)}
                >
                  {localCityName(c.id, c.name, language)}
                </button>
              ))}
            </div>
          </div>
          {loading || !city || annual.length === 0 ? (
            <div className="space-y-3">
              <Skeleton className="h-4 w-48" />
              <Skeleton className="h-14 w-full" />
              <Skeleton className="h-20 w-full" />
            </div>
          ) : (
            <ClimateStripesExplorer annual={annual} cityName={cityName} baselineStart={1991} baselineEnd={2020} />
          )}
          {!loading && climate && exoplanets ? (
            <p className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-line/50 pt-3 text-[0.68rem] text-ink-soft">
              <span className="inline-flex items-center gap-1.5">
                <Database size={12} aria-hidden="true" />
                {formatCount(coverage?.days ?? climate.dates.length)} {t('daily records per city', 'दैनिक रिकॉर्ड प्रति शहर')}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Orbit size={12} aria-hidden="true" />
                {formatCount(exoplanets.planets.length)} {t('confirmed exoplanets', 'पुष्ट बाह्यग्रह')}
              </span>
              <Link to="/climate" className="ml-auto inline-flex items-center gap-1 font-semibold text-accent-strong hover:underline">
                {t('Explore in Climate Lab', 'क्लाइमेट लैब में देखिए')}
                <ArrowRight size={12} aria-hidden="true" />
              </Link>
            </p>
          ) : null}
        </div>

        {/* Selected city summary sits with the stripes it describes */}
        <div className="card min-w-0 p-4 sm:p-5">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div className="min-w-0">
              <h2 className="sci-label">{t('Selected city', 'चयनित शहर')}</h2>
              <p className="mt-0.5 text-base font-semibold text-ink">
                {cityName}
                {city ? <span className="ml-1.5 text-xs font-medium text-ink-soft">{city.state}</span> : null}
              </p>
            </div>
            <Link to={`/climate?city=${city?.id ?? 'jamshedpur'}`} className="text-[0.72rem] font-semibold text-accent-strong hover:underline">
              {t('Open in Climate Lab', 'क्लाइमेट लैब में खोलें')} →
            </Link>
          </div>
          {citySummary ? (
            <dl className="mt-3 grid grid-cols-3 gap-2 sm:gap-3">
              <div className="inset-field min-w-0 px-3 py-2">
                <dt className="text-[0.62rem] font-semibold uppercase tracking-wide text-ink-soft">{t('Mean temperature', 'औसत तापमान')}</dt>
                <dd className="mono mt-0.5 text-sm font-semibold text-ink">{formatNumber(citySummary.meanTemp, 1)} °C</dd>
              </div>
              <div className="inset-field min-w-0 px-3 py-2">
                <dt className="text-[0.62rem] font-semibold uppercase tracking-wide text-ink-soft">{t('Trend', 'प्रवृत्ति')}</dt>
                <dd className="mono mt-0.5 text-sm font-semibold text-ink">
                  {trend ? `${formatSigned(trend.slopePerDecade, 2)}` : '—'} <span className="text-[0.66rem] font-medium text-ink-soft">°C / {t('decade', 'दशक')}</span>
                </dd>
              </div>
              <div className="inset-field min-w-0 px-3 py-2">
                <dt className="text-[0.62rem] font-semibold uppercase tracking-wide text-ink-soft">{t('Rain 2025', 'वर्षा 2025')}</dt>
                <dd className="mono mt-0.5 text-sm font-semibold text-ink">
                  {citySummary.latest.precipTotal !== null ? `${formatNumber(citySummary.latest.precipTotal, 0)} mm` : '—'}
                </dd>
              </div>
            </dl>
          ) : (
            <Skeleton className="mt-3 h-12 w-full" />
          )}
          <p className="mt-2.5 text-[0.66rem] leading-relaxed text-ink-soft">
            {t('Daily ERA5 snapshot · ', 'दैनिक ERA5 स्नैपशॉट · ')}
            {climate ? `${climate.retrieval.period.start} – ${climate.retrieval.period.end}` : '1991–2025'}
          </p>
        </div>
        </div>

        <div className="min-w-0 xl:col-span-4">
          {loading ? (
            <div className="card space-y-3 p-5">
              <Skeleton className="h-4 w-32" />
              <Skeleton className="h-10 w-40" />
              <Skeleton className="h-3 w-full" />
              <Skeleton className="h-16 w-full" />
            </div>
          ) : (
            <WeatherPanel city={weatherCity} compact showNote={false} className="h-full" testIdPrefix="dashboard-weather" />
          )}
        </div>
      </section>

      {/* Row 2: 7-col historical chart + 5-col featured exoplanet comparison */}
      <section className="mb-5 grid gap-4 xl:grid-cols-12" aria-label={t('Historical climate chart and exoplanet comparison', 'ऐतिहासिक जलवायु चार्ट और बाह्यग्रह तुलना')}>
        <div className="min-w-0 xl:col-span-7">
          {loading || !city ? (
            <div className="card space-y-3 p-5">
              <Skeleton className="h-4 w-48" />
              <Skeleton className="h-56 w-full" />
              <Skeleton className="h-3 w-2/3" />
            </div>
          ) : (
            <AnnualTemperatureChart records={annual} cityName={cityName} />
          )}
        </div>

        <div className="card flex min-w-0 flex-col gap-3 p-4 sm:p-5 xl:col-span-5">
          <div className="flex items-center justify-between gap-2">
            <p className="sci-label flex items-center gap-1.5">
              <Orbit size={13} aria-hidden="true" />
              {t('Featured exoplanet comparison', 'चयनित बाह्यग्रह तुलना')}
            </p>
            {earthFinding ? <ClassificationBadge classification={earthFinding.conclusion.classification} short /> : null}
          </div>

          {loading || !coverage || !earthFinding ? (
            <div className="space-y-2.5">
              <Skeleton className="h-5 w-4/5" />
              <Skeleton className="h-20 w-full" />
              <Skeleton className="h-3 w-full" />
            </div>
          ) : (
            <>
              {/* Real proportional comparison: TRAPPIST-1 planets vs Earth */}
              <div className="rounded-xl bg-cosmos-surface p-3 text-cosmos-ink">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[0.68rem] font-semibold text-cosmos-ink">{t('Radius vs Earth', 'पृथ्वी से त्रिज्या तुलना')}</p>
                  <span className="text-[0.62rem] text-cosmos-soft">TRAPPIST-1</span>
                </div>
                <div className="mt-2 flex items-end justify-between gap-1.5 sm:gap-2.5" role="img" aria-label={t('TRAPPIST-1 planets and Earth drawn in proportion to their reported radii', 'TRAPPIST-1 ग्रह और पृथ्वी उनकी बताई गई त्रिज्याओं के अनुपात में')}>
                  {[...coverage.trappist.slice(0, 7).map((p: Exoplanet) => ({ name: p.name, radius: p.radius, eqTemp: p.eqTemp, isEarth: false })), { name: 'Earth', radius: coverage.earth.radius, eqTemp: coverage.earth.eqTemp, isEarth: true }].map((planet) => {
                    const diameter = planet.radius ? Math.max(16, Math.min(58, planet.radius * 46)) : 22;
                    return (
                      <div key={planet.name} className="flex min-w-0 flex-1 flex-col items-center gap-1.5">
                        <div className="flex h-[3.7rem] items-end justify-center">
                          <PlanetVisual name={planet.name} radius={planet.radius} eqTemp={planet.eqTemp} size={diameter} earth={planet.isEarth} />
                        </div>
                        <span className="max-w-full truncate text-[0.58rem] text-cosmos-soft" title={planet.name}>
                          {planet.name.replace('TRAPPIST-1 ', '')}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              <h2 className="text-[0.95rem] font-semibold leading-snug text-ink">{earthFinding.question}</h2>
              <p className="text-sm leading-relaxed text-ink-soft">{earthFinding.conclusion.statement}</p>
              <dl className="grid grid-cols-3 gap-2">
                <div className="inset-field min-w-0 px-2.5 py-2">
                  <dt className="text-[0.6rem] font-semibold uppercase leading-tight tracking-wide text-ink-soft">{t('Earth-sized', 'पृथ्वी-आकार')}</dt>
                  <dd className="mono mt-0.5 text-sm font-semibold text-ink">{formatCount(coverage.earthSized)}</dd>
                </div>
                <div className="inset-field min-w-0 px-2.5 py-2">
                  <dt className="text-[0.6rem] font-semibold uppercase leading-tight tracking-wide text-ink-soft">{t('With eq. temp', 'संतुलन ताप. सहित')}</dt>
                  <dd className="mono mt-0.5 text-sm font-semibold text-ink">{formatCount(coverage.earthSizedWithEq)}</dd>
                </div>
                <div className="inset-field min-w-0 px-2.5 py-2">
                  <dt className="text-[0.6rem] font-semibold uppercase leading-tight tracking-wide text-ink-soft">{t('Earth-sized def.', 'पृथ्वी-आकार परिभाषा')}</dt>
                  <dd className="mono mt-0.5 text-xs font-semibold text-ink">0.8–1.4 R⊕</dd>
                </div>
              </dl>
              <p className="text-[0.66rem] leading-relaxed text-ink-soft">
                {t(
                  'Procedural artistic impressions, not photographs. Circle sizes scale with reported radius; missing values stay missing.',
                  'प्रक्रियात्मक कलात्मक चित्रण, फ़ोटो नहीं। वृत्त आकार बताई गई त्रिज्या के अनुपात में; अनुपलब्ध मान अनुपलब्ध रहते हैं।',
                )}
              </p>
              <div className="mt-auto flex flex-wrap gap-2 pt-1">
                <Link to="/evidence?q=space-earth-sized" className="btn btn-primary btn-sm">
                  <FlaskConical size={13} aria-hidden="true" />
                  {t('Open full evidence', 'पूरा साक्ष्य खोलें')}
                </Link>
                <Link to="/space" className="btn btn-ghost btn-sm">
                  {t('Space Lab', 'स्पेस लैब')}
                </Link>
              </div>
            </>
          )}
        </div>
      </section>

      {/* Row 3: recents, continue mission, saved findings */}
      <section className="grid gap-4 xl:grid-cols-12" aria-label={t('Your workspace activity', 'आपके कार्यक्षेत्र की गतिविधि')}>
        {/* Recents 4 cols */}
        <div className="min-w-0 xl:col-span-4">
          <div className="mb-2 flex items-center justify-between gap-2">
            <h2 className="sci-label flex items-center gap-1.5">
              <History size={13} aria-hidden="true" />
              {t('Recent activity', 'हाल की गतिविधि')}
            </h2>
            {recents.length > 0 ? (
              <button type="button" className="btn btn-ghost btn-sm" onClick={clearRecents}>
                <Trash2 size={13} aria-hidden="true" />
                {t('Clear', 'साफ़ करें')}
              </button>
            ) : null}
          </div>
          {recents.length === 0 ? (
            <EmptyState
              icon={<History size={20} aria-hidden="true" />}
              title={t('Nothing here yet', 'अभी यहाँ कुछ नहीं है')}
              description={t('Pages you explore appear here.', 'आप जो पृष्ठ देखेंगे वे यहाँ दिखेंगे।')}
            />
          ) : (
            <ul className="card divide-y divide-line/60 overflow-hidden p-0">
              {recents.slice(0, 6).map((item) => (
                <li key={item.id}>
                  <Link to={item.route} className="flex items-center gap-3 px-4 py-2.5 text-sm transition-colors hover:bg-surface-2/60">
                    <span className="badge shrink-0 bg-surface-2 text-ink-soft">
                      {item.kind === 'climate' ? t('Climate', 'जलवायु') : item.kind === 'space' ? t('Space', 'अंतरिक्ष') : item.kind === 'dataset' ? t('Dataset', 'डेटासेट') : t('Evidence', 'साक्ष्य')}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium text-ink">{item.title}</span>
                      <span className="block text-[0.68rem] text-ink-soft">{formatDateTimeUtc(item.viewedAt)}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Continue mission 4 cols */}
        <div className="flex min-w-0 flex-col xl:col-span-4">
          <div className="mb-2 flex items-center justify-between gap-2">
            <h2 className="sci-label flex items-center gap-1.5">
              <Compass size={13} aria-hidden="true" />
              {t('Continue a mission', 'मिशन जारी रखें')}
            </h2>
            <Link to="/missions" className="text-[0.7rem] font-medium text-accent-strong underline underline-offset-2">
              {t('All missions', 'सभी मिशन')}
            </Link>
          </div>
          <div className="card flex flex-1 flex-col p-4">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="sci-label">{nextMission.started ? t('In progress', 'प्रगति में') : t('Up next', 'अगला')}</p>
                <h3 className="mt-1 text-base font-semibold leading-snug text-ink">
                  {language === 'hi' ? nextMission.mission.titleHi : nextMission.mission.title}
                </h3>
              </div>
              <span className="badge shrink-0 bg-surface-2 text-ink-soft">
                {nextMission.mission.minutes} {t('min', 'मिनट')}
              </span>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-ink-soft">
              {language === 'hi' ? nextMission.mission.subtitleHi : nextMission.mission.subtitle}
            </p>
            {missions[nextMission.mission.id]?.answer ? (
              <p className="mt-2 line-clamp-2 rounded-lg bg-surface-2 px-3 py-2 text-xs text-ink-soft shadow-[var(--shadow-neu-inset)]">
                {missions[nextMission.mission.id].answer}
              </p>
            ) : null}
            <div className="mt-auto pt-4">
              <div className="mb-3 flex items-baseline justify-between gap-2">
                <p className="text-xs font-semibold text-ink">
                  {completedMissions} / {MISSIONS.length} {t('completed', 'पूर्ण')}
                </p>
                <span className="text-[0.68rem] text-ink-soft">{t(`${startedMissions} in progress`, `${startedMissions} प्रगति में`)}</span>
              </div>
              <div className="progress-track h-2 w-full overflow-hidden rounded-full bg-surface-2" role="progressbar" aria-valuemin={0} aria-valuemax={MISSIONS.length} aria-valuenow={completedMissions} aria-label={t('Missions completed', 'पूर्ण मिशन')}>
                <div className="h-full rounded-full bg-accent transition-[width]" style={{ width: `${(completedMissions / MISSIONS.length) * 100}%` }} />
              </div>
              <Link to={`/missions?m=${nextMission.mission.id}`} className="btn btn-primary btn-sm mt-3 w-full justify-between">
                {nextMission.started ? t('Continue mission', 'मिशन जारी रखें') : t('Start mission', 'मिशन शुरू करें')}
                <ArrowRight size={14} aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>

        {/* Saved findings 4 cols */}
        <div className="flex min-w-0 flex-col xl:col-span-4">
          <div className="mb-2 flex items-center justify-between gap-2">
            <h2 className="sci-label flex items-center gap-1.5">
              <NotebookPen size={13} aria-hidden="true" />
              {t('Saved findings', 'सहेजे निष्कर्ष')}
            </h2>
            <Link to="/investigations" className="text-[0.7rem] font-medium text-accent-strong underline underline-offset-2">
              {t('Open all', 'सभी खोलें')}
            </Link>
          </div>
          {saved.length === 0 ? (
            <div className="card-flat flex flex-1 flex-col justify-between gap-3 p-4 text-sm text-ink-soft">
              <p>{t('No saved investigations yet. Run a guided question and save the report to keep it here.', 'अभी कोई जाँच सहेजी नहीं गई। निर्देशित प्रश्न चलाकर रिपोर्ट सहेजिए।')}</p>
              <Link to="/evidence" className="btn btn-secondary btn-sm self-start">
                <FlaskConical size={13} aria-hidden="true" />
                {t('Run an investigation', 'जाँच चलाइए')}
              </Link>
            </div>
          ) : (
            <ul className="card divide-y divide-line/60 p-0">
              {saved.slice(0, 5).map((item) => (
                <li key={item.id}>
                  <Link to="/investigations" className="block px-4 py-2.5 text-sm hover:bg-surface-2/60">
                    <span className="block truncate font-medium text-ink">{item.title}</span>
                    <span className="block truncate text-xs text-ink-soft">{item.question}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}

          {/* Quick links under saved */}
          <div className="mt-3 flex flex-wrap gap-2">
            {[
              { to: '/compare', icon: GitCompareArrows, en: 'Compare', hi: 'तुलना' },
              { to: '/learn', icon: BookOpen, en: 'Glossary', hi: 'शब्दावली' },
              { to: '/datasets', icon: Database, en: 'Datasets', hi: 'डेटासेट' },
            ].map((action) => {
              const Icon = action.icon;
              return (
                <Link key={action.to} to={action.to} className="btn btn-ghost btn-sm">
                  <Icon size={13} aria-hidden="true" />
                  {t(action.en, action.hi)}
                </Link>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}
