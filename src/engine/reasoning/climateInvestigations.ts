/**
 * Climate investigations for the Scientific Reasoning Engine.
 * Each function computes every number from the selected data, applies a
 * documented deterministic classification rule, and builds a structured result.
 */
import type {
  AnnualClimateRecord,
  Classification,
  ClimateDataset,
  EvidenceFinding,
  EvidenceResult,
  ExplanationLevel,
  Language,
} from '../../types';
import type { EvidenceChartSpec } from '../../types';
import { formatNumber, formatSigned } from '../../utils/format';
import {
  aggregateAnnual,
  computeAnomalies,
  computeTrend,
  missingSummary,
} from '../statistics/climate';
import { mean, movingAverage } from '../statistics/core';
import {
  explainBaselineAnomaly,
  explainRainfallCompare,
  explainTemperatureTrend,
} from '../explanations/climate';
import { localCityName } from '../explanations/helpers';
import { clampInt, climateCitations, dataYearBounds, getCity, loc, orderedRange } from './shared';

const f1 = (v: number | null | undefined) => formatNumber(v, 1);
const f2 = (v: number | null | undefined) => formatNumber(v, 2);
const s2 = (v: number | null | undefined) => formatSigned(v, 2);
const s1 = (v: number | null | undefined) => formatSigned(v, 1);

export interface TemperatureTrendRequest {
  id: 'climate-temperature-trend';
  cityId: string;
  startYear: number;
  endYear: number;
  baselineStart: number;
  baselineEnd: number;
}

export interface RainfallCompareRequest {
  id: 'climate-rainfall-compare';
  cityAId: string;
  cityBId: string;
  startYear: number;
  endYear: number;
}

export interface BaselineAnomalyRequest {
  id: 'climate-baseline-anomaly';
  cityId: string;
  baselineStart: number;
  baselineEnd: number;
  recentStart: number;
  recentEnd: number;
}

function climateDatasetName(lang: Language, climate: ClimateDataset): string {
  return loc(
    `Indian City Climate — ERA5 daily reanalysis (${climate.cities.length} cities, 1991–2025 snapshot)`,
    `भारतीय शहरों की जलवायु — ERA5 दैनिक पुनर्विश्लेषण (${climate.cities.length} शहर, 1991–2025 स्नैपशॉट)`,
    lang,
  );
}

function climateDatasetDescription(lang: Language): string {
  return loc(
    "Daily 2 m air temperature and precipitation from Open-Meteo's Historical Weather API (ERA5 reanalysis) for eight Indian cities.",
    'Open-Meteo ऐतिहासिक मौसम API (ERA5 पुनर्विश्लेषण) से आठ भारतीय शहरों का दैनिक 2 मीटर वायु तापमान और वर्षा।',
    lang,
  );
}

/* ======================= 1. Temperature trend ============================ */

export function runTemperatureTrend(
  req: TemperatureTrendRequest,
  climate: ClimateDataset,
  lang: Language,
  level: ExplanationLevel,
): EvidenceResult {
  const city = getCity(climate, req.cityId);
  const { minYear, maxYear } = dataYearBounds(climate);
  const [startYear, endYear] = orderedRange(
    clampInt(req.startYear, minYear, maxYear),
    clampInt(req.endYear, minYear, maxYear),
  );
  const [baselineStart, baselineEnd] = orderedRange(
    clampInt(req.baselineStart, minYear, maxYear),
    clampInt(req.baselineEnd, minYear, maxYear),
  );
  const L = (en: string, hi: string) => loc(en, hi, lang);
  const dates = climate.dates;

  const annual = aggregateAnnual(city, dates, startYear, endYear);
  const complete = annual.filter((r) => r.tempComplete && r.meanTemp !== null);
  const nYears = complete.length;
  const totalDays = annual.reduce((acc, r) => acc + r.days, 0);
  const missingDays = annual.reduce((acc, r) => acc + r.tempMissingDays, 0);
  const incompleteYears = annual.length - nYears;
  const meanValue = mean(complete.map((r) => r.meanTemp));

  let warmest: AnnualClimateRecord | null = null;
  let coolest: AnnualClimateRecord | null = null;
  for (const r of complete) {
    if (warmest === null || (r.meanTemp ?? -Infinity) > (warmest.meanTemp ?? -Infinity)) warmest = r;
    if (coolest === null || (r.meanTemp ?? Infinity) < (coolest.meanTemp ?? Infinity)) coolest = r;
  }

  const trend = computeTrend(annual, 'meanTemp', true);
  const anomalies = computeAnomalies(annual, 'meanTemp', baselineStart, baselineEnd);
  const baselineMean = anomalies.baselineMean;

  const recent = complete.slice(-10);
  const recentStart = recent[0]?.year ?? startYear;
  const recentEnd = recent[recent.length - 1]?.year ?? endYear;
  const recentMean = mean(recent.map((r) => r.meanTemp));
  const recentAnomaly = recentMean !== null && baselineMean !== null ? recentMean - baselineMean : null;

  const ciExcludesZero =
    trend !== null &&
    trend.ci95PerDecade !== null &&
    (trend.ci95PerDecade.lower > 0 || trend.ci95PerDecade.upper < 0);
  let classification: Classification;
  if (nYears < 15 || !trend) {
    classification = 'insufficient_data';
  } else if (Math.abs(trend.totalChange) < 0.2) {
    classification = 'not_supported';
  } else if (ciExcludesZero) {
    classification = 'supported';
  } else {
    classification = 'partially_supported';
  }

  const cityText = localCityName(city.id, city.name, lang);
  const warming = (trend?.totalChange ?? 0) >= 0;

  const explanation = explainTemperatureTrend(
    {
      cityId: city.id,
      cityName: city.name,
      startYear,
      endYear,
      nYears,
      totalDays,
      missingDays,
      meanTemp: meanValue ?? 0,
      warmestYear: warmest?.year ?? startYear,
      warmestTemp: warmest?.meanTemp ?? 0,
      coolestYear: coolest?.year ?? startYear,
      coolestTemp: coolest?.meanTemp ?? 0,
      slopePerDecade: trend?.slopePerDecade ?? 0,
      totalChange: trend?.totalChange ?? 0,
      ciLower: trend?.ci95PerDecade?.lower ?? null,
      ciUpper: trend?.ci95PerDecade?.upper ?? null,
      r2: trend?.r2 ?? null,
      baselineStart,
      baselineEnd,
      baselineMean,
      recentStart,
      recentEnd,
      recentMean,
      recentAnomaly,
      classification,
    },
    level,
    lang,
  );

  const ci = trend?.ci95PerDecade;
  const findings: EvidenceFinding[] = [
    {
      label: L('Period analysed', 'विश्लेषित अवधि'),
      value: `${startYear}–${endYear}`,
      hint: L(
        `${nYears} complete year${nYears === 1 ? '' : 's'} of ${annual.length} selected`,
        `चयनित ${annual.length} में से ${nYears} पूर्ण वर्ष`,
      ),
    },
    {
      label: L('Mean annual temperature', 'औसत वार्षिक तापमान'),
      value: meanValue !== null ? `${f1(meanValue)}°C` : '—',
    },
    {
      label: L('Warmest year', 'सबसे गर्म वर्ष'),
      value: warmest?.meanTemp != null ? `${warmest.year} · ${f1(warmest.meanTemp)}°C` : '—',
    },
    {
      label: L('Coolest year', 'सबसे ठंडा वर्ष'),
      value: coolest?.meanTemp != null ? `${coolest.year} · ${f1(coolest.meanTemp)}°C` : '—',
    },
    {
      label: L('Linear trend (OLS)', 'रेखीय प्रवृत्ति (OLS)'),
      value: trend
        ? L(`${s2(trend.slopePerDecade)}°C per decade`, `${s2(trend.slopePerDecade)}°C प्रति दशक`)
        : L('Not enough data', 'पर्याप्त डेटा नहीं'),
      hint: ci
        ? L(
            `95% CI ${s2(ci.lower)} to ${s2(ci.upper)}°C per decade`,
            `95% विश्वास अंतराल ${s2(ci.lower)} से ${s2(ci.upper)}°C प्रति दशक`,
          )
        : undefined,
    },
    {
      label: L('Total change over period', 'अवधि में कुल परिवर्तन'),
      value: trend ? `${s2(trend.totalChange)}°C` : '—',
    },
    {
      label: L('Recent 10-year mean', 'हाल के 10 वर्षों का औसत'),
      value: recentMean !== null ? `${f1(recentMean)}°C` : '—',
      hint:
        baselineMean !== null && recentAnomaly !== null
          ? L(
              `vs ${baselineStart}–${baselineEnd} baseline (${f1(baselineMean)}°C): anomaly ${s2(recentAnomaly)}°C`,
              `${baselineStart}–${baselineEnd} आधार (${f1(baselineMean)}°C) की तुलना में विसंगति ${s2(recentAnomaly)}°C`,
            )
          : undefined,
    },
    {
      label: L('Missing daily temperature records', 'अनुपलब्ध दैनिक तापमान रिकॉर्ड'),
      value: `${missingDays}`,
      hint: L(`out of ${totalDays} days in the selected period`, `चयनित अवधि के ${totalDays} दिनों में से`),
    },
  ];

  const evidenceRows = annual
    .filter((r) => r.meanTemp !== null)
    .map((r) => [
      String(r.year),
      f2(r.meanTemp),
      baselineMean !== null && r.tempComplete ? s2((r.meanTemp ?? 0) - baselineMean) : '—',
      `${r.days - r.tempMissingDays}/${r.days}`,
    ]);

  const conclusion = buildTemperatureConclusion(
    classification,
    city.name,
    cityText,
    startYear,
    endYear,
    nYears,
    trend,
    warming,
    lang,
  );

  const missingInformation: string[] = [
    L(
      `Missing daily temperature values: ${missingDays} of ${totalDays} days in the selected range.${
        incompleteYears > 0
          ? ` ${incompleteYears} incomplete year${incompleteYears === 1 ? '' : 's'} excluded from trend and anomaly calculations.`
          : ' All selected years are complete.'
      }`,
      `अनुपलब्ध दैनिक तापमान मान: चयनित अवधि के ${totalDays} दिनों में से ${missingDays}।${
        incompleteYears > 0
          ? ` ${incompleteYears} अपूर्ण वर्ष प्रवृत्ति और विसंगति गणनाओं से बाहर रखे गए।`
          : ' सभी चयनित वर्ष पूर्ण हैं।'
      }`,
    ),
    L(
      'The analysis contains no data on greenhouse-gas emissions, aerosols, land use or other possible causes.',
      'विश्लेषण में ग्रीनहाउस गैस उत्सर्जन, एरोसोल, भूमि उपयोग या अन्य संभावित कारणों का कोई डेटा नहीं है।',
    ),
    L(
      'ERA5 does not report a per-grid-cell uncertainty for this series in the bundled data.',
      'बंडल किए गए डेटा में ERA5 इस श्रृंखला के लिए प्रति-ग्रिड-सेल अनिश्चितता नहीं देता।',
    ),
  ];
  if (baselineMean === null) {
    missingInformation.push(
      L(
        `No complete years fall in the baseline period ${baselineStart}–${baselineEnd}, so the baseline and anomalies are not shown.`,
        `आधार अवधि ${baselineStart}–${baselineEnd} में कोई पूर्ण वर्ष नहीं है, इसलिए आधार और विसंगतियाँ नहीं दिखाई गई हैं।`,
      ),
    );
  }

  const limitations: string[] = [
    L(
      'ERA5 is a gridded reanalysis estimate (~0.25° grid cell), not a direct weather-station measurement at the city centre.',
      'ERA5 एक ग्रिड्ड पुनर्विश्लेषण अनुमान है (लगभग 0.25° ग्रिड सेल), शहर के केंद्र पर मौसम केंद्र का सीधा माप नहीं।',
    ),
    L(
      'A local temperature trend describes the selected period and place; it does not by itself establish the cause of the change.',
      'स्थानीय तापमान प्रवृत्ति चयनित अवधि और स्थान का वर्णन करती है; यह अपने आप परिवर्तन का कारण सिद्ध नहीं करती।',
    ),
    L(
      'The fitted trend depends on the chosen start and end years; a different complete period can give a different slope.',
      'निकाली गई प्रवृत्ति चुने गए आरंभ और अंत वर्षों पर निर्भर करती है; कोई अन्य पूर्ण अवधि अलग ढलान दे सकती है।',
    ),
    L(
      'Grid-cell values may differ from measurements at a specific school or weather station.',
      'ग्रिड-सेल के मान किसी विशेष विद्यालय या मौसम केंद्र के माप से भिन्न हो सकते हैं।',
    ),
    L('No future climate prediction is produced.', 'भविष्य का कोई जलवायु अनुमान नहीं दिया जाता।'),
  ];
  if (classification === 'partially_supported') {
    limitations.push(
      L(
        'The 95% confidence interval of the fitted trend includes zero.',
        'निकाली गई प्रवृत्ति के 95% विश्वास अंतराल में शून्य शामिल है।',
      ),
    );
  }
  if (classification === 'not_supported') {
    limitations.push(
      L(
        "ASTRION's 0.2°C practical-significance threshold is a transparent convention, not a law of nature; a smaller change may still matter in some contexts.",
        'ASTRION की 0.2°C व्यावहारिक-महत्व सीमा एक पारदर्शी परंपरा है, प्रकृति का नियम नहीं; कुछ संदर्भों में छोटा परिवर्तन भी महत्वपूर्ण हो सकता है।',
      ),
    );
  }

  const chart: EvidenceChartSpec = {
    kind: 'temperature-trend',
    years: annual.map((r) => r.year),
    annual: annual.map((r) => (r.tempComplete ? r.meanTemp : null)),
    movingAverage: movingAverage(
      annual.map((r) => (r.tempComplete ? r.meanTemp : null)),
      5,
    ),
    trend: trend ? { intercept: trend.intercept, slopePerYear: trend.slopePerYear } : null,
    baseline: baselineMean,
    baselineLabel: L(`Baseline mean ${baselineStart}–${baselineEnd}`, `आधार औसत ${baselineStart}–${baselineEnd}`),
    cityName: cityText,
    unit: '°C',
  };

  return {
    id: 'climate-temperature-trend',
    kind: 'climate',
    question: L(
      `Has the average temperature of ${cityText} changed over ${startYear}–${endYear}?`,
      `क्या ${startYear}–${endYear} के बीच ${cityText} का औसत तापमान बदला है?`,
    ),
    datasetName: climateDatasetName(lang, climate),
    datasetDescription: climateDatasetDescription(lang),
    periodLabel: `${startYear}–${endYear} · ERA5`,
    findings,
    evidenceColumns: [
      L('Year', 'वर्ष'),
      L('Mean temp (°C)', 'औसत तापमान (°C)'),
      L('Anomaly vs baseline (°C)', 'आधार से विसंगति (°C)'),
      L('Days with data', 'डेटा वाले दिन'),
    ],
    evidenceRows,
    explanation,
    missingInformation,
    limitations,
    conclusion: { classification, statement: conclusion },
    sources: climateCitations(climate, lang),
    chart,
  };
}

function buildTemperatureConclusion(
  classification: Classification,
  cityName: string,
  cityText: string,
  startYear: number,
  endYear: number,
  nYears: number,
  trend: ReturnType<typeof computeTrend>,
  warming: boolean,
  lang: Language,
): string {
  if (classification === 'insufficient_data' || !trend) {
    return loc(
      `Insufficient data: only ${nYears} complete year${nYears === 1 ? '' : 's'} of temperature data are available for ${cityName} in ${startYear}–${endYear}; at least 15 complete years are required.`,
      `अपर्याप्त डेटा: ${startYear}–${endYear} में ${cityText} के लिए केवल ${nYears} पूर्ण वर्षों का तापमान डेटा उपलब्ध है; कम से कम 15 पूर्ण वर्ष आवश्यक हैं।`,
      lang,
    );
  }
  const ci = trend.ci95PerDecade;
  const ciTextEn = ci ? `95% CI ${s2(ci.lower)} to ${s2(ci.upper)}°C per decade` : 'CI not available';
  const ciTextHi = ci ? `95% विश्वास अंतराल ${s2(ci.lower)} से ${s2(ci.upper)}°C प्रति दशक` : 'विश्वास अंतराल उपलब्ध नहीं';

  if (classification === 'supported') {
    return loc(
      `Supported by the selected evidence: average annual temperature in ${cityName} ${warming ? 'increased' : 'decreased'} by ${f2(Math.abs(trend.totalChange))}°C between ${startYear} and ${endYear} (trend ${s2(trend.slopePerDecade)}°C per decade; ${ciTextEn}; ${nYears} complete years). This is a local trend in ERA5 reanalysis data; it does not establish the cause.`,
      `चयनित साक्ष्यों से समर्थित: ${startYear} और ${endYear} के बीच ${cityText} का औसत वार्षिक तापमान ${f2(Math.abs(trend.totalChange))}°C ${warming ? 'बढ़ा' : 'घटा'} (प्रवृत्ति ${s2(trend.slopePerDecade)}°C प्रति दशक; ${ciTextHi}; ${nYears} पूर्ण वर्ष)। यह ERA5 पुनर्विश्लेषण डेटा में स्थानीय प्रवृत्ति है; यह कारण सिद्ध नहीं करती।`,
      lang,
    );
  }
  if (classification === 'partially_supported') {
    return loc(
      `Partially supported: the selected years show a ${warming ? 'warming' : 'cooling'} tendency in ${cityName} (${s2(trend.slopePerDecade)}°C per decade), but the ${ciTextEn.replace('95% CI', '95% confidence interval')} includes zero, so the direction is not statistically clear.`,
      `आंशिक रूप से समर्थित: चयनित वर्षों में ${cityText} में ${warming ? 'गर्म होने' : 'ठंडा होने'} की प्रवृत्ति दिखती है (${s2(trend.slopePerDecade)}°C प्रति दशक), लेकिन ${ciTextHi} में शून्य शामिल है, इसलिए दिशा सांख्यिकीय रूप से स्पष्ट नहीं है।`,
      lang,
    );
  }
  return loc(
    `Not supported by the selected evidence: the total change in average annual temperature for ${cityName} over ${startYear}–${endYear} is ${s2(trend.totalChange)}°C, below ASTRION's 0.2°C practical-significance threshold.`,
    `चयनित साक्ष्यों द्वारा समर्थित नहीं: ${startYear}–${endYear} में ${cityText} के औसत वार्षिक तापमान में कुल परिवर्तन ${s2(trend.totalChange)}°C है, जो ASTRION की 0.2°C व्यावहारिक-महत्व सीमा से कम है।`,
    lang,
  );
}

/* ======================= 2. Rainfall comparison ========================== */

export function runRainfallCompare(
  req: RainfallCompareRequest,
  climate: ClimateDataset,
  lang: Language,
  level: ExplanationLevel,
): EvidenceResult {
  const cityA = getCity(climate, req.cityAId);
  let cityB = getCity(climate, req.cityBId);
  if (cityB.id === cityA.id) {
    cityB = climate.cities.find((c) => c.id !== cityA.id) ?? cityB;
  }
  const { minYear, maxYear } = dataYearBounds(climate);
  const [startYear, endYear] = orderedRange(
    clampInt(req.startYear, minYear, maxYear),
    clampInt(req.endYear, minYear, maxYear),
  );
  const L = (en: string, hi: string) => loc(en, hi, lang);
  const dates = climate.dates;

  const annualA = aggregateAnnual(cityA, dates, startYear, endYear);
  const annualB = aggregateAnnual(cityB, dates, startYear, endYear);
  const completeA = annualA.filter((r) => r.precipComplete && r.precipTotal !== null);
  const completeB = annualB.filter((r) => r.precipComplete && r.precipTotal !== null);
  const meanA = mean(completeA.map((r) => r.precipTotal));
  const meanB = mean(completeB.map((r) => r.precipTotal));
  const missingA = annualA.reduce((acc, r) => acc + r.precipMissingDays, 0);
  const missingB = annualB.reduce((acc, r) => acc + r.precipMissingDays, 0);
  const totalDays = annualA.reduce((acc, r) => acc + r.days, 0);

  let yearsAWetter = 0;
  let yearsBWetter = 0;
  let yearsTied = 0;
  let sharedYears = 0;
  const mapA = new Map(annualA.map((r) => [r.year, r]));
  for (const rb of annualB) {
    const ra = mapA.get(rb.year);
    if (!ra) continue;
    if (!ra.precipComplete || ra.precipTotal === null || !rb.precipComplete || rb.precipTotal === null) continue;
    sharedYears += 1;
    if (Math.abs(ra.precipTotal - rb.precipTotal) < 0.05) yearsTied += 1;
    else if (ra.precipTotal > rb.precipTotal) yearsAWetter += 1;
    else yearsBWetter += 1;
  }

  let classification: Classification;
  if (completeA.length < 5 || completeB.length < 5 || meanA === null || meanB === null) {
    classification = 'insufficient_data';
  } else {
    const diff = Math.abs(meanA - meanB);
    const drier = Math.min(meanA, meanB);
    const pctOfDrier = drier > 0 ? (diff / drier) * 100 : 0;
    const wetterYears = meanA >= meanB ? yearsAWetter : yearsBWetter;
    if (pctOfDrier < 5) classification = 'partially_supported';
    else if (sharedYears >= 5 && wetterYears / sharedYears >= 0.6) classification = 'supported';
    else classification = 'partially_supported';
  }

  const nameA = localCityName(cityA.id, cityA.name, lang);
  const nameB = localCityName(cityB.id, cityB.name, lang);

  const explanation = explainRainfallCompare(
    {
      cityAId: cityA.id,
      cityAName: cityA.name,
      cityBId: cityB.id,
      cityBName: cityB.name,
      startYear,
      endYear,
      meanA,
      meanB,
      nYearsA: completeA.length,
      nYearsB: completeB.length,
      yearsAWetter,
      yearsBWetter,
      yearsTied,
      sharedYears,
      missingDaysA: missingA,
      missingDaysB: missingB,
      classification,
    },
    level,
    lang,
  );

  const diff = meanA !== null && meanB !== null ? meanA - meanB : null;
  const drierMean = meanA !== null && meanB !== null ? Math.min(meanA, meanB) : null;
  const pctVsDrier = diff !== null && drierMean !== null && drierMean > 0 ? (Math.abs(diff) / drierMean) * 100 : null;

  const findings: EvidenceFinding[] = [
    {
      label: L(`${nameA} — mean annual rainfall`, `${nameA} — औसत वार्षिक वर्षा`),
      value: meanA !== null ? `${f1(meanA)} mm` : '—',
      hint: L(`${completeA.length} complete years`, `${completeA.length} पूर्ण वर्ष`),
    },
    {
      label: L(`${nameB} — mean annual rainfall`, `${nameB} — औसत वार्षिक वर्षा`),
      value: meanB !== null ? `${f1(meanB)} mm` : '—',
      hint: L(`${completeB.length} complete years`, `${completeB.length} पूर्ण वर्ष`),
    },
    {
      label: L('Difference (A − B)', 'अंतर (A − B)'),
      value: diff !== null ? `${s1(diff)} mm per year` : '—',
      hint:
        pctVsDrier !== null
          ? L(
              `${f1(pctVsDrier)}% of the drier city's annual total`,
              `अधिक शुष्क शहर की वार्षिक वर्षा का ${f1(pctVsDrier)}%`,
            )
          : undefined,
    },
    {
      label: L('Wetter years (both complete)', 'अधिक वर्षा वाले वर्ष (दोनों पूर्ण)'),
      value: `${nameA} ${yearsAWetter} · ${nameB} ${yearsBWetter}${yearsTied > 0 ? ` · ${L('tied', 'बराबर')} ${yearsTied}` : ''}`,
      hint: L(`${sharedYears} shared years`, `${sharedYears} साझा वर्ष`),
    },
    {
      label: L('Missing daily rainfall records', 'अनुपलब्ध दैनिक वर्षा रिकॉर्ड'),
      value: `${nameA}: ${missingA} · ${nameB}: ${missingB}`,
      hint: L(`each column spans ${totalDays} days`, `प्रत्येक स्तंभ ${totalDays} दिनों का है`),
    },
  ];

  const yearList = annualA.map((r) => r.year);
  const evidenceRows = yearList.map((year) => {
    const ra = annualA.find((r) => r.year === year);
    const rb = annualB.find((r) => r.year === year);
    const aVal = ra && ra.precipComplete && ra.precipTotal !== null ? ra.precipTotal : null;
    const bVal = rb && rb.precipComplete && rb.precipTotal !== null ? rb.precipTotal : null;
    const both = aVal !== null && bVal !== null;
    const wetter = both
      ? Math.abs((aVal as number) - (bVal as number)) < 0.05
        ? L('Tied', 'बराबर')
        : (aVal as number) > (bVal as number)
          ? nameA
          : nameB
      : '—';
    return [
      String(year),
      aVal !== null ? f1(aVal) : '—',
      bVal !== null ? f1(bVal) : '—',
      both ? s1((aVal as number) - (bVal as number)) : '—',
      wetter,
    ];
  });

  let conclusion: string;
  if (classification === 'insufficient_data' || meanA === null || meanB === null) {
    conclusion = loc(
      `Insufficient data: ${nameA} has ${completeA.length} complete year${completeA.length === 1 ? '' : 's'} and ${nameB} has ${completeB.length}; at least 5 complete years for both cities are required.`,
      `अपर्याप्त डेटा: ${nameA} के पास ${completeA.length} और ${nameB} के पास ${completeB.length} पूर्ण वर्ष हैं; दोनों शहरों के लिए कम से कम 5 पूर्ण वर्ष आवश्यक हैं।`,
      lang,
    );
  } else {
    const aWetter = meanA >= meanB;
    const wetName = aWetter ? nameA : nameB;
    const dryName = aWetter ? nameB : nameA;
    const wetMean = aWetter ? meanA : meanB;
    const dryMean = aWetter ? meanB : meanA;
    const absDiff = Math.abs(meanA - meanB);
    const pct = dryMean > 0 ? (absDiff / dryMean) * 100 : 0;
    const wetYears = aWetter ? yearsAWetter : yearsBWetter;

    if (classification === 'supported') {
      conclusion = loc(
        `Supported by the selected evidence: ${wetName} received more average annual rainfall than ${dryName} between ${startYear} and ${endYear} (${f1(wetMean)} mm vs ${f1(dryMean)} mm per year; difference ${f1(absDiff)} mm per year, ${f1(pct)}% more), and was wetter in ${wetYears} of ${sharedYears} shared complete years.`,
        `चयनित साक्ष्यों से समर्थित: ${startYear} और ${endYear} के बीच ${wetName} में ${dryName} से अधिक औसत वार्षिक वर्षा हुई (${f1(wetMean)} मिमी बनाम ${f1(dryMean)} मिमी प्रति वर्ष; अंतर ${f1(absDiff)} मिमी प्रति वर्ष, ${f1(pct)}% अधिक), और ${sharedYears} साझा पूर्ण वर्षों में से ${wetYears} में ${wetName} अधिक गीला रहा।`,
        lang,
      );
    } else if (pct < 5) {
      conclusion = loc(
        `Partially supported: average annual rainfall differs by only ${f1(pct)}% between ${wetName} (${f1(wetMean)} mm) and ${dryName} (${f1(dryMean)} mm); ASTRION treats differences below 5% as too small to call one city clearly wetter.`,
        `आंशिक रूप से समर्थित: ${wetName} (${f1(wetMean)} मिमी) और ${dryName} (${f1(dryMean)} मिमी) की औसत वार्षिक वर्षा में केवल ${f1(pct)}% का अंतर है; ASTRION 5% से कम अंतर को किसी एक शहर को स्पष्ट रूप से अधिक गीला कहने के लिए बहुत छोटा मानता है।`,
        lang,
      );
    } else {
      const reasonEn =
        sharedYears < 5
          ? 'fewer than 5 shared complete years were available'
          : `${wetName} was wetter in only ${wetYears} of ${sharedYears} shared complete years`;
      const reasonHi =
        sharedYears < 5
          ? '5 से कम साझा पूर्ण वर्ष उपलब्ध थे'
          : `${sharedYears} साझा पूर्ण वर्षों में से केवल ${wetYears} में ${wetName} अधिक गीला रहा`;
      conclusion = loc(
        `Partially supported: ${wetName} had higher average annual rainfall (${f1(wetMean)} mm vs ${f1(dryMean)} mm), but ${reasonEn}.`,
        `आंशिक रूप से समर्थित: ${wetName} की औसत वार्षिक वर्षा अधिक थी (${f1(wetMean)} मिमी बनाम ${f1(dryMean)} मिमी), लेकिन ${reasonHi}।`,
        lang,
      );
    }
  }

  const chart: EvidenceChartSpec = {
    kind: 'rainfall-compare',
    years: yearList,
    cityA: { name: nameA, values: annualA.map((r) => (r.precipComplete ? r.precipTotal : null)) },
    cityB: { name: nameB, values: annualB.map((r) => (r.precipComplete ? r.precipTotal : null)) },
    meanA,
    meanB,
  };

  return {
    id: 'climate-rainfall-compare',
    kind: 'climate',
    question: loc(
      `Which city experienced greater annual rainfall between ${startYear} and ${endYear}: ${nameA} or ${nameB}?`,
      `${startYear}–${endYear} के बीच किस शहर में अधिक वार्षिक वर्षा हुई: ${nameA} या ${nameB}?`,
      lang,
    ),
    datasetName: climateDatasetName(lang, climate),
    datasetDescription: climateDatasetDescription(lang),
    periodLabel: `${startYear}–${endYear} · ERA5`,
    findings,
    evidenceColumns: [
      L('Year', 'वर्ष'),
      `${nameA} (mm)`,
      `${nameB} (mm)`,
      L('Difference A − B (mm)', 'अंतर A − B (मिमी)'),
      L('Wetter city', 'अधिक वर्षा वाला शहर'),
    ],
    evidenceRows,
    explanation,
    missingInformation: [
      L(
        `Missing daily rainfall values: ${nameA} ${missingA} of ${totalDays} days; ${nameB} ${missingB} of ${totalDays} days. Incomplete years are excluded from the comparison.`,
        `अनुपलब्ध दैनिक वर्षा मान: ${nameA} ${totalDays} में से ${missingA} दिन; ${nameB} ${totalDays} में से ${missingB} दिन। अपूर्ण वर्ष तुलना से बाहर रखे गए हैं।`,
      ),
      L(
        `ASTRION does not analyse rainfall intensity, drought indices, groundwater or the causes of rainfall differences.`,
        'ASTRION वर्षा की तीव्रता, सूखा सूचकांक, भूजल या वर्षा अंतर के कारणों का विश्लेषण नहीं करता।',
      ),
    ],
    limitations: [
      L(
        'Annual rainfall totals are sums of daily ERA5 reanalysis estimates for a grid cell (~0.25°), not rain-gauge measurements at the city centre.',
        'वार्षिक वर्षा कुल ERA5 पुनर्विश्लेषण के ग्रिड-सेल (लगभग 0.25°) के दैनिक अनुमानों का योग है, शहर केंद्र के वर्षा-गाड़ी माप नहीं।',
      ),
      L(
        'The comparison depends on the selected period; a different period may change the difference.',
        'तुलना चयनित अवधि पर निर्भर करती है; कोई अन्य अवधि अंतर बदल सकती है।',
      ),
      L(
        'Rainfall varies strongly from year to year, so a single year cannot establish which city is generally wetter.',
        'वर्षा वर्ष-प्रति-वर्ष बहुत बदलती है, इसलिए एक वर्ष से यह सिद्ध नहीं होता कि कोई शहर सामान्यतः अधिक गीला है।',
      ),
      L(
        'Only complete calendar years are averaged, and rainfall totals are computed by summing daily totals — not by averaging daily rainfall.',
        'केवल पूर्ण कैलेंडर वर्षों का औसत लिया जाता है, और वर्षा कुल दैनिक मानों को जोड़कर निकाले जाते हैं — दैनिक वर्षा का औसत लेकर नहीं।',
      ),
    ],
    conclusion: { classification, statement: conclusion },
    sources: climateCitations(climate, lang),
    chart,
  };
}

/* ===================== 3. Historical baseline anomaly ==================== */

export function runBaselineAnomaly(
  req: BaselineAnomalyRequest,
  climate: ClimateDataset,
  lang: Language,
  level: ExplanationLevel,
): EvidenceResult {
  const city = getCity(climate, req.cityId);
  const { minYear, maxYear } = dataYearBounds(climate);
  const [baselineStart, baselineEnd] = orderedRange(
    clampInt(req.baselineStart, minYear, maxYear),
    clampInt(req.baselineEnd, minYear, maxYear),
  );
  const [recentStart, recentEnd] = orderedRange(
    clampInt(req.recentStart, minYear, maxYear),
    clampInt(req.recentEnd, minYear, maxYear),
  );
  const L = (en: string, hi: string) => loc(en, hi, lang);
  const dates = climate.dates;

  const annual = aggregateAnnual(city, dates, minYear, maxYear);
  const anomalies = computeAnomalies(annual, 'meanTemp', baselineStart, baselineEnd);
  const baselineMean = anomalies.baselineMean;
  const baselineYearCount = anomalies.baselineYearCount;
  const complete = annual.filter((r) => r.tempComplete && r.meanTemp !== null);
  const recentRecords = complete.filter((r) => r.year >= recentStart && r.year <= recentEnd);
  const recentYears = recentRecords.length;
  const recentMean = mean(recentRecords.map((r) => r.meanTemp));
  const recentAnomaly = recentMean !== null && baselineMean !== null ? recentMean - baselineMean : null;
  const aboveCount =
    baselineMean !== null ? recentRecords.filter((r) => (r.meanTemp ?? -Infinity) > baselineMean).length : 0;

  const relevantYears = new Set<number>();
  for (const r of annual) {
    if ((r.year >= baselineStart && r.year <= baselineEnd) || (r.year >= recentStart && r.year <= recentEnd)) {
      relevantYears.add(r.year);
    }
  }
  let relevantDays = 0;
  let missingDays = 0;
  for (const r of annual) {
    if (!relevantYears.has(r.year)) continue;
    relevantDays += r.days;
    missingDays += r.tempMissingDays;
  }

  let classification: Classification;
  if (
    baselineYearCount < 10 ||
    recentYears < 5 ||
    baselineMean === null ||
    recentMean === null ||
    recentAnomaly === null
  ) {
    classification = 'insufficient_data';
  } else if (Math.abs(recentAnomaly) < 0.15) {
    classification = 'not_supported';
  } else {
    const consistent = recentAnomaly >= 0 ? aboveCount : recentYears - aboveCount;
    classification = Math.abs(recentAnomaly) >= 0.3 && consistent / recentYears >= 0.7 ? 'supported' : 'partially_supported';
  }

  const cityText = localCityName(city.id, city.name, lang);

  const explanation = explainBaselineAnomaly(
    {
      cityId: city.id,
      cityName: city.name,
      baselineStart,
      baselineEnd,
      baselineMean,
      baselineYears: baselineYearCount,
      recentStart,
      recentEnd,
      recentMean,
      recentYears,
      recentAnomaly,
      aboveCount,
      missingDays,
      classification,
    },
    level,
    lang,
  );

  const findings: EvidenceFinding[] = [
    {
      label: L(`Baseline mean (${baselineStart}–${baselineEnd})`, `आधार औसत (${baselineStart}–${baselineEnd})`),
      value: baselineMean !== null ? `${f1(baselineMean)}°C` : '—',
      hint: L(`${baselineYearCount} complete years`, `${baselineYearCount} पूर्ण वर्ष`),
    },
    {
      label: L(`Recent mean (${recentStart}–${recentEnd})`, `हाल की अवधि का औसत (${recentStart}–${recentEnd})`),
      value: recentMean !== null ? `${f1(recentMean)}°C` : '—',
      hint: L(`${recentYears} complete years`, `${recentYears} पूर्ण वर्ष`),
    },
    {
      label: L('Anomaly (recent − baseline)', 'विसंगति (हाल − आधार)'),
      value: recentAnomaly !== null ? `${s2(recentAnomaly)}°C` : '—',
    },
    {
      label: L('Recent years above baseline mean', 'आधार औसत से ऊपर हाल के वर्ष'),
      value: `${aboveCount} / ${recentYears}`,
    },
    {
      label: L('Recent years below baseline mean', 'आधार औसत से नीचे हाल के वर्ष'),
      value: `${recentYears - aboveCount} / ${recentYears}`,
    },
    {
      label: L('Missing daily temperature records', 'अनुपलब्ध दैनिक तापमान रिकॉर्ड'),
      value: `${missingDays}`,
      hint: L(
        `out of ${relevantDays} days in the baseline and recent periods`,
        `आधार और हाल की अवधि के ${relevantDays} दिनों में से`,
      ),
    },
  ];

  const evidenceRows = anomalies.points.map((p) => [
    String(p.year),
    f2(p.value),
    s2(p.anomaly),
    p.year >= recentStart && p.year <= recentEnd
      ? L('Recent', 'हाल')
      : p.year >= baselineStart && p.year <= baselineEnd
        ? L('Baseline', 'आधार')
        : L('Other', 'अन्य'),
  ]);

  let conclusion: string;
  if (
    classification === 'insufficient_data' ||
    baselineMean === null ||
    recentMean === null ||
    recentAnomaly === null
  ) {
    conclusion = loc(
      `Insufficient data: the baseline ${baselineStart}–${baselineEnd} has ${baselineYearCount} complete year${baselineYearCount === 1 ? '' : 's'} and the recent period ${recentStart}–${recentEnd} has ${recentYears}; at least 10 baseline years and 5 recent years are required.`,
      `अपर्याप्त डेटा: आधार ${baselineStart}–${baselineEnd} में ${baselineYearCount} और हाल की अवधि ${recentStart}–${recentEnd} में ${recentYears} पूर्ण वर्ष हैं; कम से कम 10 आधार वर्ष और 5 हाल के वर्ष आवश्यक हैं।`,
      lang,
    );
  } else if (classification === 'not_supported') {
    conclusion = loc(
      `Not supported by the selected evidence: the ${recentStart}–${recentEnd} mean for ${city.name} (${f1(recentMean)}°C) differs from the ${baselineStart}–${baselineEnd} baseline (${f1(baselineMean)}°C) by only ${s2(recentAnomaly)}°C, below ASTRION's 0.15°C practical threshold.`,
      `चयनित साक्ष्यों द्वारा समर्थित नहीं: ${recentStart}–${recentEnd} का ${cityText} के लिए औसत (${f1(recentMean)}°C) ${baselineStart}–${baselineEnd} के आधार (${f1(baselineMean)}°C) से केवल ${s2(recentAnomaly)}°C भिन्न है, जो ASTRION की 0.15°C व्यावहारिक सीमा से कम है।`,
      lang,
    );
  } else if (classification === 'supported') {
    const wordEn = recentAnomaly >= 0 ? 'warmer' : 'cooler';
    const wordHi = recentAnomaly >= 0 ? 'अधिक गर्म' : 'अधिक ठंडा';
    conclusion = loc(
      `Supported by the selected evidence: the ${recentStart}–${recentEnd} mean annual temperature in ${city.name} was ${wordEn} than the ${baselineStart}–${baselineEnd} baseline by ${f2(Math.abs(recentAnomaly))}°C (${f1(recentMean)}°C vs ${f1(baselineMean)}°C), and ${aboveCount} of ${recentYears} recent years were above the baseline mean.`,
      `चयनित साक्ष्यों से समर्थित: ${recentStart}–${recentEnd} में ${cityText} का औसत वार्षिक तापमान ${baselineStart}–${baselineEnd} के आधार से ${f2(Math.abs(recentAnomaly))}°C ${wordHi} था (${f1(recentMean)}°C बनाम ${f1(baselineMean)}°C), और ${recentYears} में से ${aboveCount} हाल के वर्ष आधार औसत से ऊपर थे।`,
      lang,
    );
  } else {
    const wordEn = recentAnomaly >= 0 ? 'warmer' : 'cooler';
    const wordHi = recentAnomaly >= 0 ? 'अधिक गर्म' : 'अधिक ठंडा';
    const reasonEn =
      Math.abs(recentAnomaly) < 0.3
        ? 'the difference is below the 0.3°C threshold for a clearly supported shift'
        : recentAnomaly >= 0
          ? `only ${aboveCount} of ${recentYears} recent years are above the baseline mean`
          : `only ${recentYears - aboveCount} of ${recentYears} recent years are below the baseline mean`;
    const reasonHi =
      Math.abs(recentAnomaly) < 0.3
        ? 'यह अंतर स्पष्ट रूप से समर्थित बदलाव की 0.3°C सीमा से कम है'
        : recentAnomaly >= 0
          ? `${recentYears} में से केवल ${aboveCount} हाल के वर्ष आधार औसत से ऊपर हैं`
          : `${recentYears} में से केवल ${recentYears - aboveCount} हाल के वर्ष आधार औसत से नीचे हैं`;
    conclusion = loc(
      `Partially supported: the ${recentStart}–${recentEnd} mean in ${city.name} is ${f2(Math.abs(recentAnomaly))}°C ${wordEn} than the ${baselineStart}–${baselineEnd} baseline, but ${reasonEn}.`,
      `आंशिक रूप से समर्थित: ${cityText} में ${recentStart}–${recentEnd} का औसत ${baselineStart}–${baselineEnd} के आधार से ${f2(Math.abs(recentAnomaly))}°C ${wordHi} है, लेकिन ${reasonHi}।`,
      lang,
    );
  }

  const chart: EvidenceChartSpec = {
    kind: 'anomaly',
    years: anomalies.points.map((p) => p.year),
    anomalies: anomalies.points.map((p) => p.anomaly),
    recentStart,
    recentEnd,
    recentMeanAnomaly: recentAnomaly,
    baselineMean,
    cityName: cityText,
    unit: '°C',
  };

  return {
    id: 'climate-baseline-anomaly',
    kind: 'climate',
    question: loc(
      `How does the ${recentStart}–${recentEnd} temperature in ${cityText} compare with the ${baselineStart}–${baselineEnd} baseline?`,
      `${cityText} का ${recentStart}–${recentEnd} का तापमान ${baselineStart}–${baselineEnd} के आधार से कैसा है?`,
      lang,
    ),
    datasetName: climateDatasetName(lang, climate),
    datasetDescription: climateDatasetDescription(lang),
    periodLabel: `${baselineStart}–${baselineEnd} baseline · ${recentStart}–${recentEnd} recent · ERA5`,
    findings,
    evidenceColumns: [
      L('Year', 'वर्ष'),
      L('Mean temp (°C)', 'औसत तापमान (°C)'),
      L('Anomaly vs baseline (°C)', 'आधार से विसंगति (°C)'),
      L('Period', 'अवधि'),
    ],
    evidenceRows,
    explanation,
    missingInformation: [
      L(
        `Missing daily temperature values in the baseline and recent periods: ${missingDays} of ${relevantDays} days. Incomplete years are excluded from the baseline and recent means.`,
        `आधार और हाल की अवधि में अनुपलब्ध दैनिक तापमान मान: ${relevantDays} में से ${missingDays} दिन। अपूर्ण वर्ष आधार और हाल के औसत से बाहर रखे गए हैं।`,
      ),
      L(
        'The dataset contains no data on greenhouse-gas emissions, aerosols, land use or other possible causes of temperature change.',
        'डेटा में ग्रीनहाउस गैस उत्सर्जन, एरोसोल, भूमि उपयोग या तापमान परिवर्तन के अन्य संभावित कारणों का कोई डेटा नहीं है।',
      ),
      L(
        'ERA5 grid-cell uncertainty is not available in the bundled data.',
        'बंडल किए गए डेटा में ERA5 ग्रिड-सेल अनिश्चितता उपलब्ध नहीं है।',
      ),
    ],
    limitations: [
      L(
        'The anomaly depends on the chosen baseline period; a different baseline changes the anomaly value.',
        'विसंगति चुनी गई आधार अवधि पर निर्भर करती है; दूसरा आधार विसंगति का मान बदल देता है।',
      ),
      L(
        'ERA5 is a gridded reanalysis estimate (~0.25°), not a direct station measurement.',
        'ERA5 एक ग्रिड्ड पुनर्विश्लेषण अनुमान (लगभग 0.25°) है, सीधा स्टेशन माप नहीं।',
      ),
      L(
        'A difference from a baseline describes the selected periods; it does not establish the cause of the difference.',
        'आधार से अंतर चयनित अवधियों का वर्णन करता है; यह अंतर का कारण सिद्ध नहीं करता।',
      ),
      L('No future climate prediction is produced.', 'भविष्य का कोई जलवायु अनुमान नहीं दिया जाता।'),
    ],
    conclusion: { classification, statement: conclusion },
    sources: climateCitations(climate, lang),
    chart,
  };
}

/** Utility re-exported for tests: missing-value totals for a city/year range. */
export function cityMissingSummary(city: Parameters<typeof missingSummary>[0], dates: readonly string[], startYear: number, endYear: number) {
  return missingSummary(city, dates, startYear, endYear);
}
