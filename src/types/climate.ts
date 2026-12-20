/** Derived climate-analysis records produced by the ASTRION statistics engine. */

export interface AnnualClimateRecord {
  year: number;
  /** Calendar days in the year (365 or 366 — leap years are handled by date). */
  days: number;
  meanTemp: number | null;
  meanTempMax: number | null;
  meanTempMin: number | null;
  /** Sum of daily precipitation totals (mm). Never an average of daily totals. */
  precipTotal: number | null;
  /** Days with precipitation ≥ 2.5 mm (India Meteorological Department rainy-day threshold). */
  rainyDays: number;
  tempMissingDays: number;
  precipMissingDays: number;
  tempComplete: boolean;
  precipComplete: boolean;
}

export interface MonthlyClimateRecord {
  month: number;
  label: string;
  meanTemp: number | null;
  meanTempMax: number | null;
  meanTempMin: number | null;
  /** Average of complete calendar-month precipitation totals across years (mm). */
  meanPrecipTotal: number | null;
  precipYearsUsed: number;
  precipIncompleteMonths: number;
  tempDays: number;
}

export interface SeasonalClimateRecord {
  id: 'winter' | 'premonsoon' | 'monsoon' | 'postmonsoon';
  label: string;
  monthsLabel: string;
  months: number[];
  meanTemp: number | null;
  meanTempMax: number | null;
  meanTempMin: number | null;
  /** Average seasonal precipitation total per year (mm). */
  meanPrecipTotal: number | null;
  precipYearsUsed: number;
  precipIncompleteYears: number;
  tempDays: number;
}

export interface AnomalyPoint {
  year: number;
  value: number;
  /** value − baselineMean */
  anomaly: number;
  /** (anomaly / baselineMean) × 100, only for rainfall when the baseline mean is positive. */
  percentAnomaly: number | null;
}

export interface AnomalyResult {
  baselineStart: number;
  baselineEnd: number;
  baselineMean: number | null;
  baselineYearCount: number;
  points: AnomalyPoint[];
}

export interface SeriesTrend {
  variable: 'meanTemp' | 'precipTotal';
  firstYear: number;
  lastYear: number;
  n: number;
  intercept: number;
  slopePerYear: number;
  slopePerDecade: number;
  totalChange: number;
  r2: number | null;
  ci95PerDecade: { lower: number; upper: number } | null;
}

export interface DailyExtreme {
  value: number;
  date: string;
}

export interface ClimateExtremes {
  hottestDay: DailyExtreme | null;
  coldestDay: DailyExtreme | null;
  wettestDay: DailyExtreme | null;
}

export interface MissingSummary {
  totalDays: number;
  tmean: number;
  tmax: number;
  tmin: number;
  precip: number;
}
