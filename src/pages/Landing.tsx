/** Landing page: cinematic Earth hero and data-backed editorial sections (ASTRION 2.0). */
import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  CloudSun,
  FlaskConical,
  Orbit,
  Satellite,
} from 'lucide-react';
import { usePageTitle, useUi } from '../app/hooks';
import { useDataStore } from '../app/store';
import { defaultGuidedRequestFor, runGuidedInvestigation } from '../engine/reasoning';
import { aggregateAnnual, computeTrend } from '../engine/statistics/climate';
import type { AnnualClimateRecord, EvidenceResult, Exoplanet, IssPosition, SeriesTrend } from '../types';
import { EarthVisual, type EarthMarker } from '../components/EarthVisual';
import { IssTracker } from '../components/IssTracker';
import { PlanetVisual } from '../components/spaceVisuals';
import { ClassificationBadge, Skeleton } from '../components/ui';
import { assetUrl } from '../services/data/assets';
import { formatCount, formatNumber, formatSigned } from '../utils/format';
import { localCityName } from '../engine/explanations/helpers';

/* --------------------------- Editorial climate chart --------------------- */

function ClimateSparkline({
  annual,
  trend,
  cityName,
}: {
  annual: AnnualClimateRecord[];
  trend: SeriesTrend | null;
  cityName: string;
}) {
  const { t } = useUi();
  const points = annual.filter((r): r is AnnualClimateRecord & { meanTemp: number } => r.tempComplete && r.meanTemp !== null);
  if (points.length < 2) return null;
  const values = points.map((p) => p.meanTemp);
  const minV = Math.min(...values);
  const maxV = Math.max(...values);
  const pad = Math.max(0.15, (maxV - minV) * 0.16);
  const yMin = Math.floor((minV - pad) * 10) / 10;
  const yMax = Math.ceil((maxV + pad) * 10) / 10;
  const W = 540;
  const H = 220;
  const left = 46;
  const right = 14;
  const top = 18;
  const bottom = 30;
  const x = (year: number) => left + ((year - points[0].year) / Math.max(1, points[points.length - 1].year - points[0].year)) * (W - left - right);
  const y = (v: number) => top + (1 - (v - yMin) / (yMax - yMin)) * (H - top - bottom);
  const line = points.map((p) => `${x(p.year).toFixed(1)},${y(p.meanTemp).toFixed(1)}`).join(' ');
  const area = `M ${x(points[0].year)} ${H - bottom} L ${points.map((p) => `${x(p.year).toFixed(1)} ${y(p.meanTemp).toFixed(1)}`).join(' L ')} L ${x(points[points.length - 1].year)} ${H - bottom} Z`;
  const ticks = [yMin, (yMin + yMax) / 2, yMax];
  const xTicks = [points[0].year, Math.round((points[0].year + points[points.length - 1].year) / 2), points[points.length - 1].year];
  const trendLine = trend
    ? {
        x1: x(trend.firstYear),
        y1: y(trend.intercept + trend.slopePerYear * (trend.firstYear - 0)),
        x2: x(trend.lastYear),
        y2: y(trend.intercept + trend.slopePerYear * (trend.lastYear - 0)),
      }
    : null;
  const summary = t(
    `${cityName} annual mean temperature, ${points[0].year}–${points[points.length - 1].year}: lowest ${formatNumber(minV, 1)} °C, highest ${formatNumber(maxV, 1)} °C.${trend ? ` Linear trend ${formatSigned(trend.slopePerDecade, 2)} °C per decade.` : ''}`,
    `${cityName} का वार्षिक औसत तापमान, ${points[0].year}–${points[points.length - 1].year}: न्यूनतम ${formatNumber(minV, 1)} °C, अधिकतम ${formatNumber(maxV, 1)} °C।${trend ? ` रैखिक प्रवृत्ति ${formatSigned(trend.slopePerDecade, 2)} °C प्रति दशक।` : ''}`,
  );
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label={summary}>
      <defs>
        <linearGradient id="landing-temp-fill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#234a8c" stopOpacity="0.32" />
          <stop offset="100%" stopColor="#234a8c" stopOpacity="0.02" />
        </linearGradient>
      </defs>
      {ticks.map((tick) => (
        <g key={tick}>
          <line x1={left} x2={W - right} y1={y(tick)} y2={y(tick)} stroke="#c9d4de" strokeWidth="1" strokeDasharray="3 5" />
          <text x={left - 8} y={y(tick) + 3.5} textAnchor="end" fontSize="10" fill="var(--color-ink-soft)" fontFamily="IBM Plex Mono, monospace">
            {formatNumber(tick, 1)}°
          </text>
        </g>
      ))}
      {xTicks.map((yr) => (
        <text key={yr} x={x(yr)} y={H - 9} textAnchor="middle" fontSize="10" fill="var(--color-ink-soft)" fontFamily="IBM Plex Mono, monospace">
          {yr}
        </text>
      ))}
      <path d={area} fill="url(#landing-temp-fill)" />
      <polyline points={line} fill="none" stroke="var(--color-accent)" strokeWidth="2.2" strokeLinejoin="round" strokeLinecap="round" />
      {trendLine ? <line {...trendLine} stroke="#5b84c4" strokeWidth="1.8" strokeDasharray="6 5" /> : null}
      <circle cx={x(points[points.length - 1].year)} cy={y(points[points.length - 1].meanTemp)} r="4" fill="var(--color-surface)" stroke="var(--color-accent)" strokeWidth="2.4" />
      <text
        x={x(points[points.length - 1].year) - 8}
        y={y(points[points.length - 1].meanTemp) - 10}
        textAnchor="end"
        fontSize="10.5"
        fontWeight="600"
        fill="var(--color-ink)"
        fontFamily="IBM Plex Mono, monospace"
      >
        {formatNumber(points[points.length - 1].meanTemp, 1)} °C
      </text>
    </svg>
  );
}

/* ------------------------------- Landing page ----------------------------- */

const CLAIM_IDS = ['climate-temperature-trend', 'climate-baseline-anomaly', 'space-earth-sized'] as const;

export default function LandingPage() {
  const { t, language, level } = useUi();
  const navigate = useNavigate();
  const climate = useDataStore((s) => s.climate);
  const exoplanets = useDataStore((s) => s.exoplanets);
  const climateStatus = useDataStore((s) => s.climateStatus);
  const exoplanetStatus = useDataStore((s) => s.exoplanetStatus);
  const ensureClimate = useDataStore((s) => s.ensureClimate);
  const ensureExoplanets = useDataStore((s) => s.ensureExoplanets);
  const [activeClaim, setActiveClaim] = useState<(typeof CLAIM_IDS)[number]>('climate-temperature-trend');
  const [issPosition, setIssPosition] = useState<IssPosition | null>(null);

  usePageTitle(t('ASTRION — Earth & Space Observatory', 'ASTRION — पृथ्वी और अंतरिक्ष वेधशाला'));

  useEffect(() => {
    void ensureClimate();
    void ensureExoplanets();
  }, [ensureClimate, ensureExoplanets]);

  const markers: EarthMarker[] = useMemo(
    () =>
      climate
        ? climate.cities.map((c) => ({
            id: c.id,
            name: localCityName(c.id, c.name, language),
            lat: c.latitude,
            lon: c.longitude,
          }))
        : [],
    [climate, language],
  );

  const city = climate?.cities.find((c) => c.id === 'jamshedpur') ?? climate?.cities[0] ?? null;
  const cityName = city ? localCityName(city.id, city.name, language) : t('Jamshedpur', 'जमशेदपुर');

  const climateEditorial = useMemo(() => {
    if (!climate || !city) return null;
    const first = Number(climate.dates[0].slice(0, 4));
    const last = Number(climate.dates[climate.dates.length - 1].slice(0, 4));
    const annual = aggregateAnnual(city, climate.dates, first, last);
    const trend = computeTrend(annual, 'meanTemp');
    const latest = annual[annual.length - 1] ?? null;
    return { annual, trend, first, last, latest };
  }, [climate, city]);

  const planetEditorial = useMemo(() => {
    if (!exoplanets) return null;
    const planets = exoplanets.planets;
    const earthSized = planets.filter((p) => p.radius !== null && p.radius >= 0.8 && p.radius <= 1.4).length;
    const trappist = planets
      .filter((p) => p.host === 'TRAPPIST-1')
      .slice()
      .sort((a, b) => (a.period ?? Number.POSITIVE_INFINITY) - (b.period ?? Number.POSITIVE_INFINITY));
    const withRadius = planets.filter((p) => p.radius !== null && p.eqTemp !== null).length;
    return { total: planets.length, earthSized, trappist, withRadius, earth: exoplanets.earthReference };
  }, [exoplanets]);

  const claims = useMemo(() => {
    if (climateStatus !== 'ready' || exoplanetStatus !== 'ready') return null;
    const datasets = { climate, exoplanets };
    const out: Record<(typeof CLAIM_IDS)[number], EvidenceResult | null> = {
      'climate-temperature-trend': null,
      'climate-baseline-anomaly': null,
      'space-earth-sized': null,
    };
    for (const id of CLAIM_IDS) {
      const run = runGuidedInvestigation(defaultGuidedRequestFor(id), datasets, language, level);
      out[id] = run.ok ? run.result : null;
    }
    return out;
  }, [climate, exoplanets, climateStatus, exoplanetStatus, language, level]);

  const claimCopy: Record<(typeof CLAIM_IDS)[number], { claim: string; question: string }> = {
    'climate-temperature-trend': {
      claim: t(`${cityName} is getting warmer.`, `${cityName} गर्म हो रहा है।`),
      question: t('Is my city getting warmer?', 'क्या मेरा शहर गर्म हो रहा है?'),
    },
    'climate-baseline-anomaly': {
      claim: t('Recent years are warmer than the 1991–2020 baseline.', 'हाल के वर्ष 1991–2020 आधार से अधिक गर्म हैं।'),
      question: t('Does the baseline change the result?', 'क्या आधार बदलने से परिणाम बदलता है?'),
    },
    'space-earth-sized': {
      claim: t('Earth-sized planets must be Earth-like.', 'पृथ्वी-आकार के ग्रह अनिवार्यतः पृथ्वी-जैसे होते हैं।'),
      question: t('Does Earth-sized mean Earth-like?', 'क्या पृथ्वी-आकार का अर्थ पृथ्वी-जैसा है?'),
    },
  };

  const activeResult = claims ? claims[activeClaim] : null;
  const loading = !climate || !exoplanets;

  const scrollToGuidedTour = () => {
    document.getElementById('explore-earth')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const trappistPlanets: { name: string; radius: number | null; eqTemp: number | null; period: number | null; isEarth?: boolean }[] = planetEditorial
    ? [
        ...planetEditorial.trappist.map((p: Exoplanet) => ({
          name: p.name,
          radius: p.radius,
          eqTemp: p.eqTemp,
          period: p.period,
        })),
        { name: t('Earth', 'पृथ्वी'), radius: planetEditorial.earth.radius, eqTemp: planetEditorial.earth.eqTemp, period: planetEditorial.earth.period, isEarth: true },
      ]
    : [];
  const maxRadius = trappistPlanets.reduce((m, p) => Math.max(m, p.radius ?? 0), 1);

  return (
    <div className="landing page-enter">
      {/* ----------------------------- Hero scene ----------------------------- */}
      <section className="relative isolate flex min-h-[92svh] flex-col justify-between overflow-hidden bg-cosmos text-cosmos-ink" aria-labelledby="hero-heading">
        {/* Deep space field */}
        <div className="pointer-events-none absolute inset-0 -z-10" aria-hidden="true">
          <div className="absolute inset-0 bg-[radial-gradient(1200px_720px_at_78%_38%,rgba(52,102,184,0.34),transparent_62%),radial-gradient(760px_520px_at_8%_88%,rgba(33,60,114,0.32),transparent_64%),linear-gradient(160deg,#040910_0%,#060c14_46%,#08131f_100%)]" />
          <div className="starfield absolute inset-0" />
          <div className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-b from-transparent to-[#060c14]" />
        </div>

        <div className="mx-auto grid w-full max-w-[92rem] flex-1 items-center gap-4 px-5 pb-6 pt-24 sm:px-8 lg:grid-cols-[minmax(0,0.92fr)_minmax(0,1.08fr)] lg:gap-0 lg:px-12 lg:pt-20">
          {/* Copy */}
          <div className="relative z-10 max-w-[36rem]">
            <p className="mb-5 inline-flex items-center gap-2 text-[0.7rem] font-semibold uppercase tracking-[0.2em] text-cosmos-soft">
              <span className="h-1.5 w-1.5 rounded-full bg-glow" aria-hidden="true" />
              {t('Earth & Space Observatory', 'पृथ्वी और अंतरिक्ष वेधशाला')}
            </p>
            <h1 id="hero-heading" className="h-hero text-white">
              {t('One Earth.', 'एक पृथ्वी।')}
              <span className="mt-1 block text-[#c3d8ff]">{t('Thousands of worlds.', 'हज़ारों दुनियाँ।')}</span>
            </h1>
            <p className="mt-5 max-w-[30rem] text-base leading-relaxed text-white/72 sm:text-[1.08rem]">
              {t(
                'Explore our changing climate and distant planets through real scientific data.',
                'वास्तविक वैज्ञानिक डेटा के माध्यम से अपनी बदलती जलवायु और दूर के ग्रहों का अन्वेषण कीजिए।',
              )}
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link to="/evidence?q=climate-temperature-trend" className="btn btn-glow !min-h-11 !px-5" data-testid="cta-guided-demo">
                {t('Start exploring', 'अन्वेषण शुरू करें')}
                <ArrowRight size={17} aria-hidden="true" />
              </Link>
              <button type="button" className="btn btn-on-dark !min-h-11 !px-5" onClick={scrollToGuidedTour}>
                {t('Take a guided tour', 'निर्देशित यात्रा करें')}
                <ArrowDown size={16} aria-hidden="true" />
              </button>
            </div>
            <p className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-white/52">
              <span className="inline-flex items-center gap-1.5">
                <CloudSun size={14} aria-hidden="true" className="text-glow" />
                {t('ERA5 climate · 1991–2025', 'ERA5 जलवायु · 1991–2025')}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Orbit size={14} aria-hidden="true" className="text-space-blue" />
                {t('NASA Exoplanet Archive', 'NASA Exoplanet Archive')}
              </span>
            </p>
          </div>

          {/* Interactive Earth */}
          <div className="relative min-w-0">
            <div className="relative mx-auto w-[min(84vw,21rem)] sm:w-[min(68vw,29rem)] lg:w-[min(100%,38rem,68vh)]">
              <div className="pointer-events-none absolute inset-[8%] rounded-full bg-[radial-gradient(circle_at_42%_40%,rgba(74,140,214,0.28),transparent_62%)] blur-2xl" aria-hidden="true" />
              <EarthVisual
                markers={markers}
                onSelect={(id) => navigate(`/climate?city=${id}`)}
                paused={false}
                satellite={issPosition ? { lat: issPosition.latitude, lon: issPosition.longitude, label: 'ISS' } : null}
                label={t(
                  'Interactive illustrative 3D Earth built from NASA Blue Marble and Earth at Night imagery, centred on India. Drag or use the arrow keys to turn the globe; pinch or use the buttons to zoom, reset and toggle approximate live day/night. Select a city marker to open that city in the Climate Lab.',
                  'NASA Blue Marble और Earth at Night चित्रों से बना इंटरैक्टिव उदाहरणात्मक 3D पृथ्वी ग्लोब, भारत पर केंद्रित। घुमाने के लिए खींचें या तीर कुंजियाँ दबाएँ; ज़ूम, रीसेट और अनुमानित लाइव दिन/रात के लिए पिंच करें या बटन उपयोग करें। शहर का चिह्न चुनकर उसे क्लाइमेट लैब में खोलिए।',
                )}
              />
              {/* Annotation 1 — one city marker callout */}
              <div className="pointer-events-none absolute left-[4%] top-[14%] hidden max-w-[11.5rem] rounded-xl border border-white/12 bg-[#08111d]/70 px-3 py-2 text-[0.68rem] leading-snug text-white/78 backdrop-blur-md sm:block">
                <p className="font-semibold text-white">{cityName}</p>
                <p className="mono mt-0.5 text-[0.62rem] text-glow">
                  {city ? `${formatNumber(city.latitude, 2)}°N · ${formatNumber(city.longitude, 2)}°E` : '—'}
                </p>
              </div>
              {/* Annotation 2 — imagery label (bottom-left corner, clear of the zoom controls) */}
              <p className="pointer-events-none absolute bottom-0 left-[2%] hidden max-w-[12.5rem] text-left text-[0.62rem] leading-relaxed text-white/45 sm:block">
                {t(
                  'Illustrative NASA Blue Marble and Earth at Night globe. City markers use real coordinates; lighting and atmosphere are illustrative.',
                  'उदाहरणात्मक NASA Blue Marble और Earth at Night ग्लोब। शहर चिह्न वास्तविक निर्देशांकों पर; प्रकाश और वायुमंडल उदाहरणात्मक हैं।',
                )}
              </p>
            </div>
          </div>
        </div>

        {/* Unboxed dynamic data strip */}
        <div className="relative z-10 border-t border-white/10">
          <dl className="mx-auto flex w-full max-w-[92rem] flex-wrap items-stretch px-5 sm:px-8 lg:px-12">
            {[
              {
                value: climate ? formatCount(climate.cities.length) : '—',
                label: t('Indian cities tracked', 'भारतीय शहर शामिल'),
                sub: t('daily gridded reanalysis', 'दैनिक ग्रिड्ड पुनर्विश्लेषण'),
              },
              {
                value: climate ? `${climate.retrieval.period.completeYears}` : '—',
                label: t('years of climate records', 'वर्षों के जलवायु रिकॉर्ड'),
                sub: climate ? `${formatCount(climate.dates.length)} days per city · ${climate.retrieval.period.start.slice(0, 4)}–${climate.retrieval.period.end.slice(0, 4)}` : '',
              },
              {
                value: exoplanets ? formatCount(exoplanets.planets.length) : '—',
                label: t('confirmed exoplanets', 'पुष्ट बाह्यग्रह'),
                sub: t('NASA Exoplanet Archive snapshot', 'NASA Exoplanet Archive स्नैपशॉट'),
              },
            ].map((stat, index) => (
              <div
                key={stat.label}
                className={`min-w-0 flex-1 basis-48 py-4 sm:py-5 ${index > 0 ? 'sm:border-l sm:border-white/10 sm:pl-6 lg:pl-9' : ''}`}
              >
                <dd className="display-number text-2xl font-semibold text-white sm:text-3xl">{stat.value}</dd>
                <dt className="mt-1 text-[0.76rem] font-medium text-white/75">{stat.label}</dt>
                <dd className="mt-0.5 truncate text-[0.66rem] text-white/42">{stat.sub}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {/* ------------------------- Our changing Earth -------------------------- */}
      <section id="explore-earth" aria-labelledby="earth-editorial-heading" className="scroll-mt-4 bg-canvas py-16 sm:py-24">
        <div className="mx-auto grid max-w-[82rem] items-center gap-10 px-5 sm:px-8 lg:grid-cols-[minmax(0,1.12fr)_minmax(0,0.88fr)] lg:gap-14">
          <div className="min-w-0">
            <figure className="card overflow-hidden p-3 sm:p-4">
              {/* Satellite imagery crop */}
              <div className="relative aspect-[16/8] overflow-hidden rounded-xl bg-[#0a1b2e]">
                <div
                  className="absolute inset-0"
                  style={{
                    backgroundImage: `url(${assetUrl('earth/earth-blue-marble.jpg')})`,
                    backgroundSize: '210% 105%',
                    backgroundPosition: '69% 42%',
                  }}
                  role="img"
                  aria-label={t(
                    'Satellite imagery of the Indian subcontinent and surrounding seas from NASA Blue Marble.',
                    'NASA Blue Marble से भारतीय उपमहाद्वीप और आसपास के समुद्रों का उपग्रह चित्र।',
                  )}
                />
                <div className="absolute inset-0 bg-[linear-gradient(180deg,transparent_55%,rgba(4,10,18,0.72)_100%)]" aria-hidden="true" />
                <figcaption className="absolute bottom-3 left-3 rounded-lg bg-[#060c14]/65 px-2.5 py-1.5 text-[0.64rem] font-medium text-white/80 backdrop-blur-sm">
                  {t('Satellite imagery · NASA Blue Marble (illustrative backdrop)', 'उपग्रह चित्र · NASA Blue Marble (उदाहरणात्मक पृष्ठभूमि)')}
                </figcaption>
                <div className="absolute right-3 top-3 flex items-center gap-1.5 rounded-lg bg-[#eef2f6]/92 px-2.5 py-1.5 text-[0.66rem] font-semibold text-[#142331]">
                  <CloudSun size={13} aria-hidden="true" className="text-accent" />
                  {cityName}
                </div>
              </div>

              {/* Real computed chart */}
              <div className="px-2 pb-1 pt-4">
                <div className="flex flex-wrap items-end justify-between gap-2">
                  <div>
                    <p className="sci-label">{t('Annual mean temperature', 'वार्षिक औसत तापमान')}</p>
                    <p className="mt-0.5 text-sm font-semibold text-ink">
                      {cityName} · {climateEditorial ? `${climateEditorial.first}–${climateEditorial.last}` : '1991–2025'}
                    </p>
                  </div>
                  {climateEditorial?.trend ? (
                    <p className="text-right text-xs text-ink-soft">
                      <span className="mono text-base font-semibold text-accent-strong">
                        {formatSigned(climateEditorial.trend.slopePerDecade, 2)} °C
                      </span>{' '}
                      {t('per decade', 'प्रति दशक')}
                    </p>
                  ) : null}
                </div>
                <div className="mt-2 min-w-0">
                  {climateEditorial ? (
                    <ClimateSparkline annual={climateEditorial.annual} trend={climateEditorial.trend} cityName={cityName} />
                  ) : (
                    <Skeleton className="h-48 w-full" />
                  )}
                </div>
                <div className="mt-1 flex flex-wrap items-center justify-between gap-2 text-[0.66rem] text-ink-soft">
                  <span className="inline-flex items-center gap-3">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-0.5 w-4 rounded bg-accent" aria-hidden="true" />
                      {t('Annual mean', 'वार्षिक औसत')}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-0.5 w-4 rounded border-t-2 border-dashed border-accent-2" aria-hidden="true" />
                      {t('Least-squares trend', 'न्यूनतम वर्ग प्रवृत्ति')}
                    </span>
                  </span>
                  <span>{t('Computed from the bundled daily snapshot', 'बंडल दैनिक स्नैपशॉट से गणना')}</span>
                </div>
              </div>
            </figure>
          </div>

          <div className="min-w-0">
            <p className="sci-label mb-3">{t('Climate · India', 'जलवायु · भारत')}</p>
            <h2 id="earth-editorial-heading" className="h-section text-ink">
              {t('Our changing Earth', 'हमारी बदलती पृथ्वी')}
            </h2>
            <p className="mt-4 text-[0.98rem] leading-relaxed text-ink-soft">
              {t(
                'Thirty-five years of daily ERA5 reanalysis across eight Indian cities. Look for the trend yourself — and see exactly which years, thresholds and uncertainties sit behind the answer.',
                'आठ भारतीय शहरों में पैंतीस वर्षों का दैनिक ERA5 पुनर्विश्लेषण। प्रवृत्ति स्वयं देखिए — और जानिए कि उत्तर के पीछे कौन से वर्ष, सीमाएँ और अनिश्चितताएँ हैं।',
              )}
            </p>
            {climateEditorial && city ? (
              <dl className="mt-7 grid grid-cols-2 gap-x-5 gap-y-5">
                <div>
                  <dt className="sci-label">{t('Trend per decade', 'प्रति दशक प्रवृत्ति')}</dt>
                  <dd className="metric-md mt-1 text-ink">{climateEditorial.trend ? `${formatSigned(climateEditorial.trend.slopePerDecade, 2)} °C` : '—'}</dd>
                </div>
                <div>
                  <dt className="sci-label">{t('Latest complete year', 'नवीनतम पूर्ण वर्ष')}</dt>
                  <dd className="metric-md mt-1 text-ink">
                    {climateEditorial.latest?.meanTemp != null ? `${formatNumber(climateEditorial.latest.meanTemp, 1)} °C` : '—'}
                    <span className="ml-1.5 font-sans text-xs font-medium text-ink-soft">{climateEditorial.latest?.year}</span>
                  </dd>
                </div>
                <div>
                  <dt className="sci-label">{t('Annual rainfall · 2025', 'वार्षिक वर्षा · 2025')}</dt>
                  <dd className="metric-md mt-1 text-ink">
                    {climateEditorial.latest?.precipTotal != null ? `${formatNumber(climateEditorial.latest.precipTotal, 1)} mm` : '—'}
                  </dd>
                </div>
                <div>
                  <dt className="sci-label">{t('Daily records per city', 'प्रति शहर दैनिक रिकॉर्ड')}</dt>
                  <dd className="metric-md mt-1 text-ink">{climate ? formatCount(climate.dates.length) : '—'}</dd>
                </div>
              </dl>
            ) : (
              <div className="mt-6 grid grid-cols-2 gap-4">
                <Skeleton className="h-14 w-full" />
                <Skeleton className="h-14 w-full" />
              </div>
            )}
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/climate" className="btn btn-primary">
                <CloudSun size={16} aria-hidden="true" />
                {t('Open Climate Lab', 'क्लाइमेट लैब खोलें')}
              </Link>
              <Link to="/evidence?q=climate-temperature-trend" className="btn btn-secondary">
                <FlaskConical size={16} aria-hidden="true" />
                {t('Test the warming claim', 'गर्माहट का दावा जाँचिए')}
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* ---------------------- Beyond our solar system ------------------------ */}
      <section className="astro-scene cosmos" aria-labelledby="space-editorial-heading">
        <div className="mx-auto max-w-[82rem] px-5 py-16 sm:px-8 sm:py-24">
          <div className="grid items-center gap-10 lg:grid-cols-[minmax(0,0.86fr)_minmax(0,1.14fr)] lg:gap-14">
            <div className="min-w-0">
              <p className="sci-label sci-label-dark mb-3">{t('Exoplanets · NASA archive', 'बाह्यग्रह · NASA आर्काइव')}</p>
              <h2 id="space-editorial-heading" className="h-section text-white">
                {t('Beyond our solar system', 'हमारे सौरमंडल से परे')}
              </h2>
              <p className="mt-4 max-w-xl text-[0.98rem] leading-relaxed text-cosmos-soft">
                {t(
                  'Thousands of confirmed worlds, measured in radius, orbital period and equilibrium temperature. Compare them with Earth — and notice how often “Earth-sized” is all we can actually say.',
                  'हज़ारों पुष्ट दुनियाँ, त्रिज्या, कक्षीय अवधि और संतुलन तापमान में मापी गई। उन्हें पृथ्वी से तुलना कीजिए — और देखिए कि कितनी बार हम केवल “पृथ्वी-आकार” ही कह सकते हैं।',
                )}
              </p>
              <dl className="mt-7 grid grid-cols-2 gap-x-5 gap-y-5 sm:grid-cols-3">
                <div>
                  <dt className="sci-label sci-label-dark">{t('Confirmed planets', 'पुष्ट ग्रह')}</dt>
                  <dd className="metric-md mt-1 text-white">{planetEditorial ? formatCount(planetEditorial.total) : '—'}</dd>
                </div>
                <div>
                  <dt className="sci-label sci-label-dark">{t('Earth-sized (0.8–1.4 R⊕)', 'पृथ्वी-आकार (0.8–1.4 R⊕)')}</dt>
                  <dd className="metric-md mt-1 text-white">{planetEditorial ? formatCount(planetEditorial.earthSized) : '—'}</dd>
                </div>
                <div>
                  <dt className="sci-label sci-label-dark">{t('TRAPPIST-1 worlds', 'TRAPPIST-1 दुनियाँ')}</dt>
                  <dd className="metric-md mt-1 text-white">{planetEditorial ? formatCount(planetEditorial.trappist.length) : '—'}</dd>
                </div>
              </dl>
              <p className="mt-5 max-w-lg text-xs leading-relaxed text-cosmos-soft/75">
                {t(
                  'Earth-sized is ASTRION’s working definition (0.8–1.4 Earth radii); radius alone does not tell us about an atmosphere, surface or habitability.',
                  'पृथ्वी-आकार ASTRION की कार्यशील परिभाषा है (0.8–1.4 पृथ्वी त्रिज्या); केवल त्रिज्या से वायुमंडल, सतह या रहने योग्यता का पता नहीं चलता।',
                )}
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <Link to="/space" className="btn btn-glow">
                  <Orbit size={16} aria-hidden="true" />
                  {t('Open Space Lab', 'स्पेस लैब खोलें')}
                </Link>
                <Link to="/evidence?q=space-earth-sized" className="btn btn-on-dark">
                  {t('Does Earth-sized mean Earth-like?', 'क्या पृथ्वी-आकार का अर्थ पृथ्वी-जैसा है?')}
                  <ArrowUpRight size={15} aria-hidden="true" />
                </Link>
              </div>
            </div>

            {/* Panoramic proportional comparison */}
            <div className="min-w-0">
              <div className="glass-dark rounded-2xl p-4 sm:p-5">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-white">{t('TRAPPIST-1 system vs Earth', 'TRAPPIST-1 प्रणाली बनाम पृथ्वी')}</p>
                  <p className="text-[0.66rem] text-cosmos-soft">
                    {t('TRAPPIST-1 planets: NASA Exoplanet Archive PSCompPars', 'TRAPPIST-1 ग्रह: NASA Exoplanet Archive PSCompPars')}
                  </p>
                </div>
                {planetEditorial ? (
                  <>
                    <div className="scroll-area flex items-end gap-5 overflow-x-auto pb-2 pt-3" role="list" aria-label={t('Proportional size comparison of TRAPPIST-1 planets and Earth', 'TRAPPIST-1 ग्रहों और पृथ्वी की आनुपातिक आकार तुलना')}>
                      {trappistPlanets.map((planet) => {
                        const diameter = planet.radius ? Math.max(20, (planet.radius / maxRadius) * 96) : 38;
                        return (
                          <div key={planet.name} role="listitem" className="flex w-[4.6rem] shrink-0 flex-col items-center gap-2 text-center">
                            <div className="flex h-[6.5rem] items-end justify-center">
                              {planet.radius !== null ? (
                                <PlanetVisual name={planet.name} radius={planet.radius} eqTemp={planet.eqTemp} size={diameter} earth={planet.isEarth} />
                              ) : (
                                <span className="mb-4 flex h-9 w-9 items-center justify-center rounded-full border border-dashed border-white/40 text-xs text-cosmos-soft">—</span>
                              )}
                            </div>
                            <div className="min-w-0">
                              <p className="truncate text-[0.7rem] font-semibold text-white" title={planet.name}>
                                {planet.name.replace('TRAPPIST-1 ', '')}
                              </p>
                              <p className="mono text-[0.62rem] text-glow">{planet.radius !== null ? `${formatNumber(planet.radius, 2)} R⊕` : '—'}</p>
                              <p className="mono mt-0.5 text-[0.58rem] text-cosmos-soft">
                                {planet.period !== null ? `${formatNumber(planet.period, planet.period < 10 ? 2 : 1)} d` : '—'}
                              </p>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                    <p className="mt-3 border-t border-white/10 pt-3 text-[0.66rem] leading-relaxed text-cosmos-soft">
                      {t(
                        'Circle diameters are proportional to reported radius in Earth radii (R⊕). Surfaces are procedural artistic impressions, not photographs.',
                        'वृत्तों के व्यास बताई गई त्रिज्या (पृथ्वी त्रिज्या, R⊕) के समानुपाती हैं। सतहें प्रक्रियात्मक कलात्मक चित्रण हैं, फ़ोटो नहीं।',
                      )}
                    </p>
                  </>
                ) : (
                  <div className="flex items-end gap-5 py-4">
                    {[52, 62, 48, 70, 58, 66, 50, 72].map((h, i) => (
                      <div key={i} className="skeleton rounded-full" style={{ width: h, height: h }} />
                    ))}
                  </div>
                )}
              </div>

              {/* Optional live low-Earth-orbit context */}
              <div className="mt-4">
                <div className="mb-2 flex items-center gap-2 text-[0.68rem] font-semibold uppercase tracking-[0.09em] text-cosmos-soft">
                  <Satellite size={13} aria-hidden="true" className="text-space-blue" />
                  {t('Low Earth orbit · optional', 'निम्न पृथ्वी कक्षा · वैकल्पिक')}
                </div>
                <IssTracker compact testIdPrefix="landing-iss" onPosition={setIssPosition} />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ------------------------- Think like a scientist ---------------------- */}
      <section aria-labelledby="method-editorial-heading" className="bg-canvas py-16 sm:py-24">
        <div className="mx-auto max-w-[82rem] px-5 sm:px-8">
          <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
            <div className="max-w-2xl">
              <p className="sci-label mb-3">{t('Evidence, not assertion', 'दावा नहीं, साक्ष्य')}</p>
              <h2 id="method-editorial-heading" className="h-section text-ink">
                {t('Think like a scientist', 'वैज्ञानिक की तरह सोचिए')}
              </h2>
              <p className="mt-3 text-[0.96rem] leading-relaxed text-ink-soft">
                {t(
                  'Pick a claim. See the computed evidence, the classification rule it meets, and what the data cannot tell you.',
                  'कोई दावा चुनिए। गणना किया गया साक्ष्य, वह वर्गीकरण नियम जिस पर वह खरा उतरता है, और वह जो डेटा नहीं बता सकता — सब देखिए।',
                )}
              </p>
            </div>
            <Link to="/evidence" className="btn btn-secondary">
              <FlaskConical size={16} aria-hidden="true" />
              {t('Open Evidence Engine', 'साक्ष्य इंजन खोलें')}
            </Link>
          </div>

          {/* Claim selector */}
          <div className="mb-5 flex flex-wrap gap-2" role="tablist" aria-label={t('Choose a scientific claim', 'वैज्ञानिक दावा चुनिए')}>
            {CLAIM_IDS.map((id) => {
              const selected = activeClaim === id;
              return (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  aria-controls="claim-panel"
                  onClick={() => setActiveClaim(id)}
                  className={`rounded-xl px-4 py-2.5 text-left text-sm font-semibold transition-all duration-150 ${
                    selected ? 'bg-surface-2 text-accent-strong shadow-[var(--shadow-neu-inset)]' : 'bg-surface text-ink-soft shadow-[var(--shadow-neu-sm)] hover:text-ink'
                  }`}
                >
                  “{claimCopy[id].claim}”
                </button>
              );
            })}
          </div>

          <div id="claim-panel" role="tabpanel" className="card overflow-hidden">
            <div className="grid gap-0 lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1.25fr)_auto_minmax(0,1fr)]">
              {/* Claim */}
              <div className="min-w-0 p-5 sm:p-6">
                <p className="sci-label text-accent-2">{t('01 · Claim', '01 · दावा')}</p>
                <p className="mt-3 text-lg font-semibold leading-snug text-ink">“{claimCopy[activeClaim].claim}”</p>
                <p className="mt-2 text-xs leading-relaxed text-ink-soft">{claimCopy[activeClaim].question}</p>
                {activeResult ? (
                  <p className="mt-4 rounded-xl bg-surface-2 px-3 py-2 text-[0.72rem] leading-relaxed text-ink-soft shadow-[var(--shadow-neu-inset)]">
                    {t('Dataset', 'डेटासेट')}: <span className="font-medium text-ink">{activeResult.datasetName}</span>
                    <br />
                    {activeResult.periodLabel}
                  </p>
                ) : null}
              </div>

              <div className="hidden items-center justify-center border-x border-line/45 px-2 text-line lg:flex" aria-hidden="true">
                <ArrowRight size={18} />
              </div>

              {/* Evidence */}
              <div className="min-w-0 border-t border-line/45 p-5 sm:p-6 lg:border-t-0">
                <div className="flex items-center justify-between gap-2">
                  <p className="sci-label text-accent-2">{t('02 · Evidence', '02 · साक्ष्य')}</p>
                  {activeResult ? <ClassificationBadge classification={activeResult.conclusion.classification} short /> : null}
                </div>
                {activeResult ? (
                  <dl className="mt-3 space-y-2">
                    {activeResult.findings.slice(0, 4).map((finding) => (
                      <div key={finding.label} className="flex items-baseline justify-between gap-3 border-b border-line/40 pb-2 last:border-0">
                        <dt className="text-xs leading-snug text-ink-soft">{finding.label}</dt>
                        <dd className="mono shrink-0 text-sm font-semibold text-ink">{finding.value}</dd>
                      </div>
                    ))}
                  </dl>
                ) : claims ? (
                  <p className="mt-3 text-sm text-ink-soft">{t('No computed result is available for this claim.', 'इस दावे के लिए कोई गणना परिणाम उपलब्ध नहीं है।')}</p>
                ) : (
                  <div className="mt-4 space-y-2.5">
                    <Skeleton className="h-4 w-full" />
                    <Skeleton className="h-4 w-5/6" />
                    <Skeleton className="h-4 w-4/6" />
                    <Skeleton className="h-4 w-3/4" />
                  </div>
                )}
              </div>

              <div className="hidden items-center justify-center border-x border-line/45 px-2 text-line lg:flex" aria-hidden="true">
                <ArrowRight size={18} />
              </div>

              {/* Conclusion */}
              <div className="min-w-0 border-t border-line/45 bg-surface-2/55 p-5 sm:p-6 lg:border-t-0">
                <p className="sci-label text-accent-2">{t('03 · Conclusion', '03 · निष्कर्ष')}</p>
                {activeResult ? (
                  <>
                    <p className="mt-3 text-sm leading-relaxed text-ink">{activeResult.conclusion.statement}</p>
                    <p className="mt-3 text-[0.7rem] leading-relaxed text-ink-soft">
                      {t('Limits stay visible in the full investigation.', 'सीमाएँ पूरी जाँच में दृश्य रहती हैं।')}
                    </p>
                    <Link
                      to={`/evidence?q=${activeClaim}`}
                      className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-accent-strong hover:underline"
                    >
                      {t('Open full investigation', 'पूरी जाँच खोलिए')}
                      <ArrowRight size={15} aria-hidden="true" />
                    </Link>
                  </>
                ) : claims ? (
                  <p className="mt-3 text-sm text-ink-soft">{t('See the full investigation for details.', 'विवरण के लिए पूरी जाँच देखिए।')}</p>
                ) : (
                  <div className="mt-4 space-y-2.5">
                    <Skeleton className="h-4 w-full" />
                    <Skeleton className="h-4 w-5/6" />
                    <Skeleton className="h-8 w-36" />
                  </div>
                )}
              </div>
            </div>
          </div>

          {loading ? (
            <p className="mt-3 text-xs text-ink-soft" role="status">
              {t('Loading the bundled science snapshots…', 'बंडल किए गए विज्ञान स्नैपशॉट लोड हो रहे हैं…')}
            </p>
          ) : null}
        </div>
      </section>
    </div>
  );
}
