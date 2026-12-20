/**
 * Climate aggregation and analysis utilities.
 *
 * Conventions:
 *  - Daily mean/max/min temperature aggregation uses the arithmetic mean of
 *    available daily values.
 *  - Precipitation aggregation uses TOTALS: daily totals are summed within a
 *    year / month / season, then those totals are averaged across years.
 *  - Missing observations are excluded and counted; they are never treated as 0.
 *  - A year/month/season is "complete" when every calendar day has a value.
 */
import type { CityDaily } from '../../types/data';
import type {
  AnomalyPoint,
  AnomalyResult,
  AnnualClimateRecord,
  ClimateExtremes,
  DailyExtreme,
  MissingSummary,
  MonthlyClimateRecord,
  SeasonalClimateRecord,
  SeriesTrend,
} from '../../types/climate';
import { isFiniteNumber, linearRegression, mean, slopeConfidenceInterval95 } from './core';

export const MONTH_LABELS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** India Meteorological Department (IMD) seasonal definitions, within a calendar year. */
export const SEASONS: { id: SeasonalClimateRecord['id']; label: string; monthsLabel: string; months: number[] }[] = [
  { id: 'winter', label: 'Winter', monthsLabel: 'Jan–Feb', months: [1, 2] },
  { id: 'premonsoon', label: 'Pre-monsoon', monthsLabel: 'Mar–May', months: [3, 4, 5] },
  { id: 'monsoon', label: 'Monsoon', monthsLabel: 'Jun–Sep', months: [6, 7, 8, 9] },
  { id: 'postmonsoon', label: 'Post-monsoon', monthsLabel: 'Oct–Dec', months: [10, 11, 12] },
];

/** IMD defines a rainy day as a day with rainfall ≥ 2.5 mm. */
export const RAINY_DAY_MM = 2.5;

export interface YearRange {
  start: number;
  /** Inclusive index of the last day of the year. */
  end: number;
  days: number;
}

const yearIndexCache = new WeakMap<readonly string[], Map<number, YearRange>>();

/** Build (and cache) the contiguous day-index range of each calendar year in a date column. */
export function getYearIndex(dates: readonly string[]): Map<number, YearRange> {
  const cached = yearIndexCache.get(dates);
  if (cached) return cached;
  const map = new Map<number, YearRange>();
  for (let i = 0; i < dates.length; i += 1) {
    const year = Number(dates[i].slice(0, 4));
    const range = map.get(year);
    if (!range) map.set(year, { start: i, end: i, days: 1 });
    else {
      range.end = i;
      range.days += 1;
    }
  }
  yearIndexCache.set(dates, map);
  return map;
}

export function availableYears(dates: readonly string[]): number[] {
  return [...getYearIndex(dates).keys()].sort((a, b) => a - b);
}

/** Restrict a requested year range to years that exist in the date column. */
export function resolveYearRange(
  dates: readonly string[],
  startYear: number,
  endYear: number,
): { startYear: number; endYear: number; years: number[] } | null {
  const lo = Math.min(startYear, endYear);
  const hi = Math.max(startYear, endYear);
  const years = availableYears(dates).filter((y) => y >= lo && y <= hi);
  if (years.length === 0) return null;
  return { startYear: years[0], endYear: years[years.length - 1], years };
}

function dayIndexBounds(dates: readonly string[], startYear: number, endYear: number): { start: number; end: number } | null {
  const range = resolveYearRange(dates, startYear, endYear);
  if (!range) return null;
  const index = getYearIndex(dates);
  const first = index.get(range.years[0]);
  const last = index.get(range.years[range.years.length - 1]);
  if (!first || !last) return null;
  return { start: first.start, end: last.end };
}

/* --------------------------- Annual aggregation --------------------------- */

export function aggregateAnnual(
  city: CityDaily,
  dates: readonly string[],
  startYear: number,
  endYear: number,
): AnnualClimateRecord[] {
  const index = getYearIndex(dates);
  const out: AnnualClimateRecord[] = [];
  for (let year = startYear; year <= endYear; year += 1) {
    const range = index.get(year);
    if (!range) continue;

    let tempSum = 0;
    let tempN = 0;
    let maxSum = 0;
    let maxN = 0;
    let minSum = 0;
    let minN = 0;
    let precipSum = 0;
    let precipN = 0;
    let rainyDays = 0;

    for (let i = range.start; i <= range.end; i += 1) {
      const t = city.tmean[i];
      if (isFiniteNumber(t)) {
        tempSum += t;
        tempN += 1;
      }
      const tx = city.tmax[i];
      if (isFiniteNumber(tx)) {
        maxSum += tx;
        maxN += 1;
      }
      const tn = city.tmin[i];
      if (isFiniteNumber(tn)) {
        minSum += tn;
        minN += 1;
      }
      const p = city.precip[i];
      if (isFiniteNumber(p)) {
        precipSum += p;
        precipN += 1;
        if (p >= RAINY_DAY_MM) rainyDays += 1;
      }
    }

    out.push({
      year,
      days: range.days,
      meanTemp: tempN > 0 ? tempSum / tempN : null,
      meanTempMax: maxN > 0 ? maxSum / maxN : null,
      meanTempMin: minN > 0 ? minSum / minN : null,
      precipTotal: precipN > 0 ? precipSum : null,
      rainyDays,
      tempMissingDays: range.days - tempN,
      precipMissingDays: range.days - precipN,
      tempComplete: tempN === range.days,
      precipComplete: precipN === range.days,
    });
  }
  return out;
}

/* --------------------------- Monthly aggregation -------------------------- */

/**
 * Calendar-month climatology over complete years:
 *  - temperature: mean of all available daily values in that calendar month
 *  - rainfall: for each year sum daily totals within the month, then average
 *    those monthly totals across years (only complete months are used).
 */
export function aggregateMonthlyCycle(
  city: CityDaily,
  dates: readonly string[],
  startYear: number,
  endYear: number,
): MonthlyClimateRecord[] {
  const index = getYearIndex(dates);
  interface MonthAcc {
    tempSum: number;
    tempN: number;
    maxSum: number;
    maxN: number;
    minSum: number;
    minN: number;
    precipTotals: number[];
    precipIncompleteMonths: number;
  }
  const acc: MonthAcc[] = MONTH_LABELS.map(() => ({
    tempSum: 0,
    tempN: 0,
    maxSum: 0,
    maxN: 0,
    minSum: 0,
    minN: 0,
    precipTotals: [],
    precipIncompleteMonths: 0,
  }));

  for (let year = startYear; year <= endYear; year += 1) {
    const range = index.get(year);
    if (!range) continue;

    const yearPrecip = MONTH_LABELS.map(() => ({ sum: 0, valid: 0, days: 0 }));

    for (let i = range.start; i <= range.end; i += 1) {
      const month = Number(dates[i].slice(5, 7)) - 1;
      if (month < 0 || month > 11) continue;
      const bucket = acc[month];

      const t = city.tmean[i];
      if (isFiniteNumber(t)) {
        bucket.tempSum += t;
        bucket.tempN += 1;
      }
      const tx = city.tmax[i];
      if (isFiniteNumber(tx)) {
        bucket.maxSum += tx;
        bucket.maxN += 1;
      }
      const tn = city.tmin[i];
      if (isFiniteNumber(tn)) {
        bucket.minSum += tn;
        bucket.minN += 1;
      }

      const p = city.precip[i];
      const pb = yearPrecip[month];
      pb.days += 1;
      if (isFiniteNumber(p)) {
        pb.sum += p;
        pb.valid += 1;
      }
    }

    for (let m = 0; m < 12; m += 1) {
      const pb = yearPrecip[m];
      if (pb.days === 0) continue;
      if (pb.valid === pb.days) acc[m].precipTotals.push(pb.sum);
      else acc[m].precipIncompleteMonths += 1;
    }
  }

  return acc.map((bucket, i) => {
    const month = i + 1;
    return {
      month,
      label: MONTH_LABELS[i],
      meanTemp: bucket.tempN > 0 ? bucket.tempSum / bucket.tempN : null,
      meanTempMax: bucket.maxN > 0 ? bucket.maxSum / bucket.maxN : null,
      meanTempMin: bucket.minN > 0 ? bucket.minSum / bucket.minN : null,
      meanPrecipTotal: bucket.precipTotals.length > 0 ? mean(bucket.precipTotals) : null,
      precipYearsUsed: bucket.precipTotals.length,
      precipIncompleteMonths: bucket.precipIncompleteMonths,
      tempDays: bucket.tempN,
    };
  });
}

/* -------------------------- Seasonal aggregation -------------------------- */

export function aggregateSeasonal(
  city: CityDaily,
  dates: readonly string[],
  startYear: number,
  endYear: number,
): SeasonalClimateRecord[] {
  const index = getYearIndex(dates);
  return SEASONS.map((season) => {
    const monthSet = new Set(season.months);
    let tempSum = 0;
    let tempN = 0;
    let maxSum = 0;
    let maxN = 0;
    let minSum = 0;
    let minN = 0;
    const precipTotals: number[] = [];
    let precipIncompleteYears = 0;

    for (let year = startYear; year <= endYear; year += 1) {
      const range = index.get(year);
      if (!range) continue;
      let seasonDays = 0;
      let precipValidDays = 0;
      let precipSum = 0;

      for (let i = range.start; i <= range.end; i += 1) {
        const month = Number(dates[i].slice(5, 7));
        if (!monthSet.has(month)) continue;
        seasonDays += 1;

        const t = city.tmean[i];
        if (isFiniteNumber(t)) {
          tempSum += t;
          tempN += 1;
        }
        const tx = city.tmax[i];
        if (isFiniteNumber(tx)) {
          maxSum += tx;
          maxN += 1;
        }
        const tn = city.tmin[i];
        if (isFiniteNumber(tn)) {
          minSum += tn;
          minN += 1;
        }
        const p = city.precip[i];
        if (isFiniteNumber(p)) {
          precipSum += p;
          precipValidDays += 1;
        }
      }

      if (seasonDays > 0) {
        if (precipValidDays === seasonDays) precipTotals.push(precipSum);
        else precipIncompleteYears += 1;
      }
    }

    return {
      id: season.id,
      label: season.label,
      monthsLabel: season.monthsLabel,
      months: [...season.months],
      meanTemp: tempN > 0 ? tempSum / tempN : null,
      meanTempMax: maxN > 0 ? maxSum / maxN : null,
      meanTempMin: minN > 0 ? minSum / minN : null,
      meanPrecipTotal: precipTotals.length > 0 ? mean(precipTotals) : null,
      precipYearsUsed: precipTotals.length,
      precipIncompleteYears,
      tempDays: tempN,
    };
  });
}

/* ------------------------------ Anomalies --------------------------------- */

export type AnomalyVariable = 'meanTemp' | 'precipTotal';

function isCompleteFor(record: AnnualClimateRecord, variable: AnomalyVariable): boolean {
  return variable === 'precipTotal' ? record.precipComplete : record.tempComplete;
}

/**
 * Annual anomalies relative to the mean of a stated baseline period.
 * Incomplete years (any missing day for the chosen variable) are excluded.
 * For rainfall, a percentage anomaly is also returned when the baseline mean > 0.
 */
export function computeAnomalies(
  annual: readonly AnnualClimateRecord[],
  variable: AnomalyVariable,
  baselineStart: number,
  baselineEnd: number,
): AnomalyResult {
  const valueOf = (r: AnnualClimateRecord): number | null => (variable === 'precipTotal' ? r.precipTotal : r.meanTemp);

  const baselineValues: number[] = [];
  for (const r of annual) {
    if (r.year < baselineStart || r.year > baselineEnd) continue;
    if (!isCompleteFor(r, variable)) continue;
    const v = valueOf(r);
    if (isFiniteNumber(v)) baselineValues.push(v);
  }
  const baselineMean = mean(baselineValues);

  const points: AnomalyPoint[] = [];
  if (baselineMean !== null) {
    for (const r of annual) {
      if (!isCompleteFor(r, variable)) continue;
      const v = valueOf(r);
      if (!isFiniteNumber(v)) continue;
      const anomaly = v - baselineMean;
      points.push({
        year: r.year,
        value: v,
        anomaly,
        percentAnomaly: variable === 'precipTotal' && baselineMean > 0 ? (anomaly / baselineMean) * 100 : null,
      });
    }
  }

  return {
    baselineStart,
    baselineEnd,
    baselineMean,
    baselineYearCount: baselineValues.length,
    points,
  };
}

/* -------------------------------- Trend ----------------------------------- */

/**
 * OLS linear trend of annual values against calendar year.
 * Complete years only. Slope is reported per year and per decade; totalChange
 * is slopePerYear × (lastYear − firstYear). The 95% CI uses the t distribution.
 */
export function computeTrend(
  annual: readonly AnnualClimateRecord[],
  variable: AnomalyVariable,
  requireComplete = true,
): SeriesTrend | null {
  const valueOf = (r: AnnualClimateRecord): number | null => (variable === 'precipTotal' ? r.precipTotal : r.meanTemp);
  const points: { x: number; y: number }[] = [];
  for (const r of annual) {
    if (requireComplete && !isCompleteFor(r, variable)) continue;
    const v = valueOf(r);
    if (isFiniteNumber(v)) points.push({ x: r.year, y: v });
  }
  const reg = linearRegression(points);
  if (!reg) return null;

  const firstYear = points[0].x;
  const lastYear = points[points.length - 1].x;
  const ci = slopeConfidenceInterval95(reg);

  return {
    variable,
    firstYear,
    lastYear,
    n: reg.n,
    intercept: reg.intercept,
    slopePerYear: reg.slope,
    slopePerDecade: reg.slope * 10,
    totalChange: reg.slope * (lastYear - firstYear),
    r2: reg.r2,
    ci95PerDecade: ci ? { lower: ci.lower * 10, upper: ci.upper * 10 } : null,
  };
}

/* ------------------------------- Extremes --------------------------------- */

export function findExtremes(
  city: CityDaily,
  dates: readonly string[],
  startYear: number,
  endYear: number,
): ClimateExtremes {
  const bounds = dayIndexBounds(dates, startYear, endYear);
  if (!bounds) return { hottestDay: null, coldestDay: null, wettestDay: null };

  let hottest: DailyExtreme | null = null;
  let coldest: DailyExtreme | null = null;
  let wettest: DailyExtreme | null = null;

  for (let i = bounds.start; i <= bounds.end; i += 1) {
    const tx = city.tmax[i];
    if (isFiniteNumber(tx) && (!hottest || tx > hottest.value)) hottest = { value: tx, date: dates[i] };
    const tn = city.tmin[i];
    if (isFiniteNumber(tn) && (!coldest || tn < coldest.value)) coldest = { value: tn, date: dates[i] };
    const p = city.precip[i];
    if (isFiniteNumber(p) && (!wettest || p > wettest.value)) wettest = { value: p, date: dates[i] };
  }

  return { hottestDay: hottest, coldestDay: coldest, wettestDay: wettest };
}

/* ----------------------------- Missing data ------------------------------- */

export function missingSummary(
  city: CityDaily,
  dates: readonly string[],
  startYear: number,
  endYear: number,
): MissingSummary {
  const bounds = dayIndexBounds(dates, startYear, endYear);
  const summary: MissingSummary = { totalDays: 0, tmean: 0, tmax: 0, tmin: 0, precip: 0 };
  if (!bounds) return summary;

  for (let i = bounds.start; i <= bounds.end; i += 1) {
    summary.totalDays += 1;
    if (!isFiniteNumber(city.tmean[i])) summary.tmean += 1;
    if (!isFiniteNumber(city.tmax[i])) summary.tmax += 1;
    if (!isFiniteNumber(city.tmin[i])) summary.tmin += 1;
    if (!isFiniteNumber(city.precip[i])) summary.precip += 1;
  }
  return summary;
}

/** Slice a city's daily data to a requested year range (returns copies, never mutates). */
export function sliceCityRange(
  city: CityDaily,
  dates: readonly string[],
  startYear: number,
  endYear: number,
): { dates: string[]; tmean: (number | null)[]; tmax: (number | null)[]; tmin: (number | null)[]; precip: (number | null)[] } {
  const bounds = dayIndexBounds(dates, startYear, endYear);
  if (!bounds) return { dates: [], tmean: [], tmax: [], tmin: [], precip: [] };
  return {
    dates: dates.slice(bounds.start, bounds.end + 1),
    tmean: city.tmean.slice(bounds.start, bounds.end + 1),
    tmax: city.tmax.slice(bounds.start, bounds.end + 1),
    tmin: city.tmin.slice(bounds.start, bounds.end + 1),
    precip: city.precip.slice(bounds.start, bounds.end + 1),
  };
}

/* --------------------------- Monthly heatmap grid ------------------------- */

export interface MonthlyHeatCell {
  year: number;
  month: number;
  /** Mean temperature (°C) or rainfall total (mm); null when a day is missing. */
  value: number | null;
  complete: boolean;
}

/**
 * Year × month grid used by the Climate Lab heatmap. A month is complete only when
 * every calendar day in that month has a value; incomplete months stay null so
 * they are never drawn as zero or misread as real measurements.
 */
export function aggregateMonthlyByYear(
  city: CityDaily,
  dates: readonly string[],
  startYear: number,
  endYear: number,
  variable: 'meanTemp' | 'precipTotal' = 'meanTemp',
): MonthlyHeatCell[] {
  const bounds = dayIndexBounds(dates, startYear, endYear);
  const cells: MonthlyHeatCell[] = [];
  if (!bounds) return cells;
  const buckets = new Map<string, { sum: number; n: number; expected: number }>();
  for (let year = startYear; year <= endYear; year += 1) {
    for (let month = 1; month <= 12; month += 1) {
      buckets.set(`${year}-${month}`, {
        sum: 0,
        n: 0,
        expected: new Date(Date.UTC(year, month, 0)).getUTCDate(),
      });
    }
  }
  for (let i = bounds.start; i <= bounds.end; i += 1) {
    const date = dates[i];
    const year = Number(date.slice(0, 4));
    const month = Number(date.slice(5, 7));
    const bucket = buckets.get(`${year}-${month}`);
    if (!bucket) continue;
    const value = variable === 'meanTemp' ? city.tmean[i] : city.precip[i];
    if (isFiniteNumber(value)) {
      bucket.sum += value;
      bucket.n += 1;
    }
  }
  for (let year = startYear; year <= endYear; year += 1) {
    for (let month = 1; month <= 12; month += 1) {
      const bucket = buckets.get(`${year}-${month}`)!;
      const complete = bucket.n === bucket.expected && bucket.expected > 0;
      cells.push({
        year,
        month,
        value: complete ? (variable === 'meanTemp' ? bucket.sum / bucket.n : bucket.sum) : null,
        complete,
      });
    }
  }
  return cells;
}
