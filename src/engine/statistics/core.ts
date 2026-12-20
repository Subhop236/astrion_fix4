/**
 * ASTRION core statistical utilities.
 *
 * Every formula here is deterministic, unit-tested and documented in
 * docs/SCIENTIFIC_METHODS.md. Missing values (null / non-finite) are excluded
 * from means and counts — they are never replaced with zero.
 */

export function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

/** Keep only finite numbers from a possibly-null series. */
export function validNumbers(values: readonly (number | null | undefined)[]): number[] {
  const out: number[] = [];
  for (const v of values) if (isFiniteNumber(v)) out.push(v);
  return out;
}

/** Arithmetic mean of finite numbers; null for an empty input. */
export function mean(values: readonly (number | null | undefined)[]): number | null {
  let sum = 0;
  let n = 0;
  for (const v of values) {
    if (isFiniteNumber(v)) {
      sum += v;
      n += 1;
    }
  }
  return n === 0 ? null : sum / n;
}

export function sum(values: readonly (number | null | undefined)[]): number {
  let total = 0;
  for (const v of values) if (isFiniteNumber(v)) total += v;
  return total;
}

/** Median of finite numbers (average of the two middle values for even n); null when empty. */
export function median(values: readonly (number | null | undefined)[]): number | null {
  const nums = validNumbers(values).sort((a, b) => a - b);
  if (nums.length === 0) return null;
  const mid = Math.floor(nums.length / 2);
  return nums.length % 2 === 1 ? nums[mid] : (nums[mid - 1] + nums[mid]) / 2;
}

export function minMax(values: readonly (number | null | undefined)[]): { min: number; max: number } | null {
  let min = Infinity;
  let max = -Infinity;
  for (const v of values) {
    if (isFiniteNumber(v)) {
      if (v < min) min = v;
      if (v > max) max = v;
    }
  }
  return min === Infinity ? null : { min, max };
}

/** Sample standard deviation (n − 1 denominator). Null for fewer than 2 values. */
export function sampleStdDev(values: readonly (number | null | undefined)[]): number | null {
  const nums = validNumbers(values);
  if (nums.length < 2) return null;
  const m = sum(nums) / nums.length;
  let ss = 0;
  for (const v of nums) ss += (v - m) ** 2;
  return Math.sqrt(ss / (nums.length - 1));
}

export interface LinearRegressionResult {
  n: number;
  slope: number;
  intercept: number;
  /** Coefficient of determination R²; null when y has no variance. */
  r2: number | null;
  /** Standard error of the slope; null when n ≤ 2 or x has no variance. */
  seSlope: number | null;
  df: number;
  xMean: number;
  yMean: number;
}

export interface Point {
  x: number;
  y: number;
}

/**
 * Ordinary least squares simple linear regression: y = intercept + slope · x.
 *
 *   slope     = Σ((xᵢ − x̄)(yᵢ − ȳ)) / Σ(xᵢ − x̄)²
 *   intercept = ȳ − slope · x̄
 *   R²        = 1 − SSE / SST,  SSE = Σ(yᵢ − ŷᵢ)²,  SST = Σ(yᵢ − ȳ)²
 *   SE(slope) = √( (SSE / (n − 2)) / Σ(xᵢ − x̄)² )
 */
export function linearRegression(points: readonly Point[]): LinearRegressionResult | null {
  const pts = points.filter((p) => isFiniteNumber(p.x) && isFiniteNumber(p.y));
  const n = pts.length;
  if (n < 2) return null;

  let xSum = 0;
  let ySum = 0;
  for (const p of pts) {
    xSum += p.x;
    ySum += p.y;
  }
  const xMean = xSum / n;
  const yMean = ySum / n;

  let sxx = 0;
  let sxy = 0;
  let syy = 0;
  for (const p of pts) {
    const dx = p.x - xMean;
    const dy = p.y - yMean;
    sxx += dx * dx;
    sxy += dx * dy;
    syy += dy * dy;
  }
  if (sxx === 0) return null;

  const slope = sxy / sxx;
  const intercept = yMean - slope * xMean;

  let sse = 0;
  for (const p of pts) {
    const residual = p.y - (intercept + slope * p.x);
    sse += residual * residual;
  }

  const r2 = syy === 0 ? null : 1 - sse / syy;
  const df = n - 2;
  const seSlope = df > 0 ? Math.sqrt(sse / df / sxx) : null;

  return { n, slope, intercept, r2, seSlope, df, xMean, yMean };
}

/** Two-tailed 95% t critical values for df 1–30 (standard statistical table). */
const T_CRITICAL_95 = [
  12.706, 4.303, 3.182, 2.776, 2.571, 2.447, 2.365, 2.306, 2.262, 2.228, 2.201, 2.179, 2.16, 2.145, 2.131,
  2.12, 2.11, 2.101, 2.093, 2.086, 2.08, 2.074, 2.069, 2.064, 2.06, 2.056, 2.052, 2.048, 2.045, 2.042,
];

/**
 * Approximate two-tailed 95% t critical value. Exact table values are used for
 * df ≤ 30; a standard large-sample approximation is used above 30.
 */
export function tCritical95(df: number): number {
  if (df < 1) return Number.NaN;
  if (df <= 30) return T_CRITICAL_95[Math.floor(df) - 1];
  return 1.959964 + 2.37227 / df + 3.6 / (df * df);
}

export interface ConfidenceInterval {
  lower: number;
  upper: number;
  margin: number;
}

/** 95% confidence interval for the OLS slope: slope ± t(0.975, n−2) · SE(slope). */
export function slopeConfidenceInterval95(reg: LinearRegressionResult): ConfidenceInterval | null {
  if (reg.seSlope === null || reg.df < 1) return null;
  const margin = tCritical95(reg.df) * reg.seSlope;
  return { lower: reg.slope - margin, upper: reg.slope + margin, margin };
}

/**
 * Trailing moving average of a series. Entry i is the mean of the `window`
 * values ending at i; it is null until `window` consecutive finite values exist.
 */
export function movingAverage(values: readonly (number | null | undefined)[], window: number): (number | null)[] {
  if (!Number.isInteger(window) || window < 1) return values.map(() => null);
  const out: (number | null)[] = new Array(values.length).fill(null);
  for (let i = window - 1; i < values.length; i += 1) {
    let total = 0;
    let ok = true;
    for (let j = i - window + 1; j <= i; j += 1) {
      const v = values[j];
      if (!isFiniteNumber(v)) {
        ok = false;
        break;
      }
      total += v;
    }
    out[i] = ok ? total / window : null;
  }
  return out;
}

/** Percentage difference relative to `from`; null when `from` is 0 or missing. */
export function percentDifference(from: number | null, to: number | null): number | null {
  if (!isFiniteNumber(from) || !isFiniteNumber(to) || from === 0) return null;
  return ((to - from) / Math.abs(from)) * 100;
}

/** Round to a fixed number of decimal places (half away from zero for positives). */
export function roundTo(value: number, digits = 1): number {
  const factor = 10 ** digits;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

/** Clamp a number into [min, max]. */
export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
