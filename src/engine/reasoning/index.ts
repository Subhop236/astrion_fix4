/**
 * ASTRION Scientific Reasoning Engine — public entry point.
 *
 * This module is deterministic: given the same request, datasets, language and
 * explanation level it always returns the same structured EvidenceResult.
 * There is no model, no external API call and no hidden state.
 */
import type {
  ClimateDataset,
  EvidenceResult,
  ExoplanetDataset,
  ExplanationLevel,
  GuidedInvestigationId,
  Language,
} from '../../types';
import {
  runBaselineAnomaly,
  runRainfallCompare,
  runTemperatureTrend,
  type BaselineAnomalyRequest,
  type RainfallCompareRequest,
  type TemperatureTrendRequest,
} from './climateInvestigations';
import {
  runEarthSized,
  runShorterPeriod,
  runTrappistDifferences,
  type ShorterPeriodRequest,
} from './spaceInvestigations';
import {
  GUIDED_INVESTIGATIONS,
  getGuidedMeta,
  loc,
} from './shared';

export * from './shared';
export * from './climateInvestigations';
export * from './spaceInvestigations';

export type GuidedRequest =
  | TemperatureTrendRequest
  | RainfallCompareRequest
  | BaselineAnomalyRequest
  | { id: 'space-earth-sized' }
  | { id: 'space-trappist-differences' }
  | ShorterPeriodRequest;

export interface ReasoningDatasets {
  climate?: ClimateDataset | null;
  exoplanets?: ExoplanetDataset | null;
}

export type RunResult =
  | { ok: true; result: EvidenceResult }
  | { ok: false; error: string };

/** Run one guided investigation against the supplied datasets. Never throws. */
export function runGuidedInvestigation(
  req: GuidedRequest,
  datasets: ReasoningDatasets,
  lang: Language,
  level: ExplanationLevel,
): RunResult {
  try {
    switch (req.id) {
      case 'climate-temperature-trend':
      case 'climate-rainfall-compare':
      case 'climate-baseline-anomaly': {
        if (!datasets.climate) {
          return {
            ok: false,
            error: loc(
              'The climate dataset is not loaded yet.',
              'जलवायु डेटासेट अभी लोड नहीं हुआ है।',
              lang,
            ),
          };
        }
        if (req.id === 'climate-temperature-trend') {
          return { ok: true, result: runTemperatureTrend(req, datasets.climate, lang, level) };
        }
        if (req.id === 'climate-rainfall-compare') {
          return { ok: true, result: runRainfallCompare(req, datasets.climate, lang, level) };
        }
        return { ok: true, result: runBaselineAnomaly(req, datasets.climate, lang, level) };
      }
      case 'space-earth-sized':
      case 'space-trappist-differences':
      case 'space-shorter-period': {
        if (!datasets.exoplanets) {
          return {
            ok: false,
            error: loc(
              'The exoplanet dataset is not loaded yet.',
              'बाह्यग्रह डेटासेट अभी लोड नहीं हुआ है।',
              lang,
            ),
          };
        }
        if (req.id === 'space-earth-sized') return { ok: true, result: runEarthSized(datasets.exoplanets, lang, level) };
        if (req.id === 'space-trappist-differences') {
          return { ok: true, result: runTrappistDifferences(datasets.exoplanets, lang, level) };
        }
        return { ok: true, result: runShorterPeriod(req, datasets.exoplanets, lang, level) };
      }
      default: {
        const exhaustive: never = req;
        return { ok: false, error: `Unknown investigation: ${JSON.stringify(exhaustive)}` };
      }
    }
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : 'The investigation could not be completed.',
    };
  }
}

/* --------------------------- Default requests ---------------------------- */

export const DEFAULT_CITY_ID = 'jamshedpur';
export const DEFAULT_CITY_B_ID = 'ranchi';
export const DEFAULT_RANGE = { startYear: 1991, endYear: 2025 } as const;
export const DEFAULT_BASELINE = { startYear: 1991, endYear: 2020 } as const;
export const DEFAULT_RECENT = { startYear: 2014, endYear: 2025 } as const;

/** Default request for each guided question, tuned to the bundled 1991–2025 snapshot. */
export function defaultGuidedRequests(): GuidedRequest[] {
  return [
    {
      id: 'climate-temperature-trend',
      cityId: DEFAULT_CITY_ID,
      startYear: DEFAULT_RANGE.startYear,
      endYear: DEFAULT_RANGE.endYear,
      baselineStart: DEFAULT_BASELINE.startYear,
      baselineEnd: DEFAULT_BASELINE.endYear,
    },
    {
      id: 'climate-rainfall-compare',
      cityAId: DEFAULT_CITY_ID,
      cityBId: DEFAULT_CITY_B_ID,
      startYear: DEFAULT_RANGE.startYear,
      endYear: DEFAULT_RANGE.endYear,
    },
    {
      id: 'climate-baseline-anomaly',
      cityId: DEFAULT_CITY_ID,
      baselineStart: DEFAULT_BASELINE.startYear,
      baselineEnd: DEFAULT_BASELINE.endYear,
      recentStart: DEFAULT_RECENT.startYear,
      recentEnd: DEFAULT_RECENT.endYear,
    },
    { id: 'space-earth-sized' },
    { id: 'space-trappist-differences' },
    { id: 'space-shorter-period' },
  ];
}

export function defaultGuidedRequestFor(id: GuidedInvestigationId): GuidedRequest {
  const found = defaultGuidedRequests().find((r) => r.id === id);
  if (!found) throw new Error(`No default request for ${id}`);
  return found;
}

/* ----------------------- Optional keyword matcher ------------------------ */

export interface KeywordMatch {
  id: GuidedInvestigationId;
  /** Number of distinct keyword groups that matched; higher means more specific. */
  score: number;
}

interface KeywordRule {
  id: GuidedInvestigationId;
  /** Each inner array is a group of synonyms; a group matches when any term is present. */
  groups: string[][];
}

/**
 * Transparent keyword rules. This is a simple, inspectable string matcher —
 * not a language model. It only recognises a small set of supported topics
 * and returns null for everything else, so unsupported questions get an
 * honest "not supported" answer.
 */
const KEYWORD_RULES: KeywordRule[] = [
  {
    id: 'climate-temperature-trend',
    groups: [
      ['temperature', 'temp', 'warm', 'hot', 'तापमान', 'गर्म', 'ठंड'],
      ['trend', 'change', 'changed', 'increase', 'rising', 'decrease', 'warming', 'warmed', 'warmer', 'cooling', 'cooled', 'प्रवृत्ति', 'बदल', 'बढ़', 'घट'],
      ['city', 'jamshedpur', 'ranchi', 'mumbai', 'delhi', 'chennai', 'kolkata', 'bengaluru', 'nagpur', 'शहर', 'जमशेदपुर', 'राँची', 'मुंबई', 'दिल्ली', 'चेन्नई', 'कोलकाता', 'बेंगलुरु', 'नागपुर'],
    ],
  },
  {
    id: 'climate-baseline-anomaly',
    groups: [
      ['anomaly', 'anomalies', 'baseline', 'विसंगति', 'आधार'],
      ['temperature', 'temp', 'warm', 'rain', 'तापमान', 'गर्म', 'वर्षा'],
    ],
  },
  {
    id: 'climate-rainfall-compare',
    groups: [
      ['rain', 'rainfall', 'precipitation', 'monsoon', 'वर्षा', 'बारिश', 'मानसून'],
      ['compare', 'comparison', 'more', 'greater', 'wetter', 'between', 'which', 'versus', 'vs', 'तुलना', 'अधिक', 'कौन', 'बनाम'],
    ],
  },
  {
    id: 'space-earth-sized',
    groups: [
      ['earth-sized', 'earth sized', 'size', 'radius', 'rocky', 'पृथ्वी के आकार', 'पृथ्वी-आकार', 'आकार', 'त्रिज्या'],
      ['earth-like', 'earthlike', 'habitable', 'life', 'like earth', 'पृथ्वी जैसे', 'निवास', 'जीवन'],
    ],
  },
  {
    id: 'space-trappist-differences',
    groups: [
      ['trappist', 'ट्रैपिस्ट'],
    ],
  },
  {
    id: 'space-shorter-period',
    groups: [
      ['period', 'orbit', 'orbital', 'year', 'faster', 'परिक्रमा', 'कक्षा', 'वर्ष'],
      ['shorter', 'faster', 'less', 'than earth', 'compare', 'कम', 'तेज़', 'तुलना'],
      ['planet', 'planets', 'exoplanet', 'ग्रह', 'बाह्यग्रह'],
    ],
  },
];

function normaliseQuery(query: string): string {
  return query.toLowerCase().replace(/[?!.,;:()[\]"'“”‘’]/g, ' ').replace(/\s+/g, ' ').trim();
}

/**
 * Match a free-text question to one of the six supported guided investigations.
 * Returns null when the question is outside the supported set.
 */
export function matchGuidedQuestion(query: string): KeywordMatch | null {
  const text = normaliseQuery(query);
  if (text.length < 4) return null;
  let best: KeywordMatch | null = null;
  for (const rule of KEYWORD_RULES) {
    const matchedGroups = rule.groups.filter((group) => group.some((term) => text.includes(term))).length;
    // Require every keyword group for the topic so vague one-word queries do not produce confident answers.
    if (matchedGroups === rule.groups.length) {
      if (!best || matchedGroups > best.score) best = { id: rule.id, score: matchedGroups };
    }
  }
  return best;
}

export function keywordExamples(lang: Language): string[] {
  const en = [
    'Has Delhi warmed over the selected years?',
    'Which city gets more rainfall?',
    'How does the recent temperature compare with the baseline anomaly?',
    'Are Earth-sized planets Earth-like?',
    'How do TRAPPIST-1 planets differ?',
    'Which planets have a shorter orbital period than Earth?',
  ];
  const hi = [
    'क्या दिल्ली का तापमान बदला है?',
    'किस शहर में अधिक वर्षा होती है?',
    'हाल का तापमान आधार विसंगति से कैसे तुलना करता है?',
    'क्या पृथ्वी के आकार के ग्रह पृथ्वी जैसे होते हैं?',
    'TRAPPIST-1 के ग्रह कैसे भिन्न हैं?',
    'किन ग्रहों का परिक्रमा काल पृथ्वी से कम है?',
  ];
  return lang === 'hi' ? hi : en;
}

export { GUIDED_INVESTIGATIONS, getGuidedMeta };
