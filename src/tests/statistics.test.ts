import { describe, expect, it } from 'vitest';
import {
  clamp,
  isFiniteNumber,
  linearRegression,
  mean,
  median,
  minMax,
  movingAverage,
  percentDifference,
  roundTo,
  sampleStdDev,
  slopeConfidenceInterval95,
  sum,
  tCritical95,
  validNumbers,
} from '../engine/statistics/core';
import {
  RAINY_DAY_MM,
  SEASONS,
  aggregateAnnual,
  aggregateMonthlyByYear,
  aggregateMonthlyCycle,
  aggregateSeasonal,
  availableYears,
  computeAnomalies,
  computeTrend,
  findExtremes,
  getYearIndex,
  missingSummary,
  resolveYearRange,
  sliceCityRange,
} from '../engine/statistics/climate';
import { loadRealClimate, makeSyntheticClimate } from './fixtures';
import { makeYearlyClimate } from './builders';

describe('core statistics', () => {
  it('treats null and undefined as missing, never as zero', () => {
    expect(validNumbers([1, null, undefined, 2, Number.NaN, 3])).toEqual([1, 2, 3]);
    expect(isFiniteNumber(null)).toBe(false);
    expect(isFiniteNumber(0)).toBe(true);
    expect(mean([1, 2, null, 3])).toBe(2);
    expect(mean([null, undefined])).toBeNull();
    expect(sum([1, null, 2, undefined])).toBe(3);
    expect(sum([null])).toBe(0);
  });

  it('computes median for odd, even and empty inputs', () => {
    expect(median([5, 1, 3])).toBe(3);
    expect(median([1, 2, 3, 4])).toBe(2.5);
    expect(median([4, null, 2])).toBe(3);
    expect(median([])).toBeNull();
    expect(median([null])).toBeNull();
  });

  it('computes min/max and sample standard deviation', () => {
    expect(minMax([3, null, -1, 7])).toEqual({ min: -1, max: 7 });
    expect(minMax([null])).toBeNull();
    // Classic worked example: [2,4,4,4,5,5,7,9] has sample SD 2.13809...
    expect(sampleStdDev([2, 4, 4, 4, 5, 5, 7, 9])).toBeCloseTo(2.13809, 4);
    expect(sampleStdDev([5])).toBeNull();
  });

  it('fits an exact ordinary least squares line and recovers slope and intercept', () => {
    const reg = linearRegression([
      { x: 0, y: 2 },
      { x: 1, y: 5 },
      { x: 2, y: 8 },
      { x: 3, y: 11 },
      { x: 4, y: 14 },
    ]);
    expect(reg).not.toBeNull();
    expect(reg!.slope).toBeCloseTo(3, 10);
    expect(reg!.intercept).toBeCloseTo(2, 10);
    expect(reg!.r2).toBeCloseTo(1, 10);
    expect(reg!.n).toBe(5);
    expect(reg!.df).toBe(3);
    // Perfect fit: standard error is zero, so the interval collapses onto the slope.
    const ci = slopeConfidenceInterval95(reg!);
    expect(ci).not.toBeNull();
    expect(ci!.lower).toBeCloseTo(3, 10);
    expect(ci!.upper).toBeCloseTo(3, 10);
  });

  it('returns null for degenerate regressions', () => {
    expect(linearRegression([{ x: 1, y: 2 }])).toBeNull();
    expect(linearRegression([{ x: 1, y: 2 }, { x: 1, y: 3 }, { x: 1, y: 4 }])).toBeNull();
  });

  it('computes a symmetric 95% confidence interval with the t table', () => {
    const reg = linearRegression([
      { x: 1, y: 2.1 },
      { x: 2, y: 3.9 },
      { x: 3, y: 6.2 },
      { x: 4, y: 7.8 },
      { x: 5, y: 10.1 },
    ])!;
    const ci = slopeConfidenceInterval95(reg)!;
    expect(ci.margin).toBeCloseTo(tCritical95(3) * reg.seSlope!, 10);
    expect(ci.lower).toBeCloseTo(reg.slope - ci.margin, 10);
    expect(ci.upper).toBeCloseTo(reg.slope + ci.margin, 10);
    expect(tCritical95(1)).toBeCloseTo(12.706, 3);
    expect(tCritical95(10)).toBeCloseTo(2.228, 3);
    expect(tCritical95(30)).toBeCloseTo(2.042, 3);
    // Large-sample approximation: 1.959964 + 2.37227/df + 3.6/df² (true t₀.₉₇₅,₁₀₀ ≈ 1.984).
    expect(tCritical95(100)).toBeCloseTo(1.984, 3);
    expect(tCritical95(101)).toBeLessThan(tCritical95(100));
    expect(Number.isNaN(tCritical95(0))).toBe(true);
  });

  it('computes trailing moving averages and leaves gaps until the window is full', () => {
    expect(movingAverage([1, 2, 3, 4, 5, 6], 3)).toEqual([null, null, 2, 3, 4, 5]);
    expect(movingAverage([1, null, 3, 4, 5, 6], 3)).toEqual([null, null, null, null, 4, 5]);
    expect(movingAverage([], 5)).toEqual([]);
  });

  it('computes percent difference, rounding and clamping', () => {
    expect(percentDifference(100, 110)).toBeCloseTo(10, 10);
    expect(percentDifference(0, 10)).toBeNull();
    expect(percentDifference(null, 10)).toBeNull();
    expect(roundTo(1.23456, 2)).toBe(1.23);
    expect(clamp(5, 0, 3)).toBe(3);
    expect(clamp(-1, 0, 3)).toBe(0);
  });
});

describe('climate aggregation on the synthetic fixture', () => {
  const climate = makeSyntheticClimate();
  const cityA = climate.cities[0];
  const cityB = climate.cities[1];

  it('indexes leap and non-leap years with the right day counts', () => {
    expect(climate.dates).toHaveLength(731);
    const index = getYearIndex(climate.dates);
    expect(index.get(2020)?.days).toBe(366);
    expect(index.get(2021)?.days).toBe(365);
    expect(availableYears(climate.dates)).toEqual([2020, 2021]);
    expect(resolveYearRange(climate.dates, 2021, 2020)).toEqual({ startYear: 2020, endYear: 2021, years: [2020, 2021] });
    expect(resolveYearRange(climate.dates, 1800, 1801)).toBeNull();
  });

  it('sums daily rainfall into annual totals instead of averaging daily rainfall', () => {
    const annual = aggregateAnnual(cityA, climate.dates, 2020, 2021);
    expect(annual).toHaveLength(2);
    // 366 days × 10 mm = 3660 mm (NOT the daily mean of 10 mm)
    expect(annual[0].precipTotal).toBeCloseTo(3660, 6);
    // 365 days × 20 mm = 7300 mm
    expect(annual[1].precipTotal).toBeCloseTo(7300, 6);
    expect(annual[0].rainyDays).toBe(366);
    expect(annual[0].meanTemp).toBe(20);
    expect(annual[1].meanTemp).toBe(21);
    expect(annual[0].tempComplete).toBe(true);
    expect(annual[0].precipComplete).toBe(true);
    expect(annual[0].days).toBe(366);
  });

  it('flags incomplete years when a single daily value is missing, without treating null as zero', () => {
    const annualB = aggregateAnnual(cityB, climate.dates, 2020, 2021);
    expect(annualB[0].tempComplete).toBe(true);
    expect(annualB[0].meanTemp).toBe(30);
    expect(annualB[1].tempComplete).toBe(false);
    expect(annualB[1].tempMissingDays).toBe(1);
    // All 364 reported days are 31 °C, so the mean of reported days is 31 — null is excluded, not counted as 0.
    expect(annualB[1].meanTemp).toBeCloseTo(31, 10);
    // Precipitation for 2021 is complete (null was only in tmean).
    expect(annualB[1].precipComplete).toBe(true);
    expect(annualB[1].precipTotal).toBeCloseTo(365, 6);
    expect(annualB[1].rainyDays).toBe(0); // 1 mm is below the 2.5 mm rainy-day threshold
  });

  it('sums monthly and seasonal rainfall to the annual total for complete years', () => {
    const monthly = aggregateMonthlyCycle(cityA, climate.dates, 2020, 2021);
    expect(monthly).toHaveLength(12);
    const monthlySum = monthly.reduce((acc, m) => acc + (m.meanPrecipTotal ?? 0), 0);
    expect(monthlySum).toBeCloseTo((3660 + 7300) / 2, 4);

    const seasonal = aggregateSeasonal(cityA, climate.dates, 2020, 2021);
    expect(seasonal.map((s) => s.id)).toEqual(['winter', 'premonsoon', 'monsoon', 'postmonsoon']);
    const seasonalSum = seasonal.reduce((acc, s) => acc + (s.meanPrecipTotal ?? 0), 0);
    expect(seasonalSum).toBeCloseTo((3660 + 7300) / 2, 4);
    expect(SEASONS.flatMap((s) => s.months)).toHaveLength(12);
  });

  it('computes anomalies relative to the stated baseline and excludes incomplete years', () => {
    const annualA = aggregateAnnual(cityA, climate.dates, 2020, 2021);
    const anomA = computeAnomalies(annualA, 'meanTemp', 2020, 2020);
    expect(anomA.baselineMean).toBe(20);
    expect(anomA.baselineYearCount).toBe(1);
    expect(anomA.points.map((p) => [p.year, p.anomaly])).toEqual([
      [2020, 0],
      [2021, 1],
    ]);

    const precipA = computeAnomalies(annualA, 'precipTotal', 2020, 2020);
    expect(precipA.baselineMean).toBeCloseTo(3660, 6);
    expect(precipA.points[1].anomaly).toBeCloseTo(3640, 6);
    expect(precipA.points[1].percentAnomaly).toBeCloseTo((3640 / 3660) * 100, 6);

    // City B's 2021 temperature year is incomplete → excluded from anomaly points.
    const annualB = aggregateAnnual(cityB, climate.dates, 2020, 2021);
    const anomB = computeAnomalies(annualB, 'meanTemp', 2020, 2020);
    expect(anomB.points.map((p) => p.year)).toEqual([2020]);
    // Moving the baseline changes the anomaly: this is why the baseline is always printed.
    const shifted = computeAnomalies(annualA, 'meanTemp', 2021, 2021);
    expect(shifted.baselineMean).toBe(21);
    expect(shifted.points[0].anomaly).toBe(-1);
  });

  it('fits trends over complete years and reports the total fitted change', () => {
    const annualA = aggregateAnnual(cityA, climate.dates, 2020, 2021);
    const trend = computeTrend(annualA, 'meanTemp')!;
    expect(trend.n).toBe(2);
    expect(trend.firstYear).toBe(2020);
    expect(trend.lastYear).toBe(2021);
    expect(trend.slopePerYear).toBeCloseTo(1, 10);
    expect(trend.slopePerDecade).toBeCloseTo(10, 10);
    expect(trend.totalChange).toBeCloseTo(1, 10);
    expect(trend.ci95PerDecade).toBeNull(); // df = 0 with two points

    // City B's incomplete 2021 is excluded by default.
    const annualB = aggregateAnnual(cityB, climate.dates, 2020, 2021);
    const trendB = computeTrend(annualB, 'meanTemp');
    expect(trendB).toBeNull(); // only one complete year remains
  });

  it('finds extremes, missing-data summaries and slices ranges', () => {
    const extremes = findExtremes(cityA, climate.dates, 2020, 2021);
    expect(extremes.hottestDay?.value).toBe(26);
    expect(extremes.hottestDay?.date.slice(0, 4)).toBe('2021');
    expect(extremes.coldestDay?.value).toBe(15);
    expect(extremes.coldestDay?.date.slice(0, 4)).toBe('2020');
    expect(extremes.wettestDay?.value).toBe(20);
    expect(extremes.wettestDay?.date.slice(0, 4)).toBe('2021');
    // A range with no data returns empty extremes rather than throwing.
    expect(findExtremes(cityA, climate.dates, 1800, 1801)).toEqual({ hottestDay: null, coldestDay: null, wettestDay: null });

    const missing = missingSummary(cityB, climate.dates, 2020, 2021);
    expect(missing.totalDays).toBe(731);
    expect(missing.tmean).toBe(1);
    expect(missing.precip).toBe(0);

    const sliced = sliceCityRange(cityA, climate.dates, 2021, 2021);
    expect(sliced.dates).toHaveLength(365);
    expect(sliced.dates[0]).toBe('2021-01-01');
    expect(sliced.tmean.every((v) => v === 21)).toBe(true);
    expect(RAINY_DAY_MM).toBe(2.5);
  });
});

describe('year × month climate heatmap cells (aggregateMonthlyByYear)', () => {
  it('returns 12 cells per year with complete monthly mean temperature and summed rainfall', () => {
    const climate = makeSyntheticClimate();
    const cityA = climate.cities[0];
    const cells = aggregateMonthlyByYear(cityA, climate.dates, 2020, 2021, 'meanTemp');
    expect(cells).toHaveLength(24);
    expect(cells.every((c) => c.complete)).toBe(true);
    expect(cells[0]).toEqual({ year: 2020, month: 1, value: 20, complete: true });
    // February 2020 has 29 days in the leap-aware fixture.
    expect(cells[1]).toEqual({ year: 2020, month: 2, value: 20, complete: true });
    expect(cells[12]).toEqual({ year: 2021, month: 1, value: 21, complete: true });

    const rain = aggregateMonthlyByYear(cityA, climate.dates, 2020, 2021, 'precipTotal');
    // 2020 has 10 mm every day; February 2020 has 29 leap days. 2021 has 20 mm every day.
    expect(rain[0]).toEqual({ year: 2020, month: 1, value: 310, complete: true });
    expect(rain[1]).toEqual({ year: 2020, month: 2, value: 290, complete: true });
    expect(rain[12]).toEqual({ year: 2021, month: 1, value: 620, complete: true });
  });

  it('keeps a month null and incomplete when any day is missing, never zero', () => {
    const climate = makeSyntheticClimate();
    const cityB = climate.cities[1];
    const cells = aggregateMonthlyByYear(cityB, climate.dates, 2021, 2021, 'meanTemp');
    // The fixture removes one mean-temperature day in January 2021.
    expect(cells[0]).toEqual({ year: 2021, month: 1, value: null, complete: false });
    expect(cells[1]).toEqual({ year: 2021, month: 2, value: 31, complete: true });
    // Rainfall for the same month is still complete and summed independently.
    const rain = aggregateMonthlyByYear(cityB, climate.dates, 2021, 2021, 'precipTotal');
    expect(rain[0]).toEqual({ year: 2021, month: 1, value: 31, complete: true });
  });

  it('marks years outside the snapshot as incomplete and returns nothing when entirely out of range', () => {
    const climate = makeSyntheticClimate();
    const partiallyCovered = aggregateMonthlyByYear(climate.cities[0], climate.dates, 2019, 2020, 'meanTemp');
    expect(partiallyCovered).toHaveLength(24);
    expect(partiallyCovered.slice(0, 12).every((c) => c.value === null && !c.complete)).toBe(true);
    expect(partiallyCovered.slice(12).every((c) => c.complete)).toBe(true);
    expect(aggregateMonthlyByYear(climate.cities[0], climate.dates, 2030, 2031)).toEqual([]);
  });
});

describe('bundled climate snapshot (real data)', () => {
  const climate = loadRealClimate();
  const jamshedpur = climate.cities.find((c) => c.id === 'jamshedpur')!;

  it('contains 8 cities × 12,784 days from 1991-01-01 to 2025-12-31 with no missing values', () => {
    expect(climate.cities).toHaveLength(8);
    expect(climate.cities.map((c) => c.id).sort()).toEqual(
      ['bengaluru', 'chennai', 'delhi', 'jamshedpur', 'kolkata', 'mumbai', 'nagpur', 'ranchi'].sort(),
    );
    expect(climate.dates).toHaveLength(12784);
    expect(climate.dates[0]).toBe('1991-01-01');
    expect(climate.dates[climate.dates.length - 1]).toBe('2025-12-31');
    for (const city of climate.cities) {
      expect(city.tmean).toHaveLength(12784);
      expect(city.tmean.some((v) => v === null)).toBe(false);
      expect(city.precip.some((v) => v === null)).toBe(false);
    }
    expect(availableYears(climate.dates)).toHaveLength(35);
    expect(climate.retrieval.period.completeYears).toBe(35);
  });

  it('reproduces the documented Jamshedpur annual figures and trend', () => {
    const annual = aggregateAnnual(jamshedpur, climate.dates, 1991, 2025);
    expect(annual).toHaveLength(35);
    expect(annual.every((r) => r.tempComplete && r.precipComplete)).toBe(true);
    expect(annual[0].year).toBe(1991);
    expect(annual[0].meanTemp).toBeCloseTo(26.0, 1);
    expect(annual[0].precipTotal).toBeCloseTo(1066.4, 1);

    const meanTemp = mean(annual.map((r) => r.meanTemp))!;
    expect(meanTemp).toBeCloseTo(26.3, 1);
    const meanRain = mean(annual.map((r) => r.precipTotal))!;
    expect(meanRain).toBeCloseTo(1233.6, 1);

    const trend = computeTrend(annual, 'meanTemp')!;
    expect(trend.n).toBe(35);
    expect(trend.slopePerDecade).toBeCloseTo(0.31, 2);
    expect(trend.totalChange).toBeCloseTo(1.04, 2);
    expect(trend.ci95PerDecade!.lower).toBeCloseTo(0.19, 2);
    expect(trend.ci95PerDecade!.upper).toBeCloseTo(0.42, 2);
    expect(trend.r2).not.toBeNull();
    expect(trend.r2!).toBeGreaterThan(0.35);
    expect(trend.r2!).toBeLessThanOrEqual(1);

    const warmest = annual.reduce((best, r) => ((r.meanTemp ?? -Infinity) > (best.meanTemp ?? -Infinity) ? r : best));
    const coolest = annual.reduce((best, r) => ((r.meanTemp ?? Infinity) < (best.meanTemp ?? Infinity) ? r : best));
    expect(warmest.year).toBe(2016);
    expect(warmest.meanTemp).toBeCloseTo(27.3, 1);
    expect(coolest.year).toBe(1992);
    expect(coolest.meanTemp).toBeCloseTo(25.6, 1);
  });

  it('keeps monthly and seasonal rainfall sums equal to the annual mean for complete years', () => {
    const monthly = aggregateMonthlyCycle(jamshedpur, climate.dates, 1991, 2025);
    const monthlySum = monthly.reduce((acc, m) => acc + (m.meanPrecipTotal ?? 0), 0);
    expect(monthlySum).toBeCloseTo(1233.6, 1);
    expect(monthly.every((m) => m.precipYearsUsed === 35 && m.precipIncompleteMonths === 0)).toBe(true);

    const seasonal = aggregateSeasonal(jamshedpur, climate.dates, 1991, 2025);
    const seasonalSum = seasonal.reduce((acc, s) => acc + (s.meanPrecipTotal ?? 0), 0);
    expect(seasonalSum).toBeCloseTo(1233.6, 1);
    const monsoon = seasonal.find((s) => s.id === 'monsoon')!;
    // Jamshedpur is monsoon-fed: Jun–Sep should dominate annual rainfall.
    expect(monsoon.meanPrecipTotal!).toBeGreaterThan(700);
  });

  it('reproduces the baseline anomaly against 1991–2020 and shows sensitivity to the baseline', () => {
    const annual = aggregateAnnual(jamshedpur, climate.dates, 1991, 2025);
    const anomalies = computeAnomalies(annual, 'meanTemp', 1991, 2020);
    expect(anomalies.baselineYearCount).toBe(30);
    expect(anomalies.baselineMean!).toBeCloseTo(26.2, 1);
    const recent = anomalies.points.filter((p) => p.year >= 2014 && p.year <= 2025);
    expect(recent).toHaveLength(12);
    const recentMeanAnomaly = mean(recent.map((p) => p.anomaly))!;
    expect(recentMeanAnomaly).toBeCloseTo(0.46, 1);
    expect(mean(recent.map((p) => p.anomaly))).not.toBeNull();

    const laterBaseline = computeAnomalies(annual, 'meanTemp', 1991, 2010);
    expect(laterBaseline.baselineMean).not.toBeCloseTo(anomalies.baselineMean!, 2);
    expect(laterBaseline.baselineYearCount).toBe(20);
  });

  it('finds Ranchi wetter than Jamshedpur on average and in most shared years', () => {
    const ranchi = climate.cities.find((c) => c.id === 'ranchi')!;
    const a = aggregateAnnual(jamshedpur, climate.dates, 1991, 2025);
    const b = aggregateAnnual(ranchi, climate.dates, 1991, 2025);
    const meanA = mean(a.map((r) => r.precipTotal))!;
    const meanB = mean(b.map((r) => r.precipTotal))!;
    expect(meanA).toBeCloseTo(1233.6, 1);
    expect(meanB).toBeCloseTo(1338.1, 1);
    expect(meanB).toBeGreaterThan(meanA);
    const ranchiWetter = a.filter((r, i) => (b[i].precipTotal ?? 0) > (r.precipTotal ?? 0)).length;
    expect(ranchiWetter).toBe(27);
  });
});

describe('yearly controlled climate fixture (builder sanity)', () => {
  it('creates exact yearly totals and honours the 2.5 mm rainy-day threshold', () => {
    const c = makeYearlyClimate([
      { id: 'x', name: 'X', years: [{ year: 2001, temp: 20, annualPrecip: 1000 }, { year: 2002, temp: 21, annualPrecip: 2.4 }] },
    ]);
    const annual = aggregateAnnual(c.cities[0], c.dates, 2001, 2002);
    expect(annual[0].precipTotal).toBe(1000);
    expect(annual[1].precipTotal).toBe(2.4);
    expect(annual[0].rainyDays).toBe(1); // 1000 mm day counts
    expect(annual[1].rainyDays).toBe(0); // 2.4 mm < 2.5 mm
  });
});
