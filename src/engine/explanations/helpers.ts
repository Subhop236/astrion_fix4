/** Shared helpers for the deterministic explanation engine. */
import type { Language } from '../../types';

export const CITY_NAMES_HI: Record<string, string> = {
  jamshedpur: 'जमशेदपुर',
  ranchi: 'राँची',
  mumbai: 'मुंबई',
  delhi: 'दिल्ली',
  chennai: 'चेन्नई',
  kolkata: 'कोलकाता',
  bengaluru: 'बेंगलुरु',
  nagpur: 'नागपुर',
};

export function localCityName(cityId: string, englishName: string, lang: Language): string {
  return lang === 'hi' ? (CITY_NAMES_HI[cityId] ?? englishName) : englishName;
}

const HI_MONTHS = [
  'जनवरी',
  'फ़रवरी',
  'मार्च',
  'अप्रैल',
  'मई',
  'जून',
  'जुलाई',
  'अगस्त',
  'सितंबर',
  'अक्टूबर',
  'नवंबर',
  'दिसंबर',
];

export function localMonthName(month: number, lang: Language): string {
  return lang === 'hi' ? (HI_MONTHS[month - 1] ?? String(month)) : ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'][month - 1];
}

export function signed(v: number, digits = 2): string {
  const rounded = Number(v.toFixed(digits));
  const sign = rounded > 0 ? '+' : rounded < 0 ? '−' : '';
  return `${sign}${Math.abs(rounded).toFixed(digits)}`;
}

export function num(v: number, digits = 1): string {
  return v.toLocaleString('en-IN', { minimumFractionDigits: digits, maximumFractionDigits: digits });
}
