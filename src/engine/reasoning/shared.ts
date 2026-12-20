/** Shared constants and helpers for the deterministic reasoning engine. */
import type {
  ClimateDataset,
  CityDaily,
  ExoplanetDataset,
  GuidedInvestigationId,
  InvestigationKind,
  Language,
  SourceCitation,
} from '../../types';
import { formatIsoDate } from '../../utils/format';

export function loc(en: string, hi: string, lang: Language): string {
  return lang === 'hi' ? hi : en;
}

export interface GuidedInvestigationMeta {
  id: GuidedInvestigationId;
  kind: InvestigationKind;
  questionEn: string;
  questionHi: string;
  shortEn: string;
  shortHi: string;
}

export const GUIDED_INVESTIGATIONS: GuidedInvestigationMeta[] = [
  {
    id: 'climate-temperature-trend',
    kind: 'climate',
    questionEn: 'Has the average temperature of my city changed over the selected period?',
    questionHi: 'क्या चयनित अवधि में मेरे शहर का औसत तापमान बदला है?',
    shortEn: 'Temperature change in a city',
    shortHi: 'किसी शहर में तापमान परिवर्तन',
  },
  {
    id: 'climate-rainfall-compare',
    kind: 'climate',
    questionEn: 'Which city experienced greater annual rainfall?',
    questionHi: 'किस शहर में वार्षिक वर्षा अधिक हुई?',
    shortEn: 'Compare rainfall of two cities',
    shortHi: 'दो शहरों की वर्षा की तुलना',
  },
  {
    id: 'climate-baseline-anomaly',
    kind: 'climate',
    questionEn: 'How does recent temperature compare with a historical baseline?',
    questionHi: 'हाल का तापमान ऐतिहासिक आधार से कैसे तुलना करता है?',
    shortEn: 'Recent temperature vs baseline',
    shortHi: 'हाल का तापमान बनाम आधार',
  },
  {
    id: 'space-earth-sized',
    kind: 'space',
    questionEn: 'Are Earth-sized exoplanets necessarily Earth-like?',
    questionHi: 'क्या पृथ्वी के आकार के बाह्यग्रह अनिवार्य रूप से पृथ्वी जैसे होते हैं?',
    shortEn: 'Earth-sized ≠ Earth-like',
    shortHi: 'पृथ्वी-आकार ≠ पृथ्वी-जैसा',
  },
  {
    id: 'space-trappist-differences',
    kind: 'space',
    questionEn: 'How do planets in the TRAPPIST-1 system differ?',
    questionHi: 'TRAPPIST-1 प्रणाली के ग्रह एक-दूसरे से कैसे भिन्न हैं?',
    shortEn: 'TRAPPIST-1 system differences',
    shortHi: 'TRAPPIST-1 प्रणाली में अंतर',
  },
  {
    id: 'space-shorter-period',
    kind: 'space',
    questionEn: 'Which selected planets have shorter orbital periods than Earth?',
    questionHi: 'चयनित ग्रहों में से किनका परिक्रमा काल पृथ्वी से कम है?',
    shortEn: 'Orbital periods vs Earth',
    shortHi: 'पृथ्वी से तुलना में परिक्रमा काल',
  },
];

export function getGuidedMeta(id: GuidedInvestigationId): GuidedInvestigationMeta {
  return GUIDED_INVESTIGATIONS.find((m) => m.id === id) ?? GUIDED_INVESTIGATIONS[0];
}

const CLIMATE_SOURCE_URL = 'https://open-meteo.com/en/docs/historical-weather-api';
const ERA5_URL = 'https://cds.climate.copernicus.eu/datasets/reanalysis-era5-single-levels';
const EXO_URL = 'https://exoplanetarchive.ipac.caltech.edu/';
const EXO_TAP_URL = 'https://exoplanetarchive.ipac.caltech.edu/docs/TAP/usingTAP.html';
const METHODOLOGY_URL = '#/sources';

export function climateCitations(climate: ClimateDataset, lang: Language): SourceCitation[] {
  const date = formatIsoDate(climate.retrieval.retrievedAt.slice(0, 10));
  return [
    {
      label: loc('Open-Meteo Historical Weather API (ERA5 daily data)', 'Open-Meteo ऐतिहासिक मौसम API (ERA5 दैनिक डेटा)', lang),
      url: CLIMATE_SOURCE_URL,
      note: loc(
        `Bundled snapshot retrieved ${date} (UTC); model=${climate.source.model}; ${climate.dates.length.toLocaleString('en-IN')} days per city.`,
        `बंडल किया गया स्नैपशॉट ${date} (UTC) को प्राप्त किया गया; model=${climate.source.model}; प्रति शहर ${climate.dates.length.toLocaleString('en-IN')} दिन।`,
        lang,
      ),
    },
    {
      label: loc('ERA5 reanalysis — Copernicus Climate Change Service / ECMWF', 'ERA5 पुनर्विश्लेषण — Copernicus Climate Change Service / ECMWF', lang),
      url: ERA5_URL,
      note: loc(
        'Contains modified Copernicus Climate Change Service information. ERA5 is a gridded reanalysis estimate, not a weather-station measurement.',
        'इसमें संशोधित Copernicus Climate Change Service जानकारी शामिल है। ERA5 एक ग्रिड्ड पुनर्विश्लेषण अनुमान है, मौसम केंद्र का माप नहीं।',
        lang,
      ),
    },
    {
      label: loc('ASTRION Sources & Methodology (derived calculations)', 'ASTRION स्रोत और कार्यप्रणाली (व्युत्पन्न गणनाएँ)', lang),
      url: METHODOLOGY_URL,
      note: loc(
        'Means, totals, anomalies, trends and classification thresholds are ASTRION calculations, not Open-Meteo figures. Neither Open-Meteo nor ECMWF endorses ASTRION.',
        'औसत, कुल, विसंगतियाँ, प्रवृत्तियाँ और वर्गीकरण सीमाएँ ASTRION की गणनाएँ हैं, Open-Meteo के आँकड़े नहीं। Open-Meteo या ECMWF ASTRION का समर्थन नहीं करते।',
        lang,
      ),
    },
  ];
}

export function exoplanetCitations(dataset: ExoplanetDataset, lang: Language): SourceCitation[] {
  const date = formatIsoDate(dataset.retrieval.retrievedAt.slice(0, 10));
  return [
    {
      label: loc(
        'NASA Exoplanet Archive — Planetary Systems Composite Parameters (PSCompPars)',
        'NASA Exoplanet Archive — Planetary Systems Composite Parameters (PSCompPars)',
        lang,
      ),
      url: EXO_URL,
      note: loc(
        `Bundled snapshot retrieved ${date} (UTC); ${dataset.planets.length.toLocaleString('en-IN')} planets.`,
        `बंडल किया गया स्नैपशॉट ${date} (UTC) को प्राप्त किया गया; ${dataset.planets.length.toLocaleString('en-IN')} ग्रह।`,
        lang,
      ),
    },
    {
      label: loc('NASA Exoplanet Archive TAP service (reproducible query)', 'NASA Exoplanet Archive TAP सेवा (पुनरुत्पादनीय क्वेरी)', lang),
      url: EXO_TAP_URL,
      note: loc(
        'The exact ADQL query and retrieval script are shipped in the repository (scripts/download-exoplanets.mjs). The archive does not endorse ASTRION.',
        'सटीक ADQL क्वेरी और डाउनलोड स्क्रिप्ट रिपॉज़िटरी में शामिल है (scripts/download-exoplanets.mjs)। Archive ASTRION का समर्थन नहीं करता।',
        lang,
      ),
    },
    {
      label: loc('ASTRION Sources & Methodology (derived calculations)', 'ASTRION स्रोत और कार्यप्रणाली (व्युत्पन्न गणनाएँ)', lang),
      url: METHODOLOGY_URL,
      note: loc(
        'Filters, counts, summaries and classification rules are ASTRION calculations on the archive snapshot. Original references for individual measurements are listed by the archive.',
        'फ़िल्टर, गिनती, सारांश और वर्गीकरण नियम आर्काइव स्नैपशॉट पर ASTRION की गणनाएँ हैं। व्यक्तिगत मापों के मूल संदर्भ आर्काइव में सूचीबद्ध हैं।',
        lang,
      ),
    },
  ];
}

export function getCity(climate: ClimateDataset, cityId: string): CityDaily {
  return climate.cities.find((c) => c.id === cityId) ?? climate.cities[0];
}

export function dataYearBounds(climate: ClimateDataset): { minYear: number; maxYear: number } {
  const first = climate.dates[0];
  const last = climate.dates[climate.dates.length - 1];
  return { minYear: Number(first.slice(0, 4)), maxYear: Number(last.slice(0, 4)) };
}

export function clampInt(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, Math.round(value)));
}

export function orderedRange(a: number, b: number): [number, number] {
  return a <= b ? [a, b] : [b, a];
}
