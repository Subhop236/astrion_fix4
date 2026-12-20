/** Number, date and measurement formatting helpers. Invalid/missing numbers always render "—". */

const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const EM_DASH = '—';

export function isMissingNumber(value: number | null | undefined): value is null | undefined {
  return value === null || value === undefined || !Number.isFinite(value);
}

/** Fixed-decimal number with Indian digit grouping. Returns "—" for missing values. */
export function formatNumber(value: number | null | undefined, digits = 1): string {
  if (isMissingNumber(value)) return EM_DASH;
  return value.toLocaleString('en-IN', { minimumFractionDigits: digits, maximumFractionDigits: digits });
}

/** Integer count with Indian digit grouping. */
export function formatCount(value: number | null | undefined): string {
  if (isMissingNumber(value)) return EM_DASH;
  return Math.round(value).toLocaleString('en-IN');
}

/** Signed fixed-decimal value, e.g. +0.42 or -0.18. */
export function formatSigned(value: number | null | undefined, digits = 2): string {
  if (isMissingNumber(value)) return EM_DASH;
  const rounded = Number(value.toFixed(digits));
  const sign = rounded > 0 ? '+' : '';
  return `${sign}${formatNumber(rounded, digits)}`;
}

export function formatPercent(value: number | null | undefined, digits = 1): string {
  if (isMissingNumber(value)) return EM_DASH;
  const sign = value > 0 ? '+' : '';
  return `${sign}${formatNumber(value, digits)}%`;
}

/** "2024-05-01" → "1 May 2024" (no timezone conversion). */
export function formatIsoDate(iso: string | null | undefined): string {
  if (!iso) return EM_DASH;
  const [y, m, d] = iso.split('-').map(Number);
  if (!y || !m || !d) return iso;
  return `${d} ${MONTHS_SHORT[m - 1]} ${y}`;
}

/** ISO timestamp → "19 Dec 2026, 11:37 UTC". */
export function formatDateTimeUtc(iso: string | null | undefined): string {
  if (!iso) return EM_DASH;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  const day = date.getUTCDate();
  const month = MONTHS_SHORT[date.getUTCMonth()];
  const year = date.getUTCFullYear();
  const hh = String(date.getUTCHours()).padStart(2, '0');
  const mm = String(date.getUTCMinutes()).padStart(2, '0');
  return `${day} ${month} ${year}, ${hh}:${mm} UTC`;
}

export function monthName(month: number, lang: 'en' | 'hi' = 'en'): string {
  const en = MONTHS_SHORT[month - 1] ?? String(month);
  if (lang === 'en') return en;
  return ['जन', 'फ़र', 'मार्च', 'अप्रैल', 'मई', 'जून', 'जुल', 'अग', 'सित', 'अक्तू', 'नव', 'दिस'][month - 1] ?? en;
}

/**
 * Format a value with its asymmetric uncertainty from the archive.
 * The archive stores err1 as the upper uncertainty and err2 as the lower
 * uncertainty (commonly negative). Missing uncertainties render "± not reported".
 */
export function formatUncertainty(
  value: number | null | undefined,
  errPlus: number | null | undefined,
  errMinus: number | null | undefined,
  digits = 2,
): string {
  if (isMissingNumber(value)) return EM_DASH;
  const base = formatNumber(value, digits);
  const up = isMissingNumber(errPlus) ? null : Math.abs(errPlus);
  const down = isMissingNumber(errMinus) ? null : Math.abs(errMinus);
  if (up === null && down === null) return `${base} ± not reported`;
  const u = up ?? 0;
  const d = down ?? 0;
  if (Math.abs(u - d) <= 0.0005 * Math.max(1, Math.abs(value)) || Math.abs(u - d) < 1e-9) {
    return `${base} ± ${formatNumber(u, Math.max(1, digits))}`;
  }
  return `${base} (+${formatNumber(u, digits)} / −${formatNumber(d, digits)})`;
}

export function parsecsToLightYears(pc: number): number {
  return pc * 3.261563777;
}

/** Convert a value to a short string safe for filenames. */
export function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
}

export function classNames(...parts: (string | false | null | undefined)[]): string {
  return parts.filter(Boolean).join(' ');
}
