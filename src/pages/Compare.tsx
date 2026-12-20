/** Compare Studio — side-by-side comparison of cities, time periods and exoplanets. */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CloudSun, Globe2, Orbit, RotateCcw, X } from 'lucide-react';
import type { AnnualClimateRecord, CityDaily } from '../types';
import { readIntParam, usePageTitle, useUi } from '../app/hooks';
import { useActivity, useCompareStore, useDataStore } from '../app/store';
import { aggregateAnnual, aggregateMonthlyByYear, computeTrend } from '../engine/statistics/climate';
import { mean } from '../engine/statistics/core';
import { earthReferenceAsPlanet, getPlanet } from '../engine/space/exoplanets';
import { CompareYearsChart, SimpleBarChart, TwoPeriodChart } from '../components/charts';
import { PlanetSizeComparison, PlanetVisual } from '../components/spaceVisuals';
import { CitySelect, SegmentedControl, YearSelect } from '../components/controls';
import { EmptyState, ErrorState, LoadingBlock } from '../components/ui';
import { classNames, formatCount, formatNumber, formatSigned } from '../utils/format';
import { localCityName } from '../engine/explanations/helpers';

type Tab = 'cities' | 'periods' | 'planets';

function periodStats(annual: AnnualClimateRecord[]) {
  const temp = annual.filter((r) => r.tempComplete && r.meanTemp !== null);
  const rain = annual.filter((r) => r.precipComplete && r.precipTotal !== null);
  return {
    tempYears: temp.length,
    rainYears: rain.length,
    meanTemp: mean(temp.map((r) => r.meanTemp)),
    meanRain: mean(rain.map((r) => r.precipTotal)),
    meanRainyDays: mean(rain.map((r) => r.rainyDays)),
    tempTrend: computeTrend(annual, 'meanTemp'),
    rainTrend: computeTrend(annual, 'precipTotal'),
  };
}

/* ------------------------- Monthly heatmap pair -------------------------- */

function CityHeatmapPair({
  climate,
  cityA,
  cityB,
  start,
  end,
}: {
  climate: { dates: readonly string[] };
  cityA: CityDaily;
  cityB: CityDaily;
  start: number;
  end: number;
}) {
  const { t, language } = useUi();
  const [metric, setMetric] = useState<'meanTemp' | 'precipTotal'>('meanTemp');
  const cellsA = useMemo(() => aggregateMonthlyByYear(cityA, climate.dates, start, end, metric), [cityA, climate.dates, start, end, metric]);
  const cellsB = useMemo(() => aggregateMonthlyByYear(cityB, climate.dates, start, end, metric), [cityB, climate.dates, start, end, metric]);
  const allVals = [...cellsA, ...cellsB].filter((c) => c.complete && c.value !== null).map((c) => c.value as number);
  const min = allVals.length ? Math.min(...allVals) : 0;
  const max = allVals.length ? Math.max(...allVals) : 1;
  const span = Math.max(0.0001, max - min);
  const years = Array.from({ length: Math.max(0, end - start + 1) }, (_, i) => start + i);
  const months = ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'];
  const tone = (value: number | null, complete: boolean) => {
    if (!complete || value === null) {
      return { background: 'repeating-linear-gradient(135deg, rgba(92,110,128,0.14) 0 3px, transparent 3px 6px)' };
    }
    const f = (value - min) / span;
    if (metric === 'meanTemp') {
      return { backgroundColor: `hsl(${Math.round(214 - f * 196)}, 58%, ${Math.round(74 - f * 30)}%)` };
    }
    return { backgroundColor: `rgba(33, 134, 125, ${(0.14 + f * 0.8).toFixed(2)})` };
  };
  const unit = metric === 'meanTemp' ? '°C' : 'mm';

  const panel = (city: CityDaily, cells: typeof cellsA) => {
    const byKey = new Map(cells.map((c) => [`${c.year}-${c.month}`, c]));
    return (
      <div className="min-w-0 flex-1">
        <p className="mb-1.5 text-xs font-semibold text-ink">{localCityName(city.id, city.name, language)}</p>
        <div className="grid gap-px" style={{ gridTemplateColumns: '1.7rem repeat(12, minmax(0, 1fr))' }}>
          <span />
          {months.map((m, i) => (
            <span key={i} className="text-center text-[0.58rem] font-medium text-ink-soft">{m}</span>
          ))}
          {years.map((year) => (
            <div key={year} className="contents">
              <span className="mono self-center text-[0.58rem] text-ink-soft">{String(year).slice(2)}</span>
              {Array.from({ length: 12 }, (_, i) => i + 1).map((month) => {
                const cell = byKey.get(`${year}-${month}`);
                const cellValue = cell?.complete && cell.value !== null ? cell.value : null;
                const ok = cellValue !== null;
                return (
                  <span
                    key={month}
                    className="h-2.5 rounded-[2px]"
                    style={tone(cellValue, ok)}
                    title={`${year}-${String(month).padStart(2, '0')}: ${cellValue !== null ? `${formatNumber(cellValue, metric === 'meanTemp' ? 1 : 0)} ${unit}` : t('incomplete month', 'अपूर्ण माह')}`}
                  />
                );
              })}
            </div>
          ))}
        </div>
      </div>
    );
  };

  return (
    <section className="card min-w-0 p-4 sm:p-5" aria-label={t('Monthly climate heatmaps', 'मासिक जलवायु हीटमैप')}>
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold text-ink">{t('Monthly climate heatmaps', 'मासिक जलवायु हीटमैप')}</h2>
          <p className="text-[0.68rem] text-ink-soft">{t('Both cities share one colour scale; hatched cells are incomplete months.', 'दोनों शहर एक ही रंग-पैमाने पर; धारीदार कोष्ठ अपूर्ण माह हैं।')}</p>
        </div>
        <SegmentedControl
          label={t('Heatmap variable', 'हीटमैप चर')}
          value={metric}
          onChange={setMetric}
          size="sm"
          options={[
            { value: 'meanTemp', label: t('Temperature', 'तापमान') },
            { value: 'precipTotal', label: t('Rainfall', 'वर्षा') },
          ]}
        />
      </div>
      <div className="grid gap-4 lg:grid-cols-2" role="img" aria-label={t(`Year by month ${metric === 'meanTemp' ? 'mean temperature' : 'rainfall total'} grids for ${cityA.name} and ${cityB.name}, ${start}–${end}, shared scale`, `${cityA.name} और ${cityB.name} के वर्ष-वार मासिक ${metric === 'meanTemp' ? 'औसत तापमान' : 'वर्षा कुल'} ग्रिड, ${start}–${end}, साझा पैमाना`)}>
        {panel(cityA, cellsA)}
        {panel(cityB, cellsB)}
      </div>
      <div className="mt-2.5 flex items-center gap-2 text-[0.64rem] text-ink-soft">
        <span className="mono">{formatNumber(min, metric === 'meanTemp' ? 1 : 0)} {unit}</span>
        <span className="h-2 flex-1 rounded-full" style={{ background: metric === 'meanTemp' ? 'linear-gradient(90deg, hsl(214,58%,74%), hsl(116,58%,59%), hsl(18,58%,44%))' : 'linear-gradient(90deg, rgba(33,134,125,0.14), rgba(33,134,125,0.94))' }} aria-hidden="true" />
        <span className="mono">{formatNumber(max, metric === 'meanTemp' ? 1 : 0)} {unit}</span>
      </div>
    </section>
  );
}

/* --------------------------------- Page ---------------------------------- */

export default function ComparePage() {
  const { t, language } = useUi();
  const [searchParams, setSearchParams] = useSearchParams();
  const climate = useDataStore((s) => s.climate);
  const exoplanets = useDataStore((s) => s.exoplanets);
  const climateStatus = useDataStore((s) => s.climateStatus);
  const exoplanetStatus = useDataStore((s) => s.exoplanetStatus);
  const ensureClimate = useDataStore((s) => s.ensureClimate);
  const ensureExoplanets = useDataStore((s) => s.ensureExoplanets);
  const addRecent = useActivity((s) => s.addRecent);

  const selectedPlanets = useCompareStore((s) => s.planetSelection);
  const removePlanet = useCompareStore((s) => s.removePlanet);
  const resetPlanets = useCompareStore((s) => s.resetPlanets);

  usePageTitle(t('Compare Studio', 'तुलना स्टूडियो'));

  useEffect(() => {
    void ensureClimate();
    void ensureExoplanets();
  }, [ensureClimate, ensureExoplanets]);

  const rawTab = searchParams.get('tab');
  const tab: Tab = rawTab === 'periods' || rawTab === 'planets' ? rawTab : 'cities';
  const [includeEarth, setIncludeEarth] = useState(true);
  const [syncYear, setSyncYear] = useState<string | null>(null);
  const [scaleMode, setScaleMode] = useState<'proportional' | 'zoomed'>('proportional');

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

  useEffect(() => {
    addRecent({ kind: 'dataset', title: t('Compare Studio', 'तुलना स्टूडियो'), route: `/compare?tab=${tab}` });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab]);

  /* ------------------------------ Cities tab ----------------------------- */

  const minYear = climate ? Number(climate.dates[0].slice(0, 4)) : 1991;
  const maxYear = climate ? Number(climate.dates[climate.dates.length - 1].slice(0, 4)) : 2025;
  const cities = climate?.cities ?? [];
  const cityAId = cities.find((c) => c.id === searchParams.get('a'))?.id ?? 'jamshedpur';
  const fallbackB = cities.find((c) => c.id !== cityAId)?.id ?? 'ranchi';
  let cityBId = cities.find((c) => c.id === searchParams.get('b'))?.id ?? fallbackB;
  if (cityBId === cityAId) cityBId = fallbackB;
  let cStart = readIntParam(searchParams, 'start', minYear, minYear, maxYear);
  let cEnd = readIntParam(searchParams, 'end', maxYear, minYear, maxYear);
  if (cStart > cEnd) [cStart, cEnd] = [cEnd, cStart];

  const cityA = cities.find((c) => c.id === cityAId);
  const cityB = cities.find((c) => c.id === cityBId);

  const cityComparison = useMemo(() => {
    if (!climate || !cityA || !cityB) return null;
    const annualA = aggregateAnnual(cityA, climate.dates, cStart, cEnd);
    const annualB = aggregateAnnual(cityB, climate.dates, cStart, cEnd);
    const byYearB = new Map(annualB.map((r) => [r.year, r]));
    const sharedRain = annualA.filter((r) => r.precipComplete && r.precipTotal !== null && byYearB.get(r.year)?.precipComplete && (byYearB.get(r.year)?.precipTotal ?? null) !== null);
    const wetterA = sharedRain.filter((r) => (r.precipTotal ?? 0) > (byYearB.get(r.year)?.precipTotal ?? 0)).length;
    return { annualA, annualB, statsA: periodStats(annualA), statsB: periodStats(annualB), sharedRain: sharedRain.length, wetterA, wetterB: sharedRain.length - wetterA };
  }, [climate, cityA, cityB, cStart, cEnd]);

  /* ----------------------------- Periods tab ----------------------------- */

  const cityId = cities.find((c) => c.id === searchParams.get('pcity'))?.id ?? 'jamshedpur';
  let p1s = readIntParam(searchParams, 'p1s', 1991, minYear, maxYear);
  let p1e = readIntParam(searchParams, 'p1e', Math.min(2005, maxYear), minYear, maxYear);
  let p2s = readIntParam(searchParams, 'p2s', Math.max(minYear, maxYear - 14), minYear, maxYear);
  let p2e = readIntParam(searchParams, 'p2e', maxYear, minYear, maxYear);
  if (p1s > p1e) [p1s, p1e] = [p1e, p1s];
  if (p2s > p2e) [p2s, p2e] = [p2e, p2s];
  const pCity = cities.find((c) => c.id === cityId);

  const periodComparison = useMemo(() => {
    if (!climate || !pCity) return null;
    const annualAll = aggregateAnnual(pCity, climate.dates, minYear, maxYear);
    const first = annualAll.filter((r) => r.year >= p1s && r.year <= p1e);
    const second = annualAll.filter((r) => r.year >= p2s && r.year <= p2e);
    return {
      first: periodStats(first),
      second: periodStats(second),
      chartTemp: annualAll.map((r) => ({
        year: String(r.year),
        first: r.tempComplete && r.year >= p1s && r.year <= p1e ? r.meanTemp : null,
        second: r.tempComplete && r.year >= p2s && r.year <= p2e ? r.meanTemp : null,
      })),
    };
  }, [climate, pCity, minYear, maxYear, p1s, p1e, p2s, p2e]);

  /* ----------------------------- Planets tab ----------------------------- */

  const selectedRows = useMemo(() => {
    if (!exoplanets) return [];
    const rows = selectedPlanets.map((name) => getPlanet(exoplanets.planets, name)).filter((p): p is NonNullable<typeof p> => Boolean(p));
    if (includeEarth) rows.push(earthReferenceAsPlanet(exoplanets.earthReference));
    return rows;
  }, [exoplanets, selectedPlanets, includeEarth]);

  const selectedNameA = cityA ? localCityName(cityA.id, cityA.name, language) : '';
  const selectedNameB = cityB ? localCityName(cityB.id, cityB.name, language) : '';

  const climateLoading = climateStatus === 'idle' || climateStatus === 'loading';
  const exoLoading = exoplanetStatus === 'idle' || exoplanetStatus === 'loading';
  const needsClimate = tab !== 'planets';
  const loadError = needsClimate ? (climateStatus === 'error' ? 'climate' : null) : exoplanetStatus === 'error' ? 'exo' : null;

  return (
    <div className="page-enter">
      <header className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <p className="sci-label mb-1">{t('Studio', 'स्टूडियो')}</p>
          <h1 className="h-page text-ink">{t('Compare Studio', 'तुलना स्टूडियो')}</h1>
        </div>
        <SegmentedControl<Tab>
          label={t('Comparison type', 'तुलना प्रकार')}
          value={tab}
          onChange={(next) => update({ tab: next === 'cities' ? null : next })}
          options={[
            { value: 'cities', label: t('Two cities', 'दो शहर') },
            { value: 'periods', label: t('Two periods', 'दो अवधियाँ') },
            { value: 'planets', label: t('Exoplanets', 'बाह्यग्रह') },
          ]}
        />
      </header>

      {loadError ? (
        <ErrorState
          message={t('The dataset needed for this comparison could not be loaded.', 'इस तुलना के लिए आवश्यक डेटासेट लोड नहीं हो सका।')}
          onRetry={() => void (loadError === 'climate' ? useDataStore.getState().retryClimate() : useDataStore.getState().retryExoplanets())}
        />
      ) : null}

      {tab === 'cities' ? (
        (climateLoading || !climate) && !loadError ? (
          <LoadingBlock />
        ) : climate && cityA && cityB && cityComparison ? (
          <div className="space-y-4">
            <section className="card min-w-0 p-3.5 sm:p-4" aria-label={t('City comparison controls', 'शहर तुलना नियंत्रण')}>
              <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
                <CitySelect label={t('City A', 'शहर A')} value={cityAId} onChange={(id) => update({ a: id })} cities={cities} />
                <CitySelect label={t('City B', 'शहर B')} value={cityBId} onChange={(id) => update({ b: id })} cities={cities} excludeId={cityAId} />
                <YearSelect label={t('Start year', 'आरंभ वर्ष')} value={cStart} onChange={(y) => update({ start: String(y) })} min={minYear} max={maxYear} />
                <YearSelect label={t('End year', 'अंतिम वर्ष')} value={cEnd} onChange={(y) => update({ end: String(y) })} min={minYear} max={maxYear} />
              </div>
            </section>

            {/* Dual city headline */}
            <section className="grid gap-3 md:grid-cols-2" aria-label={t('City headline comparison', 'शहर मुख्य तुलना')}>
              {[
                { city: cityA, stats: cityComparison.statsA, name: selectedNameA, tone: 'border-l-[3px] border-l-[#3C66A8]' },
                { city: cityB, stats: cityComparison.statsB, name: selectedNameB, tone: 'border-l-[3px] border-l-[#A66B21]' },
              ].map(({ city, stats, name, tone }) => (
                <div key={city.id} className={classNames('card min-w-0 p-4', tone)}>
                  <div className="flex items-baseline justify-between gap-2">
                    <h2 className="text-lg font-bold tracking-tight text-ink">{name}</h2>
                    <span className="text-[0.68rem] text-ink-soft">{city.state}</span>
                  </div>
                  <div className="mt-2.5 grid grid-cols-2 gap-3">
                    <div>
                      <p className="sci-label">{t('Mean temperature', 'औसत तापमान')}</p>
                      <p className="mono mt-0.5 text-[1.65rem] font-semibold leading-none text-ink">{stats.meanTemp !== null ? `${formatNumber(stats.meanTemp, 2)}°C` : '—'}</p>
                      <p className="mt-1 text-[0.68rem] text-ink-soft">{t('trend', 'प्रवृत्ति')} {stats.tempTrend?.slopePerDecade !== undefined && stats.tempTrend !== null ? `${formatSigned(stats.tempTrend.slopePerDecade, 2)} °C/dec` : '—'}</p>
                    </div>
                    <div>
                      <p className="sci-label">{t('Mean annual rainfall', 'औसत वार्षिक वर्षा')}</p>
                      <p className="mono mt-0.5 text-[1.65rem] font-semibold leading-none text-ink">{stats.meanRain !== null ? `${formatNumber(stats.meanRain, 1)}` : '—'}<span className="ml-1 text-xs font-medium text-ink-soft">mm</span></p>
                      <p className="mt-1 text-[0.68rem] text-ink-soft">{stats.meanRainyDays !== null ? `${formatNumber(stats.meanRainyDays, 1)} ${t('rainy days/yr', 'वर्षा दिवस/वर्ष')}` : '—'}</p>
                    </div>
                  </div>
                </div>
              ))}
            </section>

            <section className="grid gap-3 sm:grid-cols-3" aria-label={t('Differences at a glance', 'अंतर एक नज़र में')}>
              {[
                {
                  label: t('Temperature difference (A − B)', 'तापमान अंतर (A − B)'),
                  value: cityComparison.statsA.meanTemp !== null && cityComparison.statsB.meanTemp !== null ? `${formatSigned(cityComparison.statsA.meanTemp - cityComparison.statsB.meanTemp, 2)} °C` : '—',
                },
                {
                  label: t('Rainfall difference (A − B)', 'वर्षा अंतर (A − B)'),
                  value: cityComparison.statsA.meanRain !== null && cityComparison.statsB.meanRain !== null ? `${formatSigned(cityComparison.statsA.meanRain - cityComparison.statsB.meanRain, 1)} mm` : '—',
                },
                {
                  label: t('Wetter years', 'अधिक वर्षा वाले वर्ष'),
                  value: cityComparison.sharedRain > 0 ? `${cityComparison.wetterA} – ${cityComparison.wetterB}` : '—',
                  hint: t(`of ${cityComparison.sharedRain} shared complete years`, `${cityComparison.sharedRain} साझा पूर्ण वर्षों में`),
                },
              ].map((item) => (
                <div key={item.label} className="surface-soft min-w-0 px-3.5 py-3">
                  <p className="sci-label">{item.label}</p>
                  <p className="mono mt-1 text-xl font-semibold leading-none text-ink">{item.value}</p>
                  {item.hint ? <p className="mt-1 text-[0.66rem] text-ink-soft">{item.hint}</p> : null}
                </div>
              ))}
            </section>

            <section className="card min-w-0 p-4" aria-label={t('City metrics at a glance', 'शहर माप एक नज़र में')}>
              <h2 className="mb-2.5 text-sm font-semibold">{t('At a glance', 'एक नज़र में')}</h2>
              <div className="grid gap-4 md:grid-cols-3">
                {[
                  { label: t('Mean temperature (°C)', 'औसत तापमान (°C)'), a: cityComparison.statsA.meanTemp as number | null, b: cityComparison.statsB.meanTemp as number | null, digits: 2, unit: '°C' },
                  { label: t('Mean annual rainfall (mm)', 'औसत वार्षिक वर्षा (मिमी)'), a: cityComparison.statsA.meanRain as number | null, b: cityComparison.statsB.meanRain as number | null, digits: 1, unit: 'mm' },
                  { label: t('Rainy days per year', 'वर्षा दिवस प्रति वर्ष'), a: cityComparison.statsA.meanRainyDays as number | null, b: cityComparison.statsB.meanRainyDays as number | null, digits: 1, unit: '' },
                ].map((metric) => {
                  const max = Math.max(metric.a ?? 0, metric.b ?? 0);
                  const rows = [
                    { name: selectedNameA, value: metric.a, tone: 'bg-accent-2' },
                    { name: selectedNameB, value: metric.b, tone: 'bg-warn' },
                  ];
                  return (
                    <div key={metric.label} className="min-w-0">
                      <h3 className="text-[0.68rem] font-semibold uppercase tracking-wide text-ink-soft">{metric.label}</h3>
                      <div className="mt-2 space-y-2">
                        {rows.map((row) => (
                          <div key={row.name} className="min-w-0">
                            <div className="flex items-baseline justify-between gap-2 text-xs">
                              <span className="truncate font-medium text-ink">{row.name}</span>
                              <span className="mono shrink-0 font-semibold text-ink">
                                {row.value !== null ? `${formatNumber(row.value, metric.digits)}${metric.unit ? ` ${metric.unit}` : ''}` : '—'}
                              </span>
                            </div>
                            <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-surface-2" aria-hidden="true">
                              {row.value !== null && max > 0 ? <div className={`h-full rounded-full ${row.tone}`} style={{ width: `${Math.max(1.5, (row.value / max) * 100)}%` }} /> : null}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            <section className="grid gap-4 xl:grid-cols-2" aria-label={t('Synchronized city charts', 'समकालिक शहर चार्ट')}>
              <CompareYearsChart
                data={cityComparison.annualA.map((r, i) => ({
                  year: String(r.year),
                  a: r.tempComplete ? r.meanTemp : null,
                  b: cityComparison.annualB[i]?.tempComplete ? cityComparison.annualB[i].meanTemp : null,
                }))}
                aName={selectedNameA}
                bName={selectedNameB}
                unit="°C"
                mode="line"
                title={t('Annual mean temperature — side by side', 'वार्षिक औसत तापमान — साथ-साथ')}
                summary={t(
                  `Line chart of annual mean temperature (°C) for ${cityA.name} and ${cityB.name}, ${cStart}–${cEnd}. Mean temperatures: ${cityA.name} ${formatNumber(cityComparison.statsA.meanTemp, 2)} °C, ${cityB.name} ${formatNumber(cityComparison.statsB.meanTemp, 2)} °C.`,
                  `${cityA.name} और ${cityB.name} के वार्षिक औसत तापमान (°C) की रेखा, ${cStart}–${cEnd}। औसत तापमान: ${cityA.name} ${formatNumber(cityComparison.statsA.meanTemp, 2)} °C, ${cityB.name} ${formatNumber(cityComparison.statsB.meanTemp, 2)} °C।`,
                )}
                filename={`compare-temperature-${cityA.name}-${cityB.name}`}
                syncYear={syncYear}
                onSyncYear={setSyncYear}
              />
              <CompareYearsChart
                data={cityComparison.annualA.map((r, i) => ({
                  year: String(r.year),
                  a: r.precipComplete ? r.precipTotal : null,
                  b: cityComparison.annualB[i]?.precipComplete ? cityComparison.annualB[i].precipTotal : null,
                }))}
                aName={selectedNameA}
                bName={selectedNameB}
                unit="mm"
                mode="bar"
                title={t('Annual rainfall totals — side by side', 'वार्षिक वर्षा कुल — साथ-साथ')}
                summary={t(
                  `Grouped annual rainfall totals (mm) for ${cityA.name} and ${cityB.name}, ${cStart}–${cEnd}. Mean annual totals: ${cityA.name} ${formatNumber(cityComparison.statsA.meanRain, 1)} mm, ${cityB.name} ${formatNumber(cityComparison.statsB.meanRain, 1)} mm. Each bar is the sum of daily rainfall for that year.`,
                  `${cityA.name} और ${cityB.name} के वार्षिक वर्षा कुल (मिमी), ${cStart}–${cEnd}। औसत वार्षिक कुल: ${cityA.name} ${formatNumber(cityComparison.statsA.meanRain, 1)} मिमी, ${cityB.name} ${formatNumber(cityComparison.statsB.meanRain, 1)} मिमी। हर स्तंभ उस वर्ष की दैनिक वर्षा का योग है।`,
                )}
                filename={`compare-rainfall-${cityA.name}-${cityB.name}`}
                syncYear={syncYear}
                onSyncYear={setSyncYear}
              />
            </section>
            <p className="flex flex-wrap items-center gap-2 text-[0.7rem] text-ink-soft" aria-live="polite">
              <span>{syncYear ? t(`Linked hover year: ${syncYear}`, `जुड़ा हॉवर वर्ष: ${syncYear}`) : t('Hover either chart to align both on the same year.', 'किसी भी चार्ट पर हॉवर कीजिए और दोनों एक ही वर्ष पर मिल जाएँगे।')}</span>
              <span>· {t('Complete years only. Descriptive comparison, not a prediction or causal claim.', 'केवल पूर्ण वर्ष। वर्णनात्मक तुलना, भविष्यवाणी या कारण-दावा नहीं।')}</span>
            </p>

            <CityHeatmapPair climate={climate} cityA={cityA} cityB={cityB} start={cStart} end={cEnd} />

            <section className="grid gap-4 xl:grid-cols-2">
              <div className="card min-w-0 p-4 sm:p-5">
                <h2 className="mb-2.5 text-sm font-semibold">{t('Summary metrics', 'सारांश माप')}</h2>
                <div className="scroll-area overflow-x-auto rounded-xl border border-line/60" tabIndex={0} role="region" aria-label={t('City metrics table (scrollable)', 'शहर माप तालिका (स्क्रॉल करने योग्य)')}>
                  <table className="table-sci" data-testid="city-compare-table">
                    <thead className="bg-surface-2">
                      <tr>
                        <th scope="col">{t('Metric', 'माप')}</th>
                        <th scope="col">{selectedNameA}</th>
                        <th scope="col">{selectedNameB}</th>
                        <th scope="col">{t('A − B', 'A − B')}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {[
                        { label: t('Mean temperature (°C)', 'औसत तापमान (°C)'), a: cityComparison.statsA.meanTemp, b: cityComparison.statsB.meanTemp, digits: 2, unit: '°C' },
                        { label: t('Mean annual rainfall (mm)', 'औसत वार्षिक वर्षा (मिमी)'), a: cityComparison.statsA.meanRain, b: cityComparison.statsB.meanRain, digits: 1, unit: 'mm' },
                        { label: t('Rainy days per year (≥ 2.5 mm)', 'वर्षा दिवस प्रति वर्ष (≥ 2.5 मिमी)'), a: cityComparison.statsA.meanRainyDays, b: cityComparison.statsB.meanRainyDays, digits: 1, unit: '' },
                        { label: t('Temperature trend (°C/decade)', 'तापमान प्रवृत्ति (°C/दशक)'), a: cityComparison.statsA.tempTrend?.slopePerDecade ?? null, b: cityComparison.statsB.tempTrend?.slopePerDecade ?? null, digits: 2, unit: '°C/decade', signed: true },
                        { label: t('Rainfall trend (mm/decade)', 'वर्षा प्रवृत्ति (मिमी/दशक)'), a: cityComparison.statsA.rainTrend?.slopePerDecade ?? null, b: cityComparison.statsB.rainTrend?.slopePerDecade ?? null, digits: 1, unit: 'mm/decade', signed: true },
                      ].map((row) => (
                        <tr key={row.label}>
                          <th scope="row" className="text-left font-medium">{row.label}</th>
                          <td className="mono">{row.signed ? formatSigned(row.a, row.digits) : formatNumber(row.a, row.digits)}</td>
                          <td className="mono">{row.signed ? formatSigned(row.b, row.digits) : formatNumber(row.b, row.digits)}</td>
                          <td className="mono font-semibold">
                            {row.a !== null && row.b !== null ? `${row.signed ? formatSigned(row.a - row.b, row.digits) : formatNumber(row.a - row.b, row.digits)}${row.unit ? ` ${row.unit}` : ''}` : '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p className="mt-2 text-[0.68rem] leading-relaxed text-ink-soft">
                  {t('Complete years used', 'प्रयुक्त पूर्ण वर्ष')}: {cityComparison.statsA.tempYears}/{cityComparison.statsA.rainYears} ({selectedNameA}) · {cityComparison.statsB.tempYears}/{cityComparison.statsB.rainYears} ({selectedNameB}).
                </p>
              </div>

              <div className="card min-w-0 p-4 sm:p-5">
                <h2 className="mb-2 text-sm font-semibold">{t('Which city had more rain each year?', 'किस शहर में हर वर्ष अधिक वर्षा हुई?')}</h2>
                {cityComparison.sharedRain === 0 ? (
                  <p className="text-sm text-ink-soft">{t('No shared complete years in this range.', 'इस अवधि में कोई साझा पूर्ण वर्ष नहीं।')}</p>
                ) : (
                  <>
                    <div className="grid grid-cols-3 gap-2 text-center">
                      <div className="inset-field px-2 py-2.5">
                        <p className="mono text-xl font-semibold text-accent-2">{cityComparison.wetterA}</p>
                        <p className="mt-0.5 text-[0.66rem] leading-snug text-ink-soft">{t(`years ${selectedNameA} was wetter`, `वर्ष ${selectedNameA} अधिक गीला`)}</p>
                      </div>
                      <div className="inset-field px-2 py-2.5">
                        <p className="mono text-xl font-semibold text-warn">{cityComparison.wetterB}</p>
                        <p className="mt-0.5 text-[0.66rem] leading-snug text-ink-soft">{t(`years ${selectedNameB} was wetter`, `वर्ष ${selectedNameB} अधिक गीला`)}</p>
                      </div>
                      <div className="inset-field px-2 py-2.5">
                        <p className="mono text-xl font-semibold">{cityComparison.sharedRain}</p>
                        <p className="mt-0.5 text-[0.66rem] leading-snug text-ink-soft">{t('shared complete years', 'साझा पूर्ण वर्ष')}</p>
                      </div>
                    </div>
                    <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-surface-2" role="img" aria-label={t(`${cityComparison.wetterA} of ${cityComparison.sharedRain} shared years were wetter in ${cityA.name}`, `${cityComparison.sharedRain} साझा वर्षों में से ${cityComparison.wetterA} में ${cityA.name} अधिक गीला था`)}>
                      <div className="h-full bg-accent-2" style={{ width: `${(cityComparison.wetterA / cityComparison.sharedRain) * 100}%` }} />
                    </div>
                    <p className="mt-2.5 text-xs leading-relaxed text-ink-soft">
                      {t('A city can have a higher average annual total yet lose many individual years.', 'किसी शहर का औसत वार्षिक कुल अधिक हो सकता है फिर भी वह कई वर्ष हार सकता है।')}
                    </p>
                    <Link to={`/evidence?q=climate-rainfall-compare&a=${cityAId}&b=${cityBId}&start=${cStart}&end=${cEnd}`} className="btn btn-primary btn-sm mt-3">
                      {t('Open classified rainfall comparison', 'वर्गीकृत वर्षा तुलना खोलें')} →
                    </Link>
                  </>
                )}
              </div>
            </section>
          </div>
        ) : null
      ) : null}

      {tab === 'periods' ? (
        (climateLoading || !climate) && !loadError ? (
          <LoadingBlock />
        ) : climate && pCity && periodComparison ? (
          <div className="space-y-4">
            <section className="card min-w-0 p-3.5 sm:p-4" aria-label={t('Period comparison controls', 'अवधि तुलना नियंत्रण')}>
              <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-5">
                <div className="col-span-2 sm:col-span-1">
                  <CitySelect label={t('City', 'शहर')} value={cityId} onChange={(id) => update({ pcity: id })} cities={cities} />
                </div>
                <YearSelect label={t('Period 1 start', 'अवधि 1 आरंभ')} value={p1s} onChange={(y) => update({ p1s: String(y) })} min={minYear} max={maxYear} />
                <YearSelect label={t('Period 1 end', 'अवधि 1 अंत')} value={p1e} onChange={(y) => update({ p1e: String(y) })} min={minYear} max={maxYear} />
                <YearSelect label={t('Period 2 start', 'अवधि 2 आरंभ')} value={p2s} onChange={(y) => update({ p2s: String(y) })} min={minYear} max={maxYear} />
                <YearSelect label={t('Period 2 end', 'अवधि 2 अंत')} value={p2e} onChange={(y) => update({ p2e: String(y) })} min={minYear} max={maxYear} />
              </div>
              <p className="mt-2 text-[0.7rem] text-ink-soft">
                {t(`Comparing ${p1s}–${p1e} with ${p2s}–${p2e} for ${localCityName(pCity.id, pCity.name, language)}. Periods may overlap.`, `${localCityName(pCity.id, pCity.name, language)} के लिए ${p1s}–${p1e} की ${p2s}–${p2e} से तुलना। अवधियाँ ओवरलैप कर सकती हैं।`)}
              </p>
            </section>

            <section className="grid gap-4 xl:grid-cols-2">
              <div className="card min-w-0 p-4 sm:p-5">
                <h2 className="mb-2.5 text-sm font-semibold">{t('Period metrics', 'अवधि माप')}</h2>
                <div className="scroll-area overflow-x-auto rounded-xl border border-line/60" tabIndex={0} role="region" aria-label={t('Period metrics table (scrollable)', 'अवधि माप तालिका (स्क्रॉल करने योग्य)')}>
                  <table className="table-sci" data-testid="period-compare-table">
                    <thead className="bg-surface-2">
                      <tr>
                        <th scope="col">{t('Metric', 'माप')}</th>
                        <th scope="col">{t('Period 1', 'अवधि 1')} ({p1s}–{p1e})</th>
                        <th scope="col">{t('Period 2', 'अवधि 2')} ({p2s}–{p2e})</th>
                        <th scope="col">{t('Difference (2 − 1)', 'अंतर (2 − 1)')}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {[
                        { label: t('Complete years (temperature)', 'पूर्ण वर्ष (तापमान)'), a: periodComparison.first.tempYears, b: periodComparison.second.tempYears, isCount: true },
                        { label: t('Mean temperature (°C)', 'औसत तापमान (°C)'), a: periodComparison.first.meanTemp, b: periodComparison.second.meanTemp, digits: 2 },
                        { label: t('Mean annual rainfall (mm)', 'औसत वार्षिक वर्षा (मिमी)'), a: periodComparison.first.meanRain, b: periodComparison.second.meanRain, digits: 1 },
                        { label: t('Rainy days per year', 'वर्षा दिवस प्रति वर्ष'), a: periodComparison.first.meanRainyDays, b: periodComparison.second.meanRainyDays, digits: 1 },
                        { label: t('Temperature trend (°C/decade)', 'तापमान प्रवृत्ति (°C/दशक)'), a: periodComparison.first.tempTrend?.slopePerDecade ?? null, b: periodComparison.second.tempTrend?.slopePerDecade ?? null, digits: 2, signed: true },
                        { label: t('Rainfall trend (mm/decade)', 'वर्षा प्रवृत्ति (मिमी/दशक)'), a: periodComparison.first.rainTrend?.slopePerDecade ?? null, b: periodComparison.second.rainTrend?.slopePerDecade ?? null, digits: 1, signed: true },
                      ].map((row) => (
                        <tr key={row.label}>
                          <th scope="row" className="text-left font-medium">{row.label}</th>
                          <td className="mono">{row.isCount ? formatCount(row.a) : row.signed ? formatSigned(row.a, row.digits) : formatNumber(row.a, row.digits)}</td>
                          <td className="mono">{row.isCount ? formatCount(row.b) : row.signed ? formatSigned(row.b, row.digits) : formatNumber(row.b, row.digits)}</td>
                          <td className="mono font-semibold">
                            {row.isCount ? formatCount(row.b - row.a) : row.a !== null && row.b !== null ? (row.signed ? formatSigned(row.b - row.a, row.digits) : formatNumber(row.b - row.a, row.digits)) : '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <details className="mt-2.5 text-xs leading-relaxed text-ink-soft">
                  <summary className="cursor-pointer font-semibold">{t('Reading period differences carefully', 'अवधि अंतर सावधानी से पढ़ना')}</summary>
                  <p className="mt-1.5">
                    {t(
                      'These differences are descriptive. No significance test is applied to the period difference itself, and short periods (especially under 10 complete years) are easily swayed by a single unusual year.',
                      'ये अंतर वर्णनात्मक हैं। अवधि-अंतर पर कोई सार्थकता परीक्षण नहीं लगाया जाता, और छोटी अवधियाँ (विशेषकर 10 से कम पूर्ण वर्ष) एक असामान्य वर्ष से आसानी से बदल जाती हैं।',
                    )}
                  </p>
                </details>
                <Link to={`/evidence?q=climate-baseline-anomaly&city=${cityId}&bstart=${p1s}&bend=${p1e}&rstart=${p2s}&rend=${p2e}`} className="btn btn-primary btn-sm mt-3">
                  {t('Open classified baseline comparison', 'वर्गीकृत आधार तुलना खोलें')} →
                </Link>
              </div>

              <TwoPeriodChart
                data={periodComparison.chartTemp}
                firstLabel={`${t('Period 1', 'अवधि 1')} ${p1s}–${p1e}`}
                secondLabel={`${t('Period 2', 'अवधि 2')} ${p2s}–${p2e}`}
                unit="°C"
                title={t(`Annual mean temperature by period — ${localCityName(pCity.id, pCity.name, language)}`, `अवधि-वार वार्षिक औसत तापमान — ${localCityName(pCity.id, pCity.name, language)}`)}
                summary={t(
                  `Annual mean temperature (°C) for ${pCity.name}. Blue points belong to period 1 (${p1s}–${p1e}); orange points belong to period 2 (${p2s}–${p2e}). Mean of period 1: ${formatNumber(periodComparison.first.meanTemp, 2)} °C; mean of period 2: ${formatNumber(periodComparison.second.meanTemp, 2)} °C.`,
                  `${pCity.name} का वार्षिक औसत तापमान (°C)। नीले बिंदु अवधि 1 (${p1s}–${p1e}) के हैं; नारंगी बिंदु अवधि 2 (${p2s}–${p2e}) के। अवधि 1 का औसत: ${formatNumber(periodComparison.first.meanTemp, 2)} °C; अवधि 2 का औसत: ${formatNumber(periodComparison.second.meanTemp, 2)} °C।`,
                )}
                filename={`compare-periods-${pCity.name}`}
              />
            </section>
          </div>
        ) : null
      ) : null}

      {tab === 'planets' ? (
        (exoLoading || !exoplanets) && !loadError ? (
          <LoadingBlock />
        ) : exoplanets ? (
          <div className="space-y-4">
            <section className="card min-w-0 p-3.5 sm:p-4" aria-label={t('Planet comparison controls', 'ग्रह तुलना नियंत्रण')}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="flex cursor-pointer items-center gap-2 text-xs">
                  <input type="checkbox" className="check" checked={includeEarth} onChange={(event) => setIncludeEarth(event.target.checked)} />
                  {t('Include Earth reference', 'पृथ्वी संदर्भ शामिल करें')}
                </label>
                <div className="flex flex-wrap gap-1.5">
                  <Link to="/space" className="btn btn-secondary btn-sm">
                    <Orbit size={13} aria-hidden="true" />
                    {t('Space Lab', 'स्पेस लैब')}
                  </Link>
                  <button type="button" className="btn btn-ghost btn-sm" onClick={resetPlanets}>
                    <RotateCcw size={13} aria-hidden="true" />
                    {t('Reset to suggested 5', 'सुझाए 5 पर लौटें')}
                  </button>
                  <Link to="/evidence?q=space-shorter-period" className="btn btn-primary btn-sm">
                    {t('Run period investigation', 'काल जाँच चलाएँ')} →
                  </Link>
                </div>
              </div>
              {selectedPlanets.length > 0 ? (
                <ul className="mt-2.5 flex flex-wrap gap-1.5">
                  {selectedPlanets.map((name) => (
                    <li key={name} className="inline-flex items-center gap-1 rounded-lg bg-surface-2 px-2 py-0.5 text-xs font-semibold text-ink">
                      {name}
                      <button type="button" className="rounded p-0.5 text-ink-soft hover:bg-surface hover:text-danger" onClick={() => removePlanet(name)} aria-label={t(`Remove ${name}`, `${name} हटाएँ`)}>
                        <X size={13} aria-hidden="true" />
                      </button>
                    </li>
                  ))}
                </ul>
              ) : null}
            </section>

            {selectedPlanets.length === 0 ? (
              <EmptyState
                icon={<Orbit size={20} aria-hidden="true" />}
                title={t('No exoplanets selected', 'कोई बाह्यग्रह चयनित नहीं')}
                description={t('Open the Space Lab and add planets to the comparison, or reset to the suggested five.', 'स्पेस लैब खोलकर ग्रह तुलना में जोड़िए, या सुझाए पाँच पर लौटिए।')}
                action={
                  <>
                    <Link to="/space" className="btn btn-primary">{t('Open Space Lab', 'स्पेस लैब खोलें')}</Link>
                    <button type="button" className="btn btn-secondary" onClick={resetPlanets}>{t('Reset to suggested 5', 'सुझाए 5 पर लौटें')}</button>
                  </>
                }
              />
            ) : (
              <>
                {/* Dark side-by-side planetary stage */}
                <section className="space-panel relative overflow-hidden p-4 sm:p-5" aria-label={t('Side-by-side planetary rendering', 'साथ-साथ ग्रह दृश्य')}>
                  <div className="pointer-events-none absolute -left-16 -top-20 h-64 w-64 rounded-full bg-[radial-gradient(circle,rgba(96,140,215,0.22),transparent_65%)]" aria-hidden="true" />
                  <div className="relative flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="sci-label sci-label-dark">{t('Side-by-side worlds', 'साथ-साथ दुनियाँ')}</p>
                      <h2 className="mt-0.5 text-base font-semibold text-white">{t('Proportional radii with Earth reference', 'पृथ्वी संदर्भ के साथ आनुपातिक त्रिज्याएँ')}</h2>
                    </div>
                    <div className="flex items-center gap-1 rounded-xl border border-white/10 bg-white/[0.05] p-1" role="group" aria-label={t('Scale mode', 'पैमाना मोड')}>
                      <button
                        type="button"
                        aria-pressed={scaleMode === 'proportional'}
                        onClick={() => setScaleMode('proportional')}
                        className={classNames('rounded-lg px-2 py-1 text-[0.66rem] font-semibold', scaleMode === 'proportional' ? 'bg-glow text-[#071326]' : 'text-white/65 hover:text-white')}
                      >
                        {t('Proportional', 'आनुपातिक')}
                      </button>
                      <button
                        type="button"
                        aria-pressed={scaleMode === 'zoomed'}
                        onClick={() => setScaleMode('zoomed')}
                        className={classNames('rounded-lg px-2 py-1 text-[0.66rem] font-semibold', scaleMode === 'zoomed' ? 'bg-glow text-[#071326]' : 'text-white/65 hover:text-white')}
                      >
                        {t('Labelled zoom', 'नामांकित ज़ूम')}
                      </button>
                    </div>
                  </div>
                  <p className="relative mt-1 text-[0.66rem] text-white/50">
                    {scaleMode === 'proportional'
                      ? t('Diameter scales linearly with reported radius in R⊕. Surfaces are procedural artistic impressions, not photographs.', 'व्यास बताई गई त्रिज्या (R⊕) के समानुपाती है। सतहें प्रक्रियात्मक कलात्मक चित्रण हैं, फ़ोटो नहीं।')
                      : t('Zoomed scale: compressed for readability — not proportional. Compare exact values in the table below.', 'ज़ूम पैमाना: पठनीयता के लिए संपीड़ित — आनुपातिक नहीं। सटीक मान नीचे तालिका में देखिए।')}
                  </p>
                  <div className="scroll-area relative mt-4 flex items-end gap-5 overflow-x-auto pb-2" role="img" aria-label={t('Selected planets drawn with Earth for size reference', 'पृथ्वी संदर्भ के साथ चयनित ग्रह')}>
                    {(() => {
                      const radii = selectedRows.map((p) => p.radius).filter((r): r is number => r !== null && r > 0);
                      const maxR = radii.length ? Math.max(...radii) : 1;
                      return selectedRows.map((p) => {
                        const isEarth = p.name === exoplanets.earthReference.name;
                        const size = p.radius === null ? 34 : scaleMode === 'proportional' ? Math.max(16, (p.radius / maxR) * 104) : 26 + (Math.log10(1 + p.radius) / Math.log10(1 + maxR)) * 70;
                        return (
                          <div key={p.name} className="flex w-[5.2rem] shrink-0 flex-col items-center gap-1.5 text-center">
                            <div className="flex h-[7.5rem] items-end justify-center">
                              {p.radius !== null ? (
                                <span className={classNames('rounded-full', isEarth && 'ring-2 ring-glow/70 ring-offset-2 ring-offset-[#0c1522]')}>
                                  <PlanetVisual name={p.name} radius={p.radius} eqTemp={p.eqTemp} size={size} earth={isEarth} />
                                </span>
                              ) : (
                                <span className="mb-4 flex h-8 w-8 items-center justify-center rounded-full border border-dashed border-white/35 text-[0.66rem] text-white/50">—</span>
                              )}
                            </div>
                            <p className="max-w-full truncate text-[0.68rem] font-semibold text-white" title={p.name}>{p.name}</p>
                            <p className="mono text-[0.62rem] text-white/55">{p.radius !== null ? `${formatNumber(p.radius, 2)} R⊕` : t('not reported', 'अनुपलब्ध')}</p>
                          </div>
                        );
                      });
                    })()}
                  </div>
                </section>

                <section className="grid gap-4 xl:grid-cols-2" aria-label={t('Planet visuals and measurements', 'ग्रह दृश्य और माप')}>
                  <div className="card min-w-0 p-4 sm:p-5">
                    <h2 className="mb-1 text-sm font-semibold">{t('Size comparison with Earth reference', 'पृथ्वी संदर्भ के साथ आकार तुलना')}</h2>
                    <p className="mb-1 text-[0.68rem] text-ink-soft">{t('Diameters proportional to reported radius; missing radii appear as dashed circles.', 'व्यास बताई त्रिज्या के समानुपाती; अनुपलब्ध त्रिज्याएँ डैशदार वृत्तों में।')}</p>
                    <PlanetSizeComparison
                      maxDiameter={100}
                      planets={selectedRows.map((p) => ({ name: p.name, radius: p.radius, eqTemp: p.eqTemp, isEarth: p.name === exoplanets.earthReference.name }))}
                    />
                  </div>
                  <div className="card min-w-0 p-4 sm:p-5">
                    <h2 className="mb-1 text-sm font-semibold">{t('Radius, mass and period at a glance', 'त्रिज्या, द्रव्यमान और काल एक नज़र में')}</h2>
                    <p className="mb-2 text-[0.68rem] text-ink-soft">{t('Bars scale to the largest reported value in this selection. Missing values show “not reported” and no bar.', 'स्तंभ इस चयन के सबसे बड़े बताए मान के अनुपात में। अनुपलब्ध मान “अनुपलब्ध” दिखाते हैं और कोई स्तंभ नहीं।')}</p>
                    <div className="space-y-2.5">
                      {([
                        { key: 'radius', label: t('Radius (R⊕)', 'त्रिज्या (R⊕)'), digits: 2 },
                        { key: 'mass', label: t('Mass (M⊕)', 'द्रव्यमान (M⊕)'), digits: 2 },
                        { key: 'period', label: t('Orbital period (days)', 'परिक्रमा काल (दिन)'), digits: 2 },
                      ] as const).map((metric) => {
                        const values = selectedRows.map((p) => (metric.key === 'radius' ? p.radius : metric.key === 'mass' ? p.mass : p.period)).filter((v): v is number => v !== null && v > 0);
                        const max = values.length > 0 ? Math.max(...values) : 0;
                        return (
                          <div key={metric.key}>
                            <h3 className="text-[0.66rem] font-semibold uppercase tracking-wide text-ink-soft">{metric.label}</h3>
                            <ul className="mt-1.5 space-y-1.5">
                              {selectedRows.map((p) => {
                                const value = metric.key === 'radius' ? p.radius : metric.key === 'mass' ? p.mass : p.period;
                                const isEarth = p.name === exoplanets.earthReference.name;
                                return (
                                  <li key={`${metric.key}-${p.name}`} className="grid grid-cols-[minmax(0,6.5rem)_minmax(0,1fr)_auto] items-center gap-2 text-xs">
                                    <span className={`truncate font-medium ${isEarth ? 'text-accent-strong' : 'text-ink'}`} title={p.name}>{p.name}</span>
                                    {value !== null && value > 0 && max > 0 ? (
                                      <span className="h-2 w-full overflow-hidden rounded-full bg-surface-2" aria-hidden="true">
                                        <span className={`block h-full rounded-full ${isEarth ? 'bg-accent' : 'bg-accent-2'}`} style={{ width: `${Math.max(1.5, (value / max) * 100)}%` }} />
                                      </span>
                                    ) : (
                                      <span className="rounded border border-dashed border-line px-1.5 py-0.5 text-center text-[0.6rem] text-ink-soft">{value === null ? t('not reported', 'अनुपलब्ध') : '—'}</span>
                                    )}
                                    <span className="mono w-[4rem] text-right font-semibold text-ink">{value !== null ? formatNumber(value, metric.digits) : '—'}</span>
                                  </li>
                                );
                              })}
                            </ul>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </section>

                <section className="card min-w-0 p-4 sm:p-5">
                  <h2 className="mb-2.5 text-sm font-semibold">{t('Selected planets compared', 'चयनित ग्रहों की तुलना')}</h2>
                  <div className="scroll-area overflow-x-auto rounded-xl border border-line/60" tabIndex={0} role="region" aria-label={t('Planet comparison table (scrollable)', 'ग्रह तुलना तालिका (स्क्रॉल करने योग्य)')}>
                    <table className="table-sci" data-testid="planet-compare-table">
                      <thead className="bg-surface-2">
                        <tr>
                          <th scope="col">{t('Planet', 'ग्रह')}</th>
                          <th scope="col">{t('Radius (R⊕)', 'त्रिज्या (R⊕)')}</th>
                          <th scope="col">{t('Mass (M⊕) & provenance', 'द्रव्यमान (M⊕) और स्रोत')}</th>
                          <th scope="col">{t('Period (days)', 'काल (दिन)')}</th>
                          <th scope="col">{t('Insolation (S⊕)', 'फ्लक्स (S⊕)')}</th>
                          <th scope="col">{t('Eq. temp (K)', 'संतुलन ताप. (K)')}</th>
                          <th scope="col">{t('Distance (pc)', 'दूरी (pc)')}</th>
                          <th scope="col">{t('Year / method', 'वर्ष / विधि')}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {selectedRows.map((p) => {
                          const isEarth = p.name === exoplanets.earthReference.name;
                          return (
                            <tr key={p.name} className={classNames(isEarth && 'bg-info-soft/60')}>
                              <th scope="row" className="text-left font-semibold">
                                {p.name}
                                {isEarth ? <span className="badge ml-2 bg-surface-2 !px-1.5 !py-0 text-[0.6rem]">{t('constant', 'स्थिरांक')}</span> : null}
                              </th>
                              <td className="mono">{p.radius !== null ? formatNumber(p.radius, 2) : '—'}</td>
                              <td className="mono">
                                {p.mass !== null ? formatNumber(p.mass, 2) : '—'}
                                <span className="block font-sans text-[0.66rem] font-normal text-ink-soft">{isEarth ? t('reference constant', 'संदर्भ स्थिरांक') : p.massProvenance ?? t('not reported', 'अनुपलब्ध')}</span>
                              </td>
                              <td className="mono">{p.period !== null ? formatNumber(p.period, p.period < 100 ? 2 : 1) : '—'}</td>
                              <td className="mono">{p.insolation !== null ? formatNumber(p.insolation, 2) : '—'}</td>
                              <td className="mono">{p.eqTemp !== null ? formatNumber(p.eqTemp, 1) : '—'}</td>
                              <td className="mono">{p.distance !== null ? formatNumber(p.distance, 1) : '—'}</td>
                              <td>
                                {isEarth ? t('reference', 'संदर्भ') : (
                                  <>
                                    <span className="mono">{p.year ?? '—'}</span>
                                    <span className="block text-[0.66rem] text-ink-soft">{p.method ?? '—'}</span>
                                  </>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                  <p className="mt-2 text-[0.68rem] leading-relaxed text-ink-soft">
                    {t(
                      '“—” means the archive does not report that value. Missing values are never treated as zero. “M-R relationship” means mass was estimated from radius; “Msini” is a minimum mass.',
                      '“—” का अर्थ है कि आर्काइव वह मान नहीं बताता। अनुपलब्ध मान को शून्य नहीं माना जाता। “M-R relationship” का अर्थ द्रव्यमान त्रिज्या से अनुमानित; “Msini” न्यूनतम द्रव्यमान है।',
                    )}
                  </p>
                </section>

                <section className="grid gap-4 xl:grid-cols-2">
                  <SimpleBarChart
                    data={selectedRows.filter((p) => p.period !== null).map((p) => ({ name: p.name, period: p.period as number }))}
                    xKey="name"
                    yKey="period"
                    name={t('Orbital period (days)', 'परिक्रमा काल (दिन)')}
                    title={t('Orbital period compared with Earth', 'पृथ्वी से परिक्रमा काल की तुलना')}
                    subtitle={t('Selected planets with a reported period; Earth reference 365.256 days', 'बताए काल वाले चयनित ग्रह; पृथ्वी संदर्भ 365.256 दिन')}
                    summary={t(
                      `Orbital period in days for selected planets with a reported value: ${selectedRows.filter((p) => p.period !== null).map((p) => `${p.name} ${formatNumber(p.period, 2)} days`).join(', ')}.`,
                      `बताए मान वाले चयनित ग्रहों का परिक्रमा काल (दिन): ${selectedRows.filter((p) => p.period !== null).map((p) => `${p.name} ${formatNumber(p.period, 2)} दिन`).join(', ')}।`,
                    )}
                    filename="compare-planet-period"
                    color="#21867D"
                    unit="d"
                    horizontal
                  />
                  <SimpleBarChart
                    data={selectedRows.filter((p) => p.eqTemp !== null).map((p) => ({ name: p.name, eqTemp: p.eqTemp as number }))}
                    xKey="name"
                    yKey="eqTemp"
                    name={t('Equilibrium temperature (K)', 'संतुलन तापमान (K)')}
                    title={t('Equilibrium temperature of selected planets', 'चयनित ग्रहों का संतुलन तापमान')}
                    subtitle={t('Archive blackbody estimates (K); planets without an estimate are not shown', 'आर्काइव ब्लैकबॉडी अनुमान (K); बिना अनुमान वाले ग्रह नहीं दिखाए गए')}
                    summary={t(
                      `Equilibrium temperature (K) for selected planets with a reported estimate: ${selectedRows.filter((p) => p.eqTemp !== null).map((p) => `${p.name} ${formatNumber(p.eqTemp, 0)} K`).join(', ')}. Earth’s reference is ${exoplanets.earthReference.eqTemp} K. Not a surface temperature.`,
                      `उपलब्ध अनुमान वाले चयनित ग्रहों का संतुलन तापमान (K): ${selectedRows.filter((p) => p.eqTemp !== null).map((p) => `${p.name} ${formatNumber(p.eqTemp, 0)} K`).join(', ')}। पृथ्वी संदर्भ ${exoplanets.earthReference.eqTemp} K है। यह सतह का तापमान नहीं है।`,
                    )}
                    filename="compare-planet-eq-temp"
                    color="#526BA5"
                    unit="K"
                    horizontal
                  />
                </section>

                <details className="card p-4 text-sm leading-relaxed text-ink-soft sm:p-5">
                  <summary className="flex cursor-pointer items-center gap-2 text-sm font-semibold text-ink">
                    <Globe2 size={16} className="text-accent" aria-hidden="true" />
                    {t('Reading this comparison fairly', 'इस तुलना को निष्पक्षता से पढ़ना')}
                  </summary>
                  <ul className="mt-2.5 list-disc space-y-1.5 pl-5 text-xs">
                    <li>{t('These planets were chosen by you (or the default), not sampled randomly. The comparison does not represent all exoplanets.', 'ये ग्रह आपने (या डिफ़ॉल्ट ने) चुने हैं, यादृच्छिक नमूने से नहीं। यह सभी बाह्यग्रहों का प्रतिनिधित्व नहीं करता।')}</li>
                    <li>{t('Equilibrium temperature is a blackbody estimate from starlight received. It ignores atmospheres and albedo.', 'संतुलन तापमान मिली तारकीय रोशनी से ब्लैकबॉडी अनुमान है। यह वायुमंडल और एल्बिडो को अनदेखा करता है।')}</li>
                    <li>{t('A radius or temperature similar to Earth’s does not show that a planet is Earth-like or habitable.', 'पृथ्वी जैसी त्रिज्या या तापमान यह नहीं दिखाता कि ग्रह पृथ्वी-जैसा या निवास-योग्य है।')}</li>
                    <li>{t('Uncertainties are not propagated here; open a planet in the Space Lab to see reported uncertainties.', 'अनिश्चितताएँ यहाँ आगे नहीं बढ़ाई गईं; स्पेस लैब में ग्रह खोलकर अनिश्चितताएँ देखिए।')}</li>
                  </ul>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Link to="/space" className="btn btn-secondary btn-sm"><Orbit size={14} aria-hidden="true" />{t('Open Space Lab', 'स्पेस लैब खोलें')}</Link>
                    <Link to="/evidence?q=space-earth-sized" className="btn btn-ghost btn-sm"><CloudSun size={14} aria-hidden="true" />{t('Earth-sized ≠ Earth-like', 'पृथ्वी-आकार ≠ पृथ्वी-जैसा')}</Link>
                  </div>
                </details>
              </>
            )}
          </div>
        ) : null
      ) : null}
    </div>
  );
}
