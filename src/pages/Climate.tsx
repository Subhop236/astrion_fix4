/** Climate Lab — explore daily ERA5 records for eight Indian cities from the bundled snapshot. */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  CloudRain,
  CloudSun,
  Download,
  Droplets,
  Flame,
  Info,
  RefreshCw,
  Snowflake,
  Thermometer,
  TrendingUp,
  WifiOff,
} from 'lucide-react';
import type { CityRangeData, ClimateVariable, DataOrigin } from '../types';
import { readIntParam, usePageTitle, useUi } from '../app/hooks';
import { useActivity, useDataStore } from '../app/store';
import { useNasaLiveStore } from '../app/store/nasaLive';
import {
  RAINY_DAY_MM,
  aggregateAnnual,
  aggregateMonthlyByYear,
  aggregateMonthlyCycle,
  aggregateSeasonal,
  computeAnomalies,
  computeTrend,
  findExtremes,
  missingSummary,
  sliceCityRange,
  type MonthlyHeatCell,
} from '../engine/statistics/climate';
import { mean } from '../engine/statistics/core';
import { fetchOpenMeteoRange, rangeDataToCityDaily } from '../services/data/openMeteoClient';
import {
  AnnualSeriesChart,
  MonthlyCycleChart,
  SeasonalRainfallChart,
  TrendLineChart,
} from '../components/charts';
import type { AnnualSeriesVariable } from '../components/charts';
import { CitySelect, YearSelect } from '../components/controls';
import { GlossaryTerm } from '../components/glossary';
import { EarthVisual, type EarthMarker } from '../components/EarthVisual';
import { WeatherPanel } from '../components/weather';
import { NasaLiveFeed } from '../components/NasaLiveFeed';
import { Callout, ErrorState, LoadingBlock, PageHeader } from '../components/ui';
import { downloadText } from '../utils/download';
import {
  classNames,
  formatDateTimeUtc,
  formatIsoDate,
  formatNumber,
  formatSigned,
  slugify,
} from '../utils/format';
import { localCityName } from '../engine/explanations/helpers';

const VARIABLE_OPTIONS: Record<ClimateVariable, { en: string; hi: string; unit: string; annualKey: AnnualSeriesVariable }> = {
  tmean: { en: 'Mean temperature', hi: 'औसत तापमान', unit: '°C', annualKey: 'meanTemp' },
  tmax: { en: 'Mean daily maximum', hi: 'औसत दैनिक अधिकतम', unit: '°C', annualKey: 'meanTempMax' },
  tmin: { en: 'Mean daily minimum', hi: 'औसत दैनिक न्यूनतम', unit: '°C', annualKey: 'meanTempMin' },
  precip: { en: 'Rainfall total', hi: 'वर्षा कुल', unit: 'mm', annualKey: 'precipTotal' },
};

/* --------------------------- Supporting visuals --------------------------- */

function stripeColour(anomaly: number, maxAbs: number): string {
  const f = Math.min(1, Math.abs(anomaly) / Math.max(0.05, maxAbs));
  if (anomaly >= 0) {
    const light = 78 - f * 38;
    return `hsl(${12 + (1 - f) * 24} 58% ${light}%)`;
  }
  const light = 74 - f * 34;
  return `hsl(${210 + (1 - f) * 12} 46% ${light}%)`;
}

function ClimateStripes({
  points,
  baselineStart,
  baselineEnd,
}: {
  points: { year: number; anomaly: number }[];
  baselineStart: number;
  baselineEnd: number;
}) {
  const { t } = useUi();
  if (points.length === 0) return null;
  const maxAbs = Math.max(...points.map((p) => Math.abs(p.anomaly)), 0.1);
  return (
    <div className="min-w-0">
      <div className="mb-1.5 flex flex-wrap items-baseline justify-between gap-2">
        <p className="sci-label">
          {t('Climate stripes', 'जलवायु पट्टियाँ')} · {points[0].year}–{points[points.length - 1].year}
        </p>
        <p className="text-[0.68rem] text-ink-soft">
          {t('Temperature anomaly vs', 'तापमान विसंगति बनाम')} <span className="mono font-semibold text-ink">{baselineStart}–{baselineEnd}</span>{' '}
          {t('baseline', 'आधार')}
        </p>
      </div>
      <div
        className="climate-stripes"
        role="img"
        aria-label={t(
          `Annual mean temperature anomalies for ${points[0].year}–${points[points.length - 1].year} relative to the ${baselineStart}–${baselineEnd} baseline. Blue stripes are cooler and warm stripes are warmer than the baseline.`,
          `${baselineStart}–${baselineEnd} आधार की तुलना में ${points[0].year}–${points[points.length - 1].year} की वार्षिक औसत तापमान विसंगतियाँ। नीली पट्टियाँ ठंडी और गर्म पट्टियाँ आधार से अधिक गर्म हैं।`,
        )}
      >
        {points.map((point) => (
          <span
            key={point.year}
            title={`${point.year}: ${formatSigned(point.anomaly, 2)} °C`}
            style={{ background: stripeColour(point.anomaly, maxAbs) }}
          />
        ))}
      </div>
      <div className="mt-1.5 flex items-center justify-between gap-2 text-[0.64rem] text-ink-soft">
        <span className="inline-flex items-center gap-1.5">
          <span>{t('Cooler', 'ठंडा')}</span>
          <span className="flex h-2 w-20 overflow-hidden rounded-full" aria-hidden="true">
            {[0.9, 0.6, 0.3, 0.1, 0.1, 0.3, 0.6, 0.9].map((v, i) => (
              <span key={i} className="flex-1" style={{ background: stripeColour(i < 4 ? -v : v, 1) }} />
            ))}
          </span>
          <span>{t('Warmer', 'गर्म')}</span>
        </span>
        <span className="mono">
          {t('scale', 'पैमाना')}: ±{formatNumber(maxAbs, 1)} °C
        </span>
      </div>
    </div>
  );
}

function heatColour(value: number, min: number, max: number, kind: 'temp' | 'rain'): string {
  const span = max - min || 1;
  const f = Math.max(0, Math.min(1, (value - min) / span));
  if (kind === 'rain') {
    const light = 86 - f * 48;
    return `hsl(${202 - f * 14} ${34 + f * 26}% ${light}%)`;
  }
  const light = 84 - f * 44;
  return `hsl(${182 - f * 150} ${44 + f * 12}% ${light}%)`;
}

function MonthlyHeatmap({
  cells,
  years,
  kind,
  cityName,
}: {
  cells: MonthlyHeatCell[];
  years: number[];
  kind: 'temp' | 'rain';
  cityName: string;
}) {
  const { t } = useUi();
  const values = cells.filter((c) => c.value !== null).map((c) => c.value as number);
  if (values.length === 0) {
    return <p className="text-xs text-ink-soft">{t('No complete months are available in this range.', 'इस अवधि में कोई पूर्ण महीना उपलब्ध नहीं है।')}</p>;
  }
  const min = Math.min(...values);
  const max = Math.max(...values);
  const unit = kind === 'temp' ? '°C' : 'mm';
  const byKey = new Map(cells.map((c) => [`${c.year}-${c.month}`, c]));
  const monthLabels = ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'];
  const summary =
    kind === 'temp'
      ? t(
          `Monthly mean temperature heatmap for ${cityName}, ${years[0]}–${years[years.length - 1]}. Each row is one year and each column is a month; incomplete months are shown as missing. Range ${formatNumber(min, 1)} to ${formatNumber(max, 1)} °C.`,
          `${cityName}, ${years[0]}–${years[years.length - 1]} के मासिक औसत तापमान का हीटमैप। हर पंक्ति एक वर्ष और हर स्तंभ एक महीना है; अपूर्ण महीने अनुपलब्ध दिखाए गए हैं। सीमा ${formatNumber(min, 1)} से ${formatNumber(max, 1)} °C।`,
        )
      : t(
          `Monthly rainfall total heatmap for ${cityName}, ${years[0]}–${years[years.length - 1]}. Each row is one year and each column is a month; incomplete months are shown as missing. Range ${formatNumber(min, 0)} to ${formatNumber(max, 0)} mm.`,
          `${cityName}, ${years[0]}–${years[years.length - 1]} की मासिक कुल वर्षा का हीटमैप। हर पंक्ति एक वर्ष और हर स्तंभ एक महीना है; अपूर्ण महीने अनुपलब्ध दिखाए गए हैं। सीमा ${formatNumber(min, 0)} से ${formatNumber(max, 0)} mm।`,
        );

  return (
    <div className="min-w-0">
      <div
        className="grid items-center gap-[3px]"
        style={{ gridTemplateColumns: '2.9rem repeat(12, minmax(0, 1fr))' }}
        role="img"
        aria-label={summary}
      >
        <span aria-hidden="true" />
        {monthLabels.map((label, i) => (
          <span key={i} className="pb-0.5 text-center text-[0.6rem] font-medium text-ink-soft" aria-hidden="true">
            {label}
          </span>
        ))}
        {years.map((year) => (
          <div key={year} className="contents">
            <span className="mono pr-1.5 text-right text-[0.62rem] text-ink-soft">{year}</span>
            {Array.from({ length: 12 }, (_, i) => i + 1).map((month) => {
              const cell = byKey.get(`${year}-${month}`);
              const missing = !cell || cell.value === null;
              return (
                <span
                  key={month}
                  className={classNames('h-3 w-full rounded-[2px] sm:h-3.5', missing && 'bg-[repeating-linear-gradient(135deg,color-mix(in_srgb,var(--color-line)_55%,transparent)_0_3px,var(--color-surface-2)_3px_6px)]')}
                  style={missing ? undefined : { background: heatColour(cell.value as number, min, max, kind) }}
                  title={missing ? `${year}-${String(month).padStart(2, '0')} · ${t('missing', 'अनुपलब्ध')}` : `${year}-${String(month).padStart(2, '0')} · ${formatNumber(cell.value, kind === 'temp' ? 1 : 0)} ${unit}`}
                />
              );
            })}
          </div>
        ))}
      </div>
      <div className="mt-3 flex items-center justify-between gap-3 text-[0.64rem] text-ink-soft">
        <span className="inline-flex items-center gap-2">
          <span className="mono">{formatNumber(min, kind === 'temp' ? 1 : 0)} {unit}</span>
          <span className="flex h-2.5 w-28 overflow-hidden rounded-full" aria-hidden="true">
            {[0.08, 0.26, 0.44, 0.62, 0.8, 1].map((f) => (
              <span key={f} className="flex-1" style={{ background: heatColour(min + (max - min) * f, min, max, kind) }} />
            ))}
          </span>
          <span className="mono">{formatNumber(max, kind === 'temp' ? 1 : 0)} {unit}</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-4 rounded-[2px] bg-[repeating-linear-gradient(135deg,color-mix(in_srgb,var(--color-line)_55%,transparent)_0_3px,var(--color-surface-2)_3px_6px)]" aria-hidden="true" />
          {t('incomplete month', 'अपूर्ण महीना')}
        </span>
      </div>
    </div>
  );
}

/* ---------------------------------- Page ---------------------------------- */

export default function ClimatePage() {
  const { t, language } = useUi();
  const [searchParams, setSearchParams] = useSearchParams();
  const climate = useDataStore((s) => s.climate);
  const status = useDataStore((s) => s.climateStatus);
  const error = useDataStore((s) => s.climateError);
  const ensureClimate = useDataStore((s) => s.ensureClimate);
  const retryClimate = useDataStore((s) => s.retryClimate);
  const addRecent = useActivity((s) => s.addRecent);
  const nasaSnapshot = useNasaLiveStore((s) => s.snapshot);
  const nasaEvents = nasaSnapshot?.events ?? [];

  usePageTitle(t('Climate Lab', 'क्लाइमेट लैब'));
  useEffect(() => {
    void ensureClimate();
  }, [ensureClimate]);

  const [liveData, setLiveData] = useState<CityRangeData | null>(null);
  const [liveLoading, setLiveLoading] = useState(false);
  const [liveError, setLiveError] = useState<string | null>(null);
  const [heatmapKind, setHeatmapKind] = useState<'temp' | 'rain'>('temp');

  const minYear = climate ? Number(climate.dates[0].slice(0, 4)) : 1991;
  const maxYear = climate ? Number(climate.dates[climate.dates.length - 1].slice(0, 4)) : 2025;

  const rawCity = searchParams.get('city');
  const cityId = climate && rawCity && climate.cities.some((c) => c.id === rawCity) ? rawCity : climate?.cities[0]?.id ?? 'jamshedpur';
  const rawVar = searchParams.get('var');
  const variable: ClimateVariable = rawVar === 'tmax' || rawVar === 'tmin' || rawVar === 'precip' ? rawVar : 'tmean';
  let startYear = readIntParam(searchParams, 'start', minYear, minYear, maxYear);
  let endYear = readIntParam(searchParams, 'end', maxYear, minYear, maxYear);
  if (startYear > endYear) [startYear, endYear] = [endYear, startYear];
  let baselineStart = readIntParam(searchParams, 'bstart', minYear, minYear, maxYear);
  let baselineEnd = readIntParam(searchParams, 'bend', Math.min(2020, maxYear), minYear, maxYear);
  if (baselineStart > baselineEnd) [baselineStart, baselineEnd] = [baselineEnd, baselineStart];

  const update = useCallback(
    (patch: Record<string, string | null>) => {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          for (const [key, value] of Object.entries(patch)) {
            if (value === null) next.delete(key);
            else next.set(key, value);
          }
          return next;
        },
        { replace: true },
      );
    },
    [setSearchParams],
  );

  /* A live result only applies to the exact city + period it was fetched for. */
  useEffect(() => {
    if (!liveData) return;
    if (liveData.cityId !== cityId || liveData.dates[0]?.slice(0, 4) !== String(startYear) || liveData.dates[liveData.dates.length - 1]?.slice(0, 4) !== String(endYear)) {
      setLiveData(null);
      setLiveError(null);
    }
  }, [cityId, startYear, endYear, liveData]);

  const bundledCity = climate?.cities.find((c) => c.id === cityId) ?? climate?.cities[0] ?? null;
  const usingLive = Boolean(liveData && bundledCity && liveData.cityId === bundledCity.id);
  const origin: DataOrigin = usingLive ? 'live' : liveError ? 'live-fallback' : 'bundled';

  const activeDates = useMemo(
    () => (usingLive && liveData ? liveData.dates : climate?.dates ?? []),
    [usingLive, liveData, climate],
  );
  const activeCity = useMemo(() => {
    if (usingLive && liveData) return rangeDataToCityDaily(liveData);
    return bundledCity;
  }, [usingLive, liveData, bundledCity]);

  const cityName = bundledCity ? localCityName(bundledCity.id, bundledCity.name, language) : '';

  const analysis = useMemo(() => {
    if (!activeCity || activeDates.length === 0) return null;
    const annual = aggregateAnnual(activeCity, activeDates, startYear, endYear);
    const monthly = aggregateMonthlyCycle(activeCity, activeDates, startYear, endYear);
    const seasonal = aggregateSeasonal(activeCity, activeDates, startYear, endYear);
    const extremes = findExtremes(activeCity, activeDates, startYear, endYear);
    const missing = missingSummary(activeCity, activeDates, startYear, endYear);
    const tempTrend = computeTrend(annual, 'meanTemp');
    const rainTrend = computeTrend(annual, 'precipTotal');
    const tempAnomaly = computeAnomalies(annual, 'meanTemp', baselineStart, baselineEnd);
    const rainAnomaly = computeAnomalies(annual, 'precipTotal', baselineStart, baselineEnd);
    const tempHeat = aggregateMonthlyByYear(activeCity, activeDates, startYear, endYear, 'meanTemp');
    const rainHeat = aggregateMonthlyByYear(activeCity, activeDates, startYear, endYear, 'precipTotal');
    const tempCompleteYears = annual.filter((r) => r.tempComplete && r.meanTemp !== null);
    const rainCompleteYears = annual.filter((r) => r.precipComplete && r.precipTotal !== null);
    const meanTemp = mean(tempCompleteYears.map((r) => r.meanTemp));
    const meanRain = mean(rainCompleteYears.map((r) => r.precipTotal));
    const meanRainyDays = mean(rainCompleteYears.map((r) => r.rainyDays));
    const hottestYear = tempCompleteYears.reduce<(typeof tempCompleteYears)[number] | null>((best, r) => (best === null || (r.meanTemp ?? -99) > (best.meanTemp ?? -99) ? r : best), null);
    const coolestYear = tempCompleteYears.reduce<(typeof tempCompleteYears)[number] | null>((best, r) => (best === null || (r.meanTemp ?? 99) < (best.meanTemp ?? 99) ? r : best), null);
    const wettestYear = rainCompleteYears.reduce<(typeof rainCompleteYears)[number] | null>((best, r) => (best === null || (r.precipTotal ?? -1) > (best.precipTotal ?? -1) ? r : best), null);
    const driestYear = rainCompleteYears.reduce<(typeof rainCompleteYears)[number] | null>((best, r) => (best === null || (r.precipTotal ?? Infinity) < (best.precipTotal ?? Infinity) ? r : best), null);
    return {
      annual,
      monthly,
      seasonal,
      extremes,
      missing,
      tempTrend,
      rainTrend,
      tempAnomaly,
      rainAnomaly,
      tempHeat,
      rainHeat,
      tempCompleteYears,
      rainCompleteYears,
      meanTemp,
      meanRain,
      meanRainyDays,
      hottestYear,
      coolestYear,
      wettestYear,
      driestYear,
    };
  }, [activeCity, activeDates, startYear, endYear, baselineStart, baselineEnd]);

  useEffect(() => {
    if (!bundledCity || !analysis) return;
    addRecent({
      kind: 'climate',
      title: `${localCityName(bundledCity.id, bundledCity.name, language)} · ${startYear}–${endYear}`,
      route: `/climate?city=${bundledCity.id}&start=${startYear}&end=${endYear}`,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bundledCity?.id, startYear, endYear, language]);

  const onFetchLive = async () => {
    if (!bundledCity || liveLoading) return;
    setLiveLoading(true);
    setLiveError(null);
    try {
      const data = await fetchOpenMeteoRange(bundledCity, {
        startDate: `${startYear}-01-01`,
        endDate: `${endYear}-12-31`,
      });
      setLiveData(data);
    } catch (err) {
      setLiveData(null);
      setLiveError(err instanceof Error ? err.message : t('The live request failed.', 'लाइव अनुरोध विफल रहा।'));
    } finally {
      setLiveLoading(false);
    }
  };

  const baseName = `astrion-climate-${slugify(bundledCity?.name ?? 'city')}-${startYear}-${endYear}`;

  const downloadAnnualCsv = () => {
    if (!analysis) return;
    const header = ['year', 'days', 'mean_temp_c', 'mean_tmax_c', 'mean_tmin_c', 'rainfall_total_mm', 'rainy_days_ge_2_5mm', 'temp_complete', 'precip_complete', 'temp_missing_days', 'precip_missing_days', 'origin'];
    const rows = analysis.annual.map((r) => [
      r.year,
      r.days,
      r.meanTemp ?? '',
      r.meanTempMax ?? '',
      r.meanTempMin ?? '',
      r.precipTotal ?? '',
      r.rainyDays,
      r.tempComplete,
      r.precipComplete,
      r.tempMissingDays,
      r.precipMissingDays,
      origin,
    ]);
    downloadText(`${baseName}-annual.csv`, [header, ...rows].map((row) => row.join(',')).join('\n'));
  };

  const downloadDailyCsv = () => {
    if (!activeCity) return;
    const sliced = sliceCityRange(activeCity, activeDates, startYear, endYear);
    const header = ['date', 'tmean_c', 'tmax_c', 'tmin_c', 'precip_mm', 'origin'];
    const rows = sliced.dates.map((d, i) => [d, sliced.tmean[i] ?? '', sliced.tmax[i] ?? '', sliced.tmin[i] ?? '', sliced.precip[i] ?? '', origin]);
    downloadText(`${baseName}-daily.csv`, [header, ...rows].map((row) => row.join(',')).join('\n'));
  };

  /* ------------------------------- Render -------------------------------- */

  if (status === 'idle' || status === 'loading') {
    return (
      <div className="page-enter">
        <PageHeader eyebrow={t('Climate', 'जलवायु')} title={t('Climate Lab', 'क्लाइमेट लैब')} description={t('Loading the bundled ERA5 snapshot…', 'बंडल ERA5 स्नैपशॉट लोड हो रहा है…')} />
        <LoadingBlock label={t('Loading 12,784 days of climate data…', 'जलवायु डेटा के 12,784 दिन लोड हो रहे हैं…')} />
      </div>
    );
  }

  if (status === 'error' || !climate || !bundledCity) {
    return (
      <div className="page-enter">
        <PageHeader eyebrow={t('Climate', 'जलवायु')} title={t('Climate Lab', 'क्लाइमेट लैब')} />
        <ErrorState
          title={t('The climate dataset could not be loaded', 'जलवायु डेटासेट लोड नहीं हो सका')}
          message={error ?? t('Unknown error', 'अज्ञात त्रुटि')}
          onRetry={() => void retryClimate()}
        />
      </div>
    );
  }

  const varMeta = VARIABLE_OPTIONS[variable];
  const varLabel = t(varMeta.en, varMeta.hi);
  const trend = variable === 'precip' ? analysis?.rainTrend ?? null : analysis?.tempTrend ?? null;
  const trendUnit = variable === 'precip' ? 'mm' : '°C';

  const selectedAnnual = analysis?.annual ?? [];
  const variableSeries = selectedAnnual.map((r) => {
    const value = variable === 'tmean' ? (r.tempComplete ? r.meanTemp : null) : variable === 'tmax' ? (r.tempComplete ? r.meanTempMax : null) : variable === 'tmin' ? (r.tempComplete ? r.meanTempMin : null) : r.precipComplete ? r.precipTotal : null;
    return { year: r.year, value };
  });
  const trendPoints = trend
    ? variableSeries.map((p) => ({
        label: String(p.year),
        value: p.value,
        trend: trend.intercept + trend.slopePerYear * p.year,
      }))
    : [];

  const markers: EarthMarker[] = [
    ...climate.cities.map((c) => ({
      id: c.id,
      name: localCityName(c.id, c.name, language),
      lat: c.latitude,
      lon: c.longitude,
    })),
    ...nasaEvents.filter((event) => event.latitude !== null && event.longitude !== null).slice(0, 10).map((event) => ({
      id: `nasa-${event.id}`,
      name: `NASA event: ${event.title}`,
      lat: event.latitude as number,
      lon: event.longitude as number,
    })),
  ];
  const weatherCity = {
    id: bundledCity.id,
    name: cityName,
    state: bundledCity.state,
    latitude: bundledCity.latitude,
    longitude: bundledCity.longitude,
  };

  const years = selectedAnnual.map((r) => r.year);
  const latestAnomaly = analysis?.tempAnomaly.points[analysis.tempAnomaly.points.length - 1] ?? null;
  const monthsComplete = (cells: MonthlyHeatCell[]) => cells.filter((c) => c.complete).length;

  return (
    <div className="page-enter space-y-4">
      {/* Compact header with origin + exports */}
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <p className="sci-label mb-1">{t('Climate · India', 'जलवायु · भारत')}</p>
          <h1 className="h-page text-ink">{t('Climate Lab', 'क्लाइमेट लैब')}</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2 no-print">
          <span
            className={classNames(
              'badge',
              origin === 'live'
                ? 'bg-success-soft text-success-ink'
                : origin === 'live-fallback'
                  ? 'bg-warn-soft text-warn-ink'
                  : 'bg-surface-2 text-ink-soft',
            )}
            data-testid="climate-origin"
            data-origin={origin}
          >
            {origin === 'live'
              ? t('Live Open-Meteo data', 'लाइव Open-Meteo डेटा')
              : origin === 'live-fallback'
                ? t('Live request failed — bundled snapshot shown', 'लाइव अनुरोध विफल — बंडल स्नैपशॉट दिखाया गया')
                : t('Bundled snapshot', 'बंडल स्नैपशॉट')}
          </span>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => void onFetchLive()} disabled={liveLoading} data-testid="fetch-live">
            {liveLoading ? <RefreshCw size={14} className="spin" aria-hidden="true" /> : <CloudSun size={14} aria-hidden="true" />}
            {liveLoading ? t('Requesting…', 'अनुरोध हो रहा है…') : t('Retrieve live range', 'लाइव अवधि प्राप्त करें')}
          </button>
          <button type="button" className="btn btn-secondary btn-sm" onClick={downloadAnnualCsv} data-testid="download-annual-csv">
            <Download size={14} aria-hidden="true" />
            {t('Annual CSV', 'वार्षिक CSV')}
          </button>
          <button type="button" className="btn btn-secondary btn-sm" onClick={downloadDailyCsv} data-testid="download-daily-csv">
            <Download size={14} aria-hidden="true" />
            {t('Daily CSV', 'दैनिक CSV')}
          </button>
        </div>
      </header>
      <NasaLiveFeed kind="earth" />

      {/* Compact control bar */}
      <section className="card p-3 sm:p-3.5" aria-label={t('Climate Lab controls', 'क्लाइमेट लैब नियंत्रण')}>
        <div className="grid grid-cols-2 items-end gap-2.5 sm:grid-cols-4 xl:grid-cols-[minmax(9.5rem,1.35fr)_repeat(4,minmax(4.75rem,0.8fr))_minmax(9.75rem,1.2fr)_minmax(10.5rem,1.3fr)]">
          <CitySelect label={t('City', 'शहर')} value={bundledCity.id} onChange={(id) => update({ city: id })} cities={climate.cities} />
          <YearSelect label={t('Start year', 'आरंभ वर्ष')} value={startYear} onChange={(y) => update({ start: String(y) })} min={minYear} max={maxYear} />
          <YearSelect label={t('End year', 'अंतिम वर्ष')} value={endYear} onChange={(y) => update({ end: String(y) })} min={minYear} max={maxYear} />
          <YearSelect label={t('Baseline start', 'आधार आरंभ')} value={baselineStart} onChange={(y) => update({ bstart: String(y) })} min={minYear} max={maxYear} />
          <YearSelect label={t('Baseline end', 'आधार अंत')} value={baselineEnd} onChange={(y) => update({ bend: String(y) })} min={minYear} max={maxYear} />
          <div className="min-w-0">
            <label className="label" htmlFor="climate-variable">
              {t('Variable', 'चर')}
            </label>
            <select id="climate-variable" className="select" aria-label={t('Variable', 'चर')} value={variable} onChange={(event) => update({ var: event.target.value })}>
              {(Object.keys(VARIABLE_OPTIONS) as ClimateVariable[]).map((key) => (
                <option key={key} value={key}>
                  {t(VARIABLE_OPTIONS[key].en, VARIABLE_OPTIONS[key].hi)}
                </option>
              ))}
            </select>
          </div>
          <div className="col-span-2 flex min-w-0 flex-col justify-end sm:col-span-2 xl:col-span-1">
            <span className="label">{t('Grid cell', 'ग्रिड सेल')}</span>
            <p className="mono truncate rounded-lg bg-surface-2 px-2.5 py-2 text-[0.72rem] text-ink-soft" title={`${cityName} · ${bundledCity.state}`}>
              {bundledCity.gridLatitude.toFixed(2)}°, {bundledCity.gridLongitude.toFixed(2)}° · {formatNumber(bundledCity.elevationM, 0)} m
            </p>
          </div>
        </div>
      </section>

      {liveError ? (
        <div data-testid="live-error">
          <Callout tone="warn" title={t('Live retrieval did not succeed — you are still seeing the bundled snapshot.', 'लाइव प्राप्ति सफल नहीं हुई — आपको अभी भी बंडल स्नैपशॉट दिख रहा है।')}>
            <span className="mono break-words">{liveError}</span>.{' '}
            {t('This can happen offline or when the public API rate-limits requests. Nothing is lost; all bundled calculations remain available.', 'यह ऑफ़लाइन होने या सार्वजनिक API द्वारा अनुरोध सीमित होने पर हो सकता है। कुछ भी खोया नहीं; सभी बंडल गणनाएँ उपलब्ध रहती हैं।')}
          </Callout>
        </div>
      ) : null}
      {usingLive && liveData ? (
        <Callout tone="success" title={t('Live data retrieved — the charts and tables below use it.', 'लाइव डेटा प्राप्त — नीचे के चार्ट और तालिकाएँ अब इसी का उपयोग करते हैं।')}>
          {t('Retrieved', 'प्राप्त')} {formatDateTimeUtc(liveData.retrievedAt)} · ERA5 · {liveData.dates.length} {t('days', 'दिन')} · {t('grid cell', 'ग्रिड सेल')} {liveData.gridLatitude.toFixed(2)}°, {liveData.gridLongitude.toFixed(2)}°.
        </Callout>
      ) : null}

      {analysis ? (
        <>
          {/* Primary analysis row: dominant historical chart + weather environment */}
          <section className="grid gap-4 xl:grid-cols-12" aria-label={t('Historical climate and current weather', 'ऐतिहासिक जलवायु और वर्तमान मौसम')}>
            <div className="min-w-0 xl:col-span-8">
              <div className="card flex h-full min-w-0 flex-col p-4 sm:p-5">
                <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="sci-label">
                      {varLabel} · {cityName} · {startYear}–{endYear}
                    </p>
                    <h2 className="mt-0.5 text-lg font-semibold leading-snug text-ink">
                      {t('How annual climate changed', 'वार्षिक जलवायु कैसे बदली')}
                    </h2>
                    <p className="mt-1 max-w-2xl text-sm leading-relaxed text-ink-soft">
                      {trend
                        ? variable === 'precip'
                          ? t(
                              `Annual rainfall changed by ${formatSigned(trend.slopePerDecade, 1)} mm per decade over ${trend.firstYear}–${trend.lastYear} (${trend.n} complete years, 95% CI ${formatSigned(trend.ci95PerDecade?.lower ?? null, 1)} to ${formatSigned(trend.ci95PerDecade?.upper ?? null, 1)}).`,
                              `${trend.firstYear}–${trend.lastYear} (${trend.n} पूर्ण वर्ष) में वार्षिक वर्षा ${formatSigned(trend.slopePerDecade, 1)} mm प्रति दशक बदली (95% CI ${formatSigned(trend.ci95PerDecade?.lower ?? null, 1)} से ${formatSigned(trend.ci95PerDecade?.upper ?? null, 1)})।`,
                            )
                          : t(
                              `Annual mean temperature changed by ${formatSigned(trend.slopePerDecade, 2)} °C per decade over ${trend.firstYear}–${trend.lastYear} (${trend.n} complete years, 95% CI ${formatSigned(trend.ci95PerDecade?.lower ?? null, 2)} to ${formatSigned(trend.ci95PerDecade?.upper ?? null, 2)}).`,
                              `${trend.firstYear}–${trend.lastYear} (${trend.n} पूर्ण वर्ष) में वार्षिक औसत तापमान ${formatSigned(trend.slopePerDecade, 2)} °C प्रति दशक बदला (95% CI ${formatSigned(trend.ci95PerDecade?.lower ?? null, 2)} से ${formatSigned(trend.ci95PerDecade?.upper ?? null, 2)})।`,
                            )
                        : t('Not enough complete years in this range to fit a trend.', 'इस अवधि में प्रवृत्ति निकालने के लिए पर्याप्त पूर्ण वर्ष नहीं हैं।')}
                    </p>
                  </div>
                  <dl className="grid grid-cols-2 gap-2 text-left sm:grid-cols-3">
                    <div className="inset-field px-3 py-2">
                      <dt className="text-[0.6rem] font-semibold uppercase tracking-wide text-ink-soft">{t('Mean temp', 'औसत तापमान')}</dt>
                      <dd className="mono mt-0.5 text-base font-semibold text-ink">{formatNumber(analysis.meanTemp, 2)} °C</dd>
                    </div>
                    <div className="inset-field px-3 py-2">
                      <dt className="text-[0.6rem] font-semibold uppercase tracking-wide text-ink-soft">{t('Mean rain', 'औसत वर्षा')}</dt>
                      <dd className="mono mt-0.5 text-base font-semibold text-ink">{formatNumber(analysis.meanRain, 1)} mm</dd>
                    </div>
                    <div className="inset-field col-span-2 px-3 py-2 sm:col-span-1">
                      <dt className="text-[0.6rem] font-semibold uppercase tracking-wide text-ink-soft">{t('Trend', 'प्रवृत्ति')}</dt>
                      <dd className="mono mt-0.5 text-base font-semibold text-ink">
                        {trend ? `${formatSigned(trend.slopePerDecade, variable === 'precip' ? 1 : 2)} ${trendUnit}` : '—'}
                      </dd>
                    </div>
                  </dl>
                </div>

                <div className="min-w-0">
                  <AnnualSeriesChart
                    records={analysis.annual}
                    variable={varMeta.annualKey}
                    cityName={cityName}
                    variableLabel={varLabel}
                    unit={varMeta.unit}
                  />
                </div>

                <div className="mt-4 border-t border-line/50 pt-3.5">
                  <ClimateStripes points={analysis.tempAnomaly.points} baselineStart={baselineStart} baselineEnd={baselineEnd} />
                  {latestAnomaly ? (
                    <p className="mt-2 text-xs leading-relaxed text-ink-soft">
                      {t('Most recent complete year', 'नवीनतम पूर्ण वर्ष')} <span className="mono font-semibold text-ink">{latestAnomaly.year}</span>:{' '}
                      <span className="mono font-semibold text-ink">{formatNumber(latestAnomaly.value, 2)} °C</span>,{' '}
                      <span className="mono font-semibold text-ink">{formatSigned(latestAnomaly.anomaly, 2)} °C</span>{' '}
                      {t(`relative to the ${baselineStart}–${baselineEnd} baseline (${formatNumber(analysis.tempAnomaly.baselineMean, 2)} °C).`, `${baselineStart}–${baselineEnd} आधार (${formatNumber(analysis.tempAnomaly.baselineMean, 2)} °C) की तुलना में।`)}
                    </p>
                  ) : null}
                </div>

                <details className="method-details mt-3">
                  <summary className="flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-ink-soft">
                    <ChevronDown size={14} aria-hidden="true" />
                    {t('Method, uncertainty and limitations', 'विधि, अनिश्चितता और सीमाएँ')}
                  </summary>
                  <div className="mt-2.5 space-y-2 text-xs leading-relaxed text-ink-soft">
                    <p>
                      {t(
                        'Annual mean temperature is the arithmetic mean of daily means; annual rainfall is the sum of daily rainfall totals (never an average of daily rainfall). The dashed line is an ordinary least-squares fit over the selected complete years, not a forecast. A trend in one city is not a global trend and does not establish a cause.',
                        'वार्षिक औसत तापमान दैनिक औसतों का अंकगणितीय औसत है; वार्षिक वर्षा दैनिक वर्षा कुलों का योग है (दैनिक वर्षा का औसत कभी नहीं)। बिंदुदार रेखा चयनित पूर्ण वर्षों पर साधारण न्यूनतम वर्ग की फिट है, भविष्यवाणी नहीं। एक शहर की प्रवृत्ति वैश्विक प्रवृत्ति नहीं है और कारण सिद्ध नहीं करती।',
                      )}
                    </p>
                    <p>
                      {t(
                        'ERA5 is a gridded reanalysis (about 0.25°), not a thermometer at a school. Values describe the grid cell nearest each city centre and may differ from a local weather station. The snapshot has no per-grid-cell uncertainty interval.',
                        'ERA5 एक ग्रिडित पुनर्विश्लेषण (लगभग 0.25°) है, किसी विद्यालय का थर्मामीटर नहीं। मान हर शहर के केंद्र के निकटतम ग्रिड सेल का वर्णन करते हैं और स्थानीय मौसम केंद्र से भिन्न हो सकते हैं। स्नैपशॉट में प्रति-ग्रिड-सेल अनिश्चितता अंतराल नहीं है।',
                      )}
                    </p>
                    <p>
                      {t('An anomaly is a comparison, not an error. Changing the baseline changes the anomaly, so the baseline is always named with it.', 'विसंगति एक तुलना है, त्रुटि नहीं। आधार बदलने से विसंगति बदलती है, इसलिए आधार सदैव साथ लिखा जाता है।')}{' '}
                      <GlossaryTerm id="anomaly">{t('What is an anomaly?', 'विसंगति क्या है?')}</GlossaryTerm>
                    </p>
                  </div>
                </details>
              </div>
            </div>

            {/* Current weather */}
            <div className="min-w-0 xl:col-span-4">
              <WeatherPanel
                city={weatherCity}
                className="h-full !p-3.5 sm:!p-4"
                testIdPrefix="climate-weather"
              />
            </div>
          </section>

          {/* Monthly heatmap + city globe explorer */}
          <section className="mt-4 grid gap-4 xl:grid-cols-12" aria-label={t('Monthly climate heatmap and city explorer', 'मासिक जलवायु हीटमैप और शहर अन्वेषक')}>
            <div className="card flex min-w-0 flex-col p-4 sm:p-5 xl:col-span-8">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="sci-label">{t('Monthly climate heatmap', 'मासिक जलवायु हीटमैप')}</p>
                  <h2 className="mt-0.5 text-base font-semibold text-ink">
                    {cityName} · {startYear}–{endYear}
                  </h2>
                </div>
                <div className="flex items-center gap-1 rounded-xl bg-surface-2 p-1 shadow-[var(--shadow-neu-inset)]" role="group" aria-label={t('Heatmap variable', 'हीटमैप चर')}>
                  {(
                    [
                      ['temp', t('Temperature', 'तापमान')],
                      ['rain', t('Rainfall', 'वर्षा')],
                    ] as const
                  ).map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      aria-pressed={heatmapKind === key}
                      onClick={() => setHeatmapKind(key)}
                      className={classNames(
                        'rounded-lg px-3 py-1 text-xs font-semibold transition-colors',
                        heatmapKind === key ? 'bg-surface text-accent-strong shadow-sm' : 'text-ink-soft hover:text-ink',
                      )}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
              <MonthlyHeatmap
                cells={heatmapKind === 'temp' ? analysis.tempHeat : analysis.rainHeat}
                years={years}
                kind={heatmapKind}
                cityName={cityName}
              />
              <p className="mt-auto pt-2.5 text-[0.68rem] text-ink-soft">
                {t(
                  `${monthsComplete(heatmapKind === 'temp' ? analysis.tempHeat : analysis.rainHeat)} of ${years.length * 12} months are complete for this variable. Partial months are excluded from the heatmap and never shown as zero.`,
                  `इस चर के ${years.length * 12} में से ${monthsComplete(heatmapKind === 'temp' ? analysis.tempHeat : analysis.rainHeat)} महीने पूर्ण हैं। आंशिक महीने हीटमैप से बाहर रहते हैं और कभी शून्य नहीं दिखाए जाते।`,
                )}
              </p>
            </div>

            <div className="science-scene flex min-w-0 flex-col justify-between p-4 sm:p-5 xl:col-span-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="text-[0.62rem] font-bold uppercase tracking-[0.12em] text-[#9ec7ea]">
                    {t('Choose a city on the globe', 'ग्लोब पर शहर चुनिए')}
                  </p>
                  <h2 className="mt-0.5 text-sm font-semibold text-white">
                    {cityName}
                    <span className="ml-1.5 text-[0.68rem] font-medium text-white/55">{bundledCity.state}</span>
                  </h2>
                </div>
                <span className="mono rounded-lg border border-white/10 bg-white/[0.05] px-2 py-1 text-[0.62rem] text-white/65">
                  {bundledCity.latitude.toFixed(2)}°N, {bundledCity.longitude.toFixed(2)}°E
                </span>
              </div>
              <div className="mx-auto my-2 w-full max-w-[19rem]">
                <EarthVisual
                  markers={markers}
                  selectedId={bundledCity.id}
                  onSelect={(id) => { if (climate.cities.some((city) => city.id === id)) update({ city: id }); }}
                  orbitRings={false}
                  label={t(
                    'Interactive globe with markers for the eight Indian cities and available NASA EONET event locations. Choose a city to update the climate analysis and current weather. Event markers are informational. Drag or use the arrow keys to turn the globe; pinch or use the buttons to zoom, reset and toggle approximate live day/night.',
                    'बंडल स्नैपशॉट के आठ भारतीय शहरों के चिह्नों वाला इंटरैक्टिव ग्लोब। शहर चुनने पर जलवायु विश्लेषण और वर्तमान मौसम बदल जाते हैं। घुमाने के लिए खींचें या तीर कुंजियाँ दबाएँ; ज़ूम, रीसेट और अनुमानित लाइव दिन/रात के लिए पिंच करें या बटन उपयोग करें।',
                  )}
                />
              </div>
              <div>
                <div className="flex flex-wrap justify-center gap-1.5">
                  {climate.cities.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      className={classNames(
                        'rounded-md border px-2.5 py-1 text-[0.68rem] font-medium transition-colors',
                        c.id === bundledCity.id ? 'border-[#d99a42] bg-[#d99a42]/20 text-white' : 'border-white/10 bg-white/[0.04] text-white/65 hover:bg-white/10',
                      )}
                      aria-pressed={c.id === bundledCity.id}
                      onClick={() => update({ city: c.id })}
                    >
                      {localCityName(c.id, c.name, language)}
                    </button>
                  ))}
                </div>
                <p className="mt-2.5 text-center text-[0.62rem] leading-relaxed text-white/45">
                  {t('Illustrative NASA Blue Marble / Earth at Night globe · markers use city coordinates', 'उदाहरणात्मक NASA Blue Marble / Earth at Night ग्लोब · चिह्न शहरों के निर्देशांक से')}
                </p>
              </div>
            </div>
          </section>

          {/* Summary stats strip */}
          <section aria-labelledby="summary-heading">
            <h2 id="summary-heading" className="section-label mb-2">
              {t(`Summary · ${startYear}–${endYear}`, `सारांश · ${startYear}–${endYear}`)}
            </h2>
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <div className="card p-3.5">
                <p className="flex items-center gap-1.5 text-[0.68rem] font-semibold uppercase tracking-wide text-ink-soft">
                  <Thermometer size={13} aria-hidden="true" /> {t('Mean temperature', 'औसत तापमान')}
                </p>
                <p className="mono mt-1 text-xl font-semibold text-ink">{formatNumber(analysis.meanTemp, 2)} °C</p>
                <p className="mt-1 text-[0.7rem] text-ink-soft">
                  {t(`${analysis.tempCompleteYears.length} complete years`, `${analysis.tempCompleteYears.length} पूर्ण वर्ष`)}
                  {analysis.tempCompleteYears.length > 0 ? ` · ${t('warmest', 'सबसे गर्म')} ${analysis.hottestYear?.year} (${formatNumber(analysis.hottestYear?.meanTemp, 1)}°)` : ''}
                </p>
              </div>
              <div className="card p-3.5">
                <p className="flex items-center gap-1.5 text-[0.68rem] font-semibold uppercase tracking-wide text-ink-soft">
                  <TrendingUp size={13} aria-hidden="true" /> {t('Temperature trend', 'तापमान प्रवृत्ति')}
                </p>
                <p className="mono mt-1 text-xl font-semibold text-ink">
                  {analysis.tempTrend ? `${formatSigned(analysis.tempTrend.slopePerDecade, 2)} °C` : '—'}
                  <span className="text-sm font-medium text-ink-soft"> / {t('decade', 'दशक')}</span>
                </p>
                <p className="mt-1 text-[0.7rem] text-ink-soft">
                  {analysis.tempTrend?.ci95PerDecade
                    ? `95% CI ${formatSigned(analysis.tempTrend.ci95PerDecade.lower, 2)} ${t('to', 'से')} ${formatSigned(analysis.tempTrend.ci95PerDecade.upper, 2)} °C/decade · R² ${formatNumber(analysis.tempTrend.r2, 2)}`
                    : t('Not enough complete years', 'पर्याप्त पूर्ण वर्ष नहीं')}
                </p>
              </div>
              <div className="card p-3.5">
                <p className="flex items-center gap-1.5 text-[0.68rem] font-semibold uppercase tracking-wide text-ink-soft">
                  <Droplets size={13} aria-hidden="true" /> {t('Mean annual rainfall', 'औसत वार्षिक वर्षा')}
                </p>
                <p className="mono mt-1 text-xl font-semibold text-ink">{formatNumber(analysis.meanRain, 1)} mm</p>
                <p className="mt-1 text-[0.7rem] text-ink-soft">
                  {t('Sum of daily rainfall, averaged over', 'दैनिक वर्षा का योग, औसत')} {analysis.rainCompleteYears.length} {t('complete years', 'पूर्ण वर्ष')}
                  {analysis.wettestYear ? ` · ${t('wettest', 'सबसे गीला')} ${analysis.wettestYear.year}` : ''}
                </p>
              </div>
              <div className="card p-3.5">
                <p className="flex items-center gap-1.5 text-[0.68rem] font-semibold uppercase tracking-wide text-ink-soft">
                  <CloudRain size={13} aria-hidden="true" /> {t('Rainfall trend', 'वर्षा प्रवृत्ति')}
                </p>
                <p className="mono mt-1 text-xl font-semibold text-ink">
                  {analysis.rainTrend ? `${formatSigned(analysis.rainTrend.slopePerDecade, 1)} mm` : '—'}
                  <span className="text-sm font-medium text-ink-soft"> / {t('decade', 'दशक')}</span>
                </p>
                <p className="mt-1 text-[0.7rem] text-ink-soft">
                  {analysis.rainTrend?.ci95PerDecade
                    ? `95% CI ${formatSigned(analysis.rainTrend.ci95PerDecade.lower, 1)} ${t('to', 'से')} ${formatSigned(analysis.rainTrend.ci95PerDecade.upper, 1)} mm/decade`
                    : t('Not enough complete years', 'पर्याप्त पूर्ण वर्ष नहीं')}
                  {analysis.meanRainyDays !== null ? ` · ${formatNumber(analysis.meanRainyDays, 1)} ${t('rainy days/yr', 'वर्षा दिवस/वर्ष')}` : ''}
                </p>
              </div>
            </div>
          </section>

          {/* Charts: monthly cycle, seasonal, trend */}
          <section aria-label={t('Climate charts', 'जलवायु चार्ट')} className="grid gap-4 xl:grid-cols-2">
            <MonthlyCycleChart records={analysis.monthly} cityName={cityName} />
            <SeasonalRainfallChart records={analysis.seasonal} cityName={cityName} />
          </section>

          <section className="grid gap-4 xl:grid-cols-2">
            {trend && trendPoints.length >= 3 ? (
              <TrendLineChart
                points={trendPoints}
                unit={trendUnit}
                title={t(`Fitted linear trend — ${varLabel.toLowerCase()}, ${cityName}`, `निकाली गई रेखीय प्रवृत्ति — ${varLabel}, ${cityName}`)}
                summary={t(
                  `Annual ${varLabel.toLowerCase()} values with the ordinary least squares trend line for ${cityName}, ${trend.firstYear}–${trend.lastYear} (n = ${trend.n} complete years). Slope ${formatSigned(trend.slopePerDecade, 2)} ${trendUnit} per decade, R² ${formatNumber(trend.r2, 2)}. The straight line is a summary of the selected period, not a forecast.`,
                  `${cityName}, ${trend.firstYear}–${trend.lastYear} (n = ${trend.n} पूर्ण वर्ष) के वार्षिक ${varLabel} मानों और साधारण न्यूनतम वर्ग प्रवृत्ति रेखा। ढलान ${formatSigned(trend.slopePerDecade, 2)} ${trendUnit} प्रति दशक, R² ${formatNumber(trend.r2, 2)}। सीधी रेखा चयनित अवधि का सारांश है, भविष्यवाणी नहीं।`,
                )}
                filename={`trend-${variable}-${cityName}`}
                lineName={t('Annual value', 'वार्षिक मान')}
                trendName={t('OLS trend', 'OLS प्रवृत्ति')}
              />
            ) : (
              <div className="card p-4 sm:p-5">
                <h3 className="text-[0.98rem] font-semibold">{t('Fitted linear trend', 'निकाली गई रेखीय प्रवृत्ति')}</h3>
                <p className="mt-2 text-sm leading-relaxed text-ink-soft">
                  {t(
                    'A trend needs at least two complete years; with fewer than three the line is not drawn. Extend the year range to see a fitted trend for this variable.',
                    'प्रवृत्ति के लिए कम से कम दो पूर्ण वर्ष चाहिए; तीन से कम होने पर रेखा नहीं खींची जाती। इस चर के लिए प्रवृत्ति देखने हेतु वर्ष-सीमा बढ़ाइए।',
                  )}
                </p>
              </div>
            )}

            {/* Extremes */}
            <div className="card flex h-full flex-col justify-between p-4 sm:p-5">
              <h2 className="mb-3 flex items-center gap-2 text-base font-semibold text-ink">
                <Flame size={17} className="text-warn" aria-hidden="true" />
                {t(`Daily extremes · ${startYear}–${endYear}`, `दैनिक चरम · ${startYear}–${endYear}`)}
              </h2>
              <dl className="grid gap-3 sm:grid-cols-3">
                <div className="inset-field p-3">
                  <dt className="flex items-center gap-1.5 text-[0.66rem] font-semibold uppercase tracking-wide text-ink-soft">
                    <Flame size={12} aria-hidden="true" /> {t('Hottest day (max)', 'सबसे गर्म दिन (अधिकतम)')}
                  </dt>
                  <dd className="mono mt-1 text-lg font-semibold text-ink">{analysis.extremes.hottestDay ? `${formatNumber(analysis.extremes.hottestDay.value, 1)} °C` : '—'}</dd>
                  <dd className="text-xs text-ink-soft">{analysis.extremes.hottestDay ? formatIsoDate(analysis.extremes.hottestDay.date) : '—'}</dd>
                </div>
                <div className="inset-field p-3">
                  <dt className="flex items-center gap-1.5 text-[0.66rem] font-semibold uppercase tracking-wide text-ink-soft">
                    <Snowflake size={12} aria-hidden="true" /> {t('Coolest day (min)', 'सबसे ठंडा दिन (न्यूनतम)')}
                  </dt>
                  <dd className="mono mt-1 text-lg font-semibold text-ink">{analysis.extremes.coldestDay ? `${formatNumber(analysis.extremes.coldestDay.value, 1)} °C` : '—'}</dd>
                  <dd className="text-xs text-ink-soft">{analysis.extremes.coldestDay ? formatIsoDate(analysis.extremes.coldestDay.date) : '—'}</dd>
                </div>
                <div className="inset-field p-3">
                  <dt className="flex items-center gap-1.5 text-[0.66rem] font-semibold uppercase tracking-wide text-ink-soft">
                    <CloudRain size={12} aria-hidden="true" /> {t('Wettest day', 'सबसे अधिक वर्षा वाला दिन')}
                  </dt>
                  <dd className="mono mt-1 text-lg font-semibold text-ink">{analysis.extremes.wettestDay ? `${formatNumber(analysis.extremes.wettestDay.value, 1)} mm` : '—'}</dd>
                  <dd className="text-xs text-ink-soft">{analysis.extremes.wettestDay ? formatIsoDate(analysis.extremes.wettestDay.date) : '—'}</dd>
                </div>
              </dl>
              <p className="mt-3 text-xs leading-relaxed text-ink-soft">
                {t(
                  'Extremes come from daily values in the selected range. A single extreme day is weather, not climate — use the multi-year summaries above to describe climate.',
                  'चरम मान चयनित अवधि के दैनिक मानों से हैं। एक चरम दिन मौसम है, जलवायु नहीं — जलवायु बताने के लिए ऊपर के बहु-वर्षीय सारांश देखिए।',
                )}
              </p>
            </div>
          </section>

          {/* Anomalies: temperature + rainfall */}
          <section className="grid gap-4 xl:grid-cols-2">
            <div className="card p-4 sm:p-5">
              <h2 className="text-base font-semibold text-ink">
                {t('Temperature anomalies', 'तापमान विसंगतियाँ')}{' '}
                <span className="font-normal text-ink-soft">({t('baseline', 'आधार')} {baselineStart}–{baselineEnd})</span>
              </h2>
              {analysis.tempAnomaly.baselineMean === null ? (
                <p className="mt-2 text-sm text-ink-soft">
                  {t(
                    `No complete years fall inside the baseline ${baselineStart}–${baselineEnd} in this range, so anomalies cannot be computed. Choose a baseline inside ${startYear}–${endYear}.`,
                    `इस अवधि में आधार ${baselineStart}–${baselineEnd} में कोई पूर्ण वर्ष नहीं है, इसलिए विसंगतियाँ नहीं निकाली जा सकतीं। ${startYear}–${endYear} के भीतर आधार चुनिए।`,
                  )}
                </p>
              ) : (
                <>
                  <p className="mt-2 text-sm leading-relaxed text-ink-soft">
                    {t('Baseline mean', 'आधार औसत')} <span className="mono font-semibold text-ink">{formatNumber(analysis.tempAnomaly.baselineMean, 2)} °C</span>{' '}
                    ({analysis.tempAnomaly.baselineYearCount} {t('complete years', 'पूर्ण वर्ष')}).{' '}
                    {t('Anomaly = annual mean − baseline mean. Recent years compared with this baseline:', 'विसंगति = वार्षिक औसत − आधार औसत। इस आधार से हाल के वर्षों की तुलना:')}
                  </p>
                  <ul className="mt-3 grid gap-2 sm:grid-cols-2">
                    {analysis.tempAnomaly.points
                      .filter((p) => p.year >= Math.max(baselineEnd + 1, endYear - 9))
                      .slice(-10)
                      .map((p) => (
                        <li key={p.year} className="inset-field flex items-center justify-between gap-2 px-3 py-1.5 text-sm">
                          <span className="mono text-ink-soft">{p.year}</span>
                          <span className="mono font-semibold text-ink">{formatNumber(p.value, 2)} °C</span>
                          <span className={classNames('mono badge', p.anomaly >= 0 ? 'bg-warn-soft text-warn-ink' : 'bg-info-soft text-info-ink')}>
                            {formatSigned(p.anomaly, 2)} °C
                          </span>
                        </li>
                      ))}
                  </ul>
                  {analysis.tempAnomaly.points.filter((p) => p.year >= Math.max(baselineEnd + 1, endYear - 9)).length === 0 ? (
                    <p className="mt-2 text-xs text-ink-soft">{t('No complete years after the baseline in this range.', 'इस अवधि में आधार के बाद कोई पूर्ण वर्ष नहीं।')}</p>
                  ) : null}
                </>
              )}
              <p className="mt-3 flex items-start gap-1.5 text-xs leading-relaxed text-ink-soft">
                <Info size={13} className="mt-0.5 shrink-0" aria-hidden="true" />
                <span>
                  {t('An anomaly is a comparison, not an error. Changing the baseline changes the anomaly, so the baseline is always shown with it.', 'विसंगति एक तुलना है, त्रुटि नहीं। आधार बदलने से विसंगति बदलती है, इसलिए आधार सदैव साथ दिखाया जाता है।')}{' '}
                  <GlossaryTerm id="anomaly">{t('What is an anomaly?', 'विसंगति क्या है?')}</GlossaryTerm>
                </span>
              </p>
            </div>

            <div className="card p-4 sm:p-5">
              <h2 className="text-base font-semibold text-ink">
                {t('Rainfall anomalies', 'वर्षा विसंगतियाँ')}{' '}
                <span className="font-normal text-ink-soft">({t('baseline', 'आधार')} {baselineStart}–{baselineEnd})</span>
              </h2>
              {analysis.rainAnomaly.baselineMean === null ? (
                <p className="mt-2 text-sm text-ink-soft">
                  {t(
                    `No complete years fall inside the baseline ${baselineStart}–${baselineEnd} in this range, so rainfall anomalies cannot be computed.`,
                    `इस अवधि में आधार ${baselineStart}–${baselineEnd} में कोई पूर्ण वर्ष नहीं है, इसलिए वर्षा विसंगतियाँ नहीं निकाली जा सकतीं।`,
                  )}
                </p>
              ) : (
                <>
                  <p className="mt-2 text-sm leading-relaxed text-ink-soft">
                    {t('Baseline mean annual rainfall', 'आधार औसत वार्षिक वर्षा')} <span className="mono font-semibold text-ink">{formatNumber(analysis.rainAnomaly.baselineMean, 1)} mm</span>{' '}
                    ({analysis.rainAnomaly.baselineYearCount} {t('complete years', 'पूर्ण वर्ष')}).{' '}
                    {t('Each year’s total rainfall is compared with this baseline mean.', 'हर वर्ष की कुल वर्षा की तुलना इस आधार औसत से की गई है।')}
                  </p>
                  <ul className="mt-3 grid gap-2 sm:grid-cols-2">
                    {analysis.rainAnomaly.points
                      .filter((p) => p.year >= Math.max(baselineEnd + 1, endYear - 9))
                      .slice(-10)
                      .map((p) => (
                        <li key={p.year} className="inset-field flex items-center justify-between gap-2 px-3 py-1.5 text-sm">
                          <span className="mono text-ink-soft">{p.year}</span>
                          <span className="mono font-semibold text-ink">{formatNumber(p.value, 0)} mm</span>
                          <span className={classNames('mono badge', p.anomaly >= 0 ? 'bg-success-soft text-success-ink' : 'bg-warn-soft text-warn-ink')}>
                            {p.percentAnomaly !== null ? `${formatSigned(p.percentAnomaly, 1)}%` : `${formatSigned(p.anomaly, 0)} mm`}
                          </span>
                        </li>
                      ))}
                  </ul>
                  <p className="mt-3 text-xs leading-relaxed text-ink-soft">
                    {t(
                      'Percent anomaly = (annual total − baseline mean) ÷ baseline mean × 100. Year-to-year rainfall is highly variable, so a single dry or wet year is not a trend.',
                      'प्रतिशत विसंगति = (वार्षिक कुल − आधार औसत) ÷ आधार औसत × 100। वर्ष-दर-वर्ष वर्षा बहुत परिवर्तनशील होती है, इसलिए एक शुष्क या गीला वर्ष प्रवृत्ति नहीं है।',
                    )}
                  </p>
                </>
              )}
            </div>
          </section>

          {/* Missing data & completeness */}
          <section className="card p-4 sm:p-5">
            <h2 className="mb-3 flex items-center gap-2 text-base font-semibold text-ink">
              <AlertTriangle size={17} className="text-warn" aria-hidden="true" />
              {t('Missing data & completeness', 'अनुपलब्ध डेटा और पूर्णता')}
            </h2>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {(
                [
                  ['tmean', 'Mean temp', 'औसत तापमान'],
                  ['tmax', 'Max temp', 'अधिकतम तापमान'],
                  ['tmin', 'Min temp', 'न्यूनतम तापमान'],
                  ['precip', 'Rainfall', 'वर्षा'],
                ] as const
              ).map(([key, en, hi]) => (
                <div key={key} className="inset-field px-3 py-2">
                  <p className="text-[0.64rem] font-semibold uppercase tracking-wide text-ink-soft">{t(en, hi)}</p>
                  <p className="mono mt-0.5 text-lg font-semibold text-ink">{analysis.missing[key]}</p>
                  <p className="text-[0.66rem] text-ink-soft">{t('missing days', 'अनुपलब्ध दिन')}</p>
                </div>
              ))}
            </div>
            <p className="mt-3 text-xs leading-relaxed text-ink-soft">
              {t(
                `${analysis.missing.totalDays} calendar days in range. A year is complete for temperature (or rainfall) only when every day has a value for that variable; incomplete years are left out of trends, anomalies and averages. Missing values are never replaced with zero.`,
                `अवधि में ${analysis.missing.totalDays} कैलेंडर दिन। कोई वर्ष तापमान (या वर्षा) के लिए तभी पूर्ण है जब उस चर का हर दिन उपलब्ध हो; अपूर्ण वर्ष प्रवृत्ति, विसंगति और औसत से बाहर रहते हैं। अनुपलब्ध मान कभी शून्य से नहीं बदले जाते।`,
              )}
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs">
              <span className={analysis.missing.tmean === 0 && analysis.missing.precip === 0 ? 'badge bg-success-soft text-success-ink' : 'badge bg-warn-soft text-warn-ink'}>
                <CheckCircle2 size={12} aria-hidden="true" />
                {analysis.missing.tmean === 0 && analysis.missing.precip === 0
                  ? t('No missing temperature or rainfall days in this range', 'इस अवधि में तापमान या वर्षा का कोई दिन अनुपलब्ध नहीं')
                  : t('Some days are missing in this range', 'इस अवधि में कुछ दिन अनुपलब्ध हैं')}
              </span>
              <span className="text-ink-soft">
                {t('Rainy day = day with rainfall ≥', 'वर्षा दिवस = वह दिन जिसमें वर्षा ≥')} {RAINY_DAY_MM} mm (<GlossaryTerm id="rainy-day">IMD</GlossaryTerm>)
              </span>
            </div>
          </section>

          {/* Annual table */}
          <section className="card min-w-0 p-4 sm:p-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-ink">{t(`Annual summary · ${cityName}`, `वार्षिक सारांश · ${cityName}`)}</h2>
              <span className="text-xs text-ink-soft">
                {t('Scroll for more years · incomplete years are flagged', 'अधिक वर्षों के लिए स्क्रॉल करें · अपूर्ण वर्ष चिह्नित हैं')}
              </span>
            </div>
            <div className="scroll-area max-h-[26rem] overflow-auto rounded-xl border border-line/60" tabIndex={0} role="region" aria-label={t('Annual summary table (scrollable)', 'वार्षिक सारांश तालिका (स्क्रॉल करने योग्य)')}>
              <table className="table-sci" data-testid="annual-table">
                <thead className="sticky top-0 z-10 bg-surface-2">
                  <tr>
                    <th scope="col">{t('Year', 'वर्ष')}</th>
                    <th scope="col">{t('Mean °C', 'औसत °C')}</th>
                    <th scope="col">{t('Mean max °C', 'औसत अधिकतम °C')}</th>
                    <th scope="col">{t('Mean min °C', 'औसत न्यूनतम °C')}</th>
                    <th scope="col">{t('Rainfall mm', 'वर्षा मिमी')}</th>
                    <th scope="col">{t('Rainy days', 'वर्षा दिवस')}</th>
                    <th scope="col">{t('Completeness', 'पूर्णता')}</th>
                  </tr>
                </thead>
                <tbody>
                  {analysis.annual.map((r) => (
                    <tr key={r.year}>
                      <th scope="row" className="mono text-left font-semibold">{r.year}</th>
                      <td className="mono">{formatNumber(r.meanTemp, 2)}{!r.tempComplete ? ' †' : ''}</td>
                      <td className="mono">{formatNumber(r.meanTempMax, 2)}{!r.tempComplete ? ' †' : ''}</td>
                      <td className="mono">{formatNumber(r.meanTempMin, 2)}{!r.tempComplete ? ' †' : ''}</td>
                      <td className="mono">{formatNumber(r.precipTotal, 1)}{!r.precipComplete ? ' †' : ''}</td>
                      <td className="mono">{r.precipComplete ? r.rainyDays : `${r.rainyDays} †`}</td>
                      <td>
                        {r.tempComplete && r.precipComplete ? (
                          <span className="badge bg-success-soft text-success-ink">{t('Complete', 'पूर्ण')}</span>
                        ) : (
                          <span className="badge bg-warn-soft text-warn-ink">
                            {t('Partial', 'आंशिक')}
                            {r.tempMissingDays > 0 ? ` · ${r.tempMissingDays} ${t('temp missing', 'तापमान अनुपलब्ध')}` : ''}
                            {r.precipMissingDays > 0 ? ` · ${r.precipMissingDays} ${t('rain missing', 'वर्षा अनुपलब्ध')}` : ''}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-ink-soft">
              † {t('Partial year: at least one day is missing for that variable. Partial years are excluded from averages, trends and anomalies.', 'आंशिक वर्ष: उस चर का कम से कम एक दिन अनुपलब्ध है। आंशिक वर्ष औसत, प्रवृत्ति और विसंगति से बाहर रहते हैं।')}{' '}
              {t('Annual mean temperature is the arithmetic mean of daily means; annual rainfall is the sum of daily rainfall totals.', 'वार्षिक औसत तापमान दैनिक औसतों का अंकगणितीय औसत है; वार्षिक वर्षा दैनिक वर्षा कुलों का योग है।')}
            </p>
          </section>

          {/* Provenance */}
          <section className="card-flat p-4 text-xs leading-relaxed text-ink-soft sm:p-5">
            <h2 className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-ink">
              <WifiOff size={14} aria-hidden="true" /> {t('About this data', 'इस डेटा के बारे में')}
            </h2>
            <p>
              <strong className="text-ink">{climate.source.provider}</strong> · {climate.source.underlyingModel} · {climate.source.attribution} · {climate.source.licence}.{' '}
              {t('Snapshot retrieved', 'स्नैपशॉट प्राप्त')} {formatDateTimeUtc(climate.retrieval.retrievedAt)}.
            </p>
            <p className="mt-1.5">
              {t(
                'The lab works fully offline from the bundled snapshot. A live request asks Open-Meteo for the selected city and range and replaces the displayed values only if it succeeds. Current weather above describes conditions now from a forecast model and is never used as evidence of climate change.',
                'लैब बंडल स्नैपशॉट से पूरी तरह ऑफ़लाइन काम करती है। लाइव अनुरोध Open-Meteo से चयनित शहर और अवधि माँगता है और केवल सफल होने पर दिखाए मान बदलता है। ऊपर का वर्तमान मौसम पूर्वानुमान मॉडल से अभी की स्थिति बताता है और जलवायु परिवर्तन के साक्ष्य के रूप में कभी उपयोग नहीं होता।',
              )}
            </p>
          </section>
        </>
      ) : null}
    </div>
  );
}
