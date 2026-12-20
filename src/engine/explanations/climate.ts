/**
 * Deterministic explanation templates for the climate investigations.
 * Every number inserted into these sentences is computed from the selected
 * data at request time. Templates exist in English and Hindi at three levels.
 */
import type { Classification, ExplanationLevel, Language } from '../../types';
import { localCityName, num, signed } from './helpers';

const n1 = (v: number) => num(v, 1);
const n2 = (v: number) => num(v, 2);
const s2 = (v: number) => signed(v, 2);

/* ---------------------- Investigation 1: temperature ---------------------- */

export interface TemperatureTrendFacts {
  cityId: string;
  cityName: string;
  startYear: number;
  endYear: number;
  nYears: number;
  totalDays: number;
  missingDays: number;
  meanTemp: number;
  warmestYear: number;
  warmestTemp: number;
  coolestYear: number;
  coolestTemp: number;
  slopePerDecade: number;
  totalChange: number;
  ciLower: number | null;
  ciUpper: number | null;
  r2: number | null;
  baselineStart: number;
  baselineEnd: number;
  baselineMean: number | null;
  recentStart: number;
  recentEnd: number;
  recentMean: number | null;
  recentAnomaly: number | null;
  classification: Classification;
  insufficientReason?: 'years' | 'no-trend';
}

function trendRecentEnglish(f: TemperatureTrendFacts): string {
  if (f.baselineMean === null || f.recentMean === null || f.recentAnomaly === null) return '';
  const word = f.recentAnomaly >= 0 ? 'warmer' : 'cooler';
  return `The most recent ten complete years (${f.recentStart}–${f.recentEnd}) averaged ${n1(f.recentMean)}°C, which is ${n2(Math.abs(f.recentAnomaly))}°C ${word} than the ${f.baselineStart}–${f.baselineEnd} baseline mean of ${n1(f.baselineMean)}°C.`;
}

function trendRecentHindi(f: TemperatureTrendFacts): string {
  if (f.baselineMean === null || f.recentMean === null || f.recentAnomaly === null) return '';
  const word = f.recentAnomaly >= 0 ? 'अधिक गर्म' : 'अधिक ठंडा';
  return `हाल के दस पूर्ण वर्षों (${f.recentStart}–${f.recentEnd}) का औसत ${n1(f.recentMean)}°C रहा, जो ${f.baselineStart}–${f.baselineEnd} के आधार औसत ${n1(f.baselineMean)}°C से ${n2(Math.abs(f.recentAnomaly))}°C ${word} है।`;
}

export function explainTemperatureTrend(
  f: TemperatureTrendFacts,
  level: ExplanationLevel,
  lang: Language,
): string[] {
  const city = localCityName(f.cityId, f.cityName, lang);
  const warming = f.totalChange >= 0;
  const slope = n2(Math.abs(f.slopePerDecade));
  const total = n2(Math.abs(f.totalChange));
  const ci = f.ciLower !== null && f.ciUpper !== null ? `95% CI ${s2(f.ciLower)} to ${s2(f.ciUpper)}°C per decade` : 'confidence interval not available';

  if (f.classification === 'insufficient_data') {
    if (lang === 'hi') {
      return [
        `चयनित अवधि (${f.startYear}–${f.endYear}) में ${city} के लिए केवल ${f.nYears} पूर्ण वर्षों का तापमान डेटा उपलब्ध है। इस जाँच के लिए ASTRION को कम से कम 15 पूर्ण वर्ष चाहिए, इसलिए यह चयन से निष्कर्ष नहीं निकाल सकता।`,
      ];
    }
    return [
      `The selected period (${f.startYear}–${f.endYear}) contains only ${f.nYears} complete year${f.nYears === 1 ? '' : 's'} of temperature data for ${city}. This investigation needs at least 15 complete years, so ASTRION cannot draw a conclusion from this selection.`,
    ];
  }

  if (lang === 'hi') {
    const base = `${f.startYear} और ${f.endYear} के बीच ${city} का औसत वार्षिक तापमान ${n1(f.meanTemp)}°C रहा। सबसे गर्म वर्ष ${f.warmestYear} (${n1(f.warmestTemp)}°C) और सबसे ठंडा वर्ष ${f.coolestYear} (${n1(f.coolestTemp)}°C) था।`;
    const recent = trendRecentHindi(f);
    if (level === 'beginner') {
      if (f.classification === 'supported') {
        return [
          base,
          warming
            ? `वार्षिक मानों में गर्म होने की प्रवृत्ति दिखती है: लगभग ${slope}°C प्रति दशक, यानी इस अवधि में कुल ${total}°C की वृद्धि।`
            : `वार्षिक मानों में ठंडा होने की प्रवृत्ति दिखती है: लगभग ${slope}°C प्रति दशक, यानी इस अवधि में कुल ${total}°C की कमी।`,
        ];
      }
      if (f.classification === 'partially_supported') {
        return [
          base,
          `वार्षिक मान ${warming ? 'गर्म होने' : 'ठंडा होने'} की ओर संकेत करते हैं (लगभग ${slope}°C प्रति दशक), लेकिन 95% विश्वास स्तर पर यह प्रवृत्ति स्पष्ट नहीं है, इसलिए दिशा अनिश्चित है।`,
        ];
      }
      return [
        base,
        `इस अवधि में कुल परिवर्तन केवल ${total}°C है, जो ASTRION की 0.2°C की व्यावहारिक सीमा से कम है; इसलिए चयनित आँकड़े औसत तापमान में स्पष्ट बदलाव का समर्थन नहीं करते।`,
      ];
    }
    if (level === 'student') {
      let trendSentence: string;
      if (f.classification === 'supported') {
        trendSentence = `न्यूनतम वर्ग रेखीय प्रवृत्ति ${warming ? 'वृद्धि' : 'कमी'} की ढलान ${warming ? '+' : '−'}${slope}°C प्रति दशक देती है (${ci}), और पूरी अवधि में कुल परिवर्तन ${s2(f.totalChange)}°C है। चूँकि विश्वास अंतराल में शून्य शामिल नहीं है, चयनित साक्ष्य ${warming ? 'गर्म होने' : 'ठंडा होने'} की दिशा का समर्थन करते हैं।`;
      } else if (f.classification === 'partially_supported') {
        trendSentence = `रेखीय प्रवृत्ति लगभग ${warming ? '+' : '−'}${slope}°C प्रति दशक है, लेकिन इसका ${ci} शून्य को शामिल करता है, इसलिए ASTRION इस निष्कर्ष को आंशिक रूप से समर्थित मानता है।`;
      } else {
        trendSentence = `अवधि में कुल परिवर्तन ${s2(f.totalChange)}°C है, जो 0.2°C की व्यावहारिक सीमा से कम है; इसलिए स्पष्ट बदलाव का दावा इस चयन से समर्थित नहीं है।`;
      }
      return [
        base,
        trendSentence,
        recent,
        'मौसम रोज़मर्रा की स्थिति है (जैसे किसी एक दिन की बारिश); यह प्रवृत्ति जलवायु का वर्णन करती है — कई वर्षों के वार्षिक औसत का पैटर्न।',
      ].filter(Boolean);
    }
    // advanced
    const r2Text = f.r2 === null ? 'R² उपलब्ध नहीं' : `R² = ${n2(f.r2)}`;
    const verdict =
      f.classification === 'supported'
        ? `चूँकि ${ci} में शून्य शामिल नहीं है, ${warming ? 'गर्म होने' : 'ठंडा होने'} की प्रवृत्ति चयनित साक्ष्यों से समर्थित है।`
        : f.classification === 'partially_supported'
          ? `चूँकि ${ci} में शून्य शामिल है, प्रवृत्ति केवल आंशिक रूप से समर्थित है।`
          : `कुल परिवर्तन की मात्रा 0.2°C की व्यावहारिक सीमा से कम है, इसलिए स्पष्ट परिवर्तन समर्थित नहीं है।`;
    return [
      `${f.startYear}–${f.endYear} के ${f.nYears} पूर्ण वर्षों पर वार्षिक औसत तापमान का साधारण न्यूनतम वर्ग प्रतिगमन (OLS) ${warming ? '+' : '−'}${slope}°C प्रति दशक की ढलान देता है (${ci}; t-वितरण, n − 2 स्वतंत्रता कोटि; ${r2Text})। पूरी अवधि में कुल समायोजित परिवर्तन ${s2(f.totalChange)}°C है। ${verdict}`,
      recent,
      `अपूर्ण वर्ष (जिनमें कोई दैनिक मान अनुपलब्ध है) प्रवृत्ति और विसंगति गणनाओं से बाहर रखे गए हैं; चयनित अवधि में ${f.missingDays} दैनिक तापमान रिकॉर्ड अनुपलब्ध थे।`,
      'ERA5 एक ग्रिड्ड पुनर्विश्लेषण (reanalysis) है जो लगभग 0.25° के ग्रिड सेल का मॉडल-आधारित अनुमान देता है; यह किसी मौसम केंद्र का सीधा माप नहीं है और इस श्रृंखला के लिए अनिश्चितता उपलब्ध नहीं है। यह विश्लेषण वर्णनात्मक है: स्थानीय प्रवृत्ति उसके कारण को सिद्ध नहीं करती और भविष्य का अनुमान नहीं देती।',
    ].filter(Boolean);
  }

  /* ------------------------------ English ------------------------------- */
  const base = `Between ${f.startYear} and ${f.endYear}, the average yearly temperature in ${city} was ${n1(f.meanTemp)}°C. The warmest year was ${f.warmestYear} (${n1(f.warmestTemp)}°C) and the coolest was ${f.coolestYear} (${n1(f.coolestTemp)}°C).`;
  const recent = trendRecentEnglish(f);

  if (level === 'beginner') {
    if (f.classification === 'supported') {
      return [
        base,
        warming
          ? `The yearly values show a warming trend of about ${slope}°C per decade — a total increase of ${total}°C across the period.`
          : `The yearly values show a cooling trend of about ${slope}°C per decade — a total decrease of ${total}°C across the period.`,
      ];
    }
    if (f.classification === 'partially_supported') {
      return [
        base,
        `The yearly values point to a ${warming ? 'warming' : 'cooling'} trend of about ${slope}°C per decade, but the trend is not statistically clear at 95% confidence, so the direction is uncertain.`,
      ];
    }
    return [
      base,
      `The total change over the period is only ${total}°C, which is smaller than the 0.2°C threshold ASTRION uses to describe a substantial change — so the evidence does not support saying the average temperature has clearly changed.`,
    ];
  }

  if (level === 'student') {
    let trendSentence: string;
    if (f.classification === 'supported') {
      trendSentence = `A least-squares linear trend gives ${warming ? '+' : '−'}${slope}°C per decade (${ci}), for a total change of ${s2(f.totalChange)}°C over the period. Because the confidence interval does not include zero, the ${warming ? 'warming' : 'cooling'} direction is supported by the selected evidence.`;
    } else if (f.classification === 'partially_supported') {
      trendSentence = `A linear trend of about ${warming ? '+' : '−'}${slope}°C per decade is visible, but its ${ci} includes zero, so ASTRION classifies this conclusion as partially supported.`;
    } else {
      trendSentence = `The total change over the period is ${s2(f.totalChange)}°C, below the 0.2°C practical-significance threshold, so a clear change is not supported by this selection.`;
    }
    return [
      base,
      trendSentence,
      recent,
      'Weather is what happens day to day (for example, one hot afternoon); this trend describes climate — the pattern of yearly averages over many years.',
    ].filter(Boolean);
  }

  // advanced
  const r2Text = f.r2 === null ? 'R² not available' : `R² = ${n2(f.r2)}`;
  const verdict =
    f.classification === 'supported'
      ? `Because the 95% confidence interval excludes zero, the ${warming ? 'warming' : 'cooling'} trend is supported by the selected evidence.`
      : f.classification === 'partially_supported'
        ? 'Because the 95% confidence interval includes zero, the trend is only partially supported.'
        : 'Because the total change is below the 0.2°C practical-significance threshold, a clear change is not supported.';
  return [
    `Ordinary least squares regression of annual mean temperature on calendar year across ${f.nYears} complete years gives a slope of ${signed(f.slopePerDecade)}°C per decade (${ci}; t distribution, n − 2 degrees of freedom; ${r2Text}). The total fitted change over the period is ${s2(f.totalChange)}°C. ${verdict}`,
    recent,
    `Incomplete years (any missing daily value) are excluded from the trend and anomaly calculations; ${f.missingDays} daily temperature records were missing within the selected range.`,
    'ERA5 is a gridded reanalysis that estimates conditions for a ~0.25° grid cell; it is model-based and not a direct station measurement, and no uncertainty estimate is available in this bundle. The analysis is descriptive: a local temperature trend does not establish its cause, and no future projection is produced.',
  ].filter(Boolean);
}

/* ----------------------- Investigation 2: rainfall ------------------------ */

export interface RainfallCompareFacts {
  cityAId: string;
  cityAName: string;
  cityBId: string;
  cityBName: string;
  startYear: number;
  endYear: number;
  meanA: number | null;
  meanB: number | null;
  nYearsA: number;
  nYearsB: number;
  yearsAWetter: number;
  yearsBWetter: number;
  yearsTied: number;
  sharedYears: number;
  missingDaysA: number;
  missingDaysB: number;
  classification: Classification;
}

export function explainRainfallCompare(f: RainfallCompareFacts, level: ExplanationLevel, lang: Language): string[] {
  const nameA = localCityName(f.cityAId, f.cityAName, lang);
  const nameB = localCityName(f.cityBId, f.cityBName, lang);

  if (f.classification === 'insufficient_data' || f.meanA === null || f.meanB === null) {
    if (lang === 'hi') {
      return [
        `दो शहरों की तुलना के लिए ASTRION को दोनों के लिए कम से कम 5 पूर्ण वर्षों का वर्षा डेटा चाहिए। वर्तमान चयन में ${nameA} के ${f.nYearsA} और ${nameB} के ${f.nYearsB} पूर्ण वर्ष हैं।`,
      ];
    }
    return [
      `ASTRION needs at least 5 complete years of rainfall data for both cities. The current selection has ${f.nYearsA} complete year${f.nYearsA === 1 ? '' : 's'} for ${nameA} and ${f.nYearsB} for ${nameB}, so a comparison is not yet supported.`,
    ];
  }

  const aWetter = f.meanA >= f.meanB;
  const wetName = aWetter ? nameA : nameB;
  const dryName = aWetter ? nameB : nameA;
  const wetMean = aWetter ? f.meanA : f.meanB;
  const dryMean = aWetter ? f.meanB : f.meanA;
  const diff = Math.abs(f.meanA - f.meanB);
  const pct = dryMean > 0 ? (diff / dryMean) * 100 : null;
  const wetYears = aWetter ? f.yearsAWetter : f.yearsBWetter;
  const otherYears = aWetter ? f.yearsBWetter : f.yearsAWetter;

  if (lang === 'hi') {
    const lead = `${f.startYear} और ${f.endYear} के बीच ${nameA} में औसतन ${n1(f.meanA)} मिमी और ${nameB} में औसतन ${n1(f.meanB)} मिमी वार्षिक वर्षा हुई (${f.nYearsA} और ${f.nYearsB} पूर्ण वर्षों के आधार पर)।`;
    const diffSentence = `${wetName} में औसतन प्रति वर्ष ${n1(diff)} मिमी अधिक वर्षा हुई${pct !== null ? `, जो ${dryName} की वर्षा का लगभग ${n1(pct)}% अधिक है` : ''}।`;
    const yearSentence = `जिन ${f.sharedYears} वर्षों में दोनों शहरों के पूर्ण रिकॉर्ड थे, उनमें ${wetName} ${wetYears} वर्षों में और ${dryName} ${otherYears} वर्षों में अधिक गीला रहा।`;
    if (level === 'beginner') {
      return [
        `${f.startYear} और ${f.endYear} के बीच ${wetName} में औसतन ${n1(wetMean)} मिमी और ${dryName} में औसतन ${n1(dryMean)} मिमी वार्षिक वर्षा हुई।`,
        `${wetName} में हर वर्ष औसतन लगभग ${n1(diff)} मिमी अधिक वर्षा हुई। ${wetName} ${f.sharedYears} में से ${wetYears} वर्षों में अधिक गीला रहा।`,
      ];
    }
    if (level === 'student') {
      return [
        lead,
        diffSentence,
        yearSentence,
        'वार्षिक कुल वर्षा हर वर्ष की दैनिक वर्षा को जोड़कर निकाली जाती है, और फिर चयनित वर्षों का औसत लिया जाता है — दैनिक वर्षा का औसत नहीं।',
      ];
    }
    return [
      lead,
      diffSentence,
      yearSentence,
      `ERA5 प्रति-दिन वर्षा के ग्रिड-सेल अनुमान हैं (लगभग 0.25° ग्रिड), स्थानीय वर्षा गाड़ी (rain gauge) के माप नहीं। केवल पूर्ण वर्ष (हर दिन का मान उपलब्ध) ही औसत में शामिल हैं; ${nameA} में ${f.missingDaysA} और ${nameB} में ${f.missingDaysB} दैनिक मान अनुपलब्ध थे। यह तुलना वर्षा की मात्रा के बारे में है — तीव्रता, सूखे या कारणों का विश्लेषण नहीं।`,
    ];
  }

  const lead = `Between ${f.startYear} and ${f.endYear}, ${nameA} received an average of ${n1(f.meanA)} mm of rain per year and ${nameB} received ${n1(f.meanB)} mm per year (based on ${f.nYearsA} and ${f.nYearsB} complete years).`;
  const diffSentence = `${wetName} received ${n1(diff)} mm more rain per year on average${pct !== null ? `, about ${n1(pct)}% more than ${dryName}` : ''}.`;
  const yearSentence = `In the ${f.sharedYears} year${f.sharedYears === 1 ? '' : 's'} where both cities had complete records, ${wetName} was wetter in ${wetYears} year${wetYears === 1 ? '' : 's'} and ${dryName} in ${otherYears}.`;

  if (level === 'beginner') {
    return [
      `Between ${f.startYear} and ${f.endYear}, ${wetName} received an average of ${n1(wetMean)} mm of rain per year, while ${dryName} received ${n1(dryMean)} mm per year.`,
      `${wetName} received about ${n1(diff)} mm more rain each year on average. ${wetName} was wetter in ${wetYears} of the ${f.sharedYears} years.`,
    ];
  }
  if (level === 'student') {
    return [
      lead,
      diffSentence,
      yearSentence,
      'Each yearly rainfall total is made by adding up the daily rainfall totals for the year; the yearly totals are then averaged. This is different from averaging daily rainfall.',
    ];
  }
  return [
    lead,
    diffSentence,
    yearSentence,
    `Daily rainfall is a gridded ERA5 reanalysis estimate (~0.25° grid cell), not a local rain-gauge measurement. Only complete years (every day present) are averaged; ${f.missingDaysA} daily values were missing for ${nameA} and ${f.missingDaysB} for ${nameB}. The comparison concerns rainfall amount only — not intensity, drought or causes.`,
  ];
}

/* --------------------- Investigation 3: baseline anomaly ------------------ */

export interface BaselineAnomalyFacts {
  cityId: string;
  cityName: string;
  baselineStart: number;
  baselineEnd: number;
  baselineMean: number | null;
  baselineYears: number;
  recentStart: number;
  recentEnd: number;
  recentMean: number | null;
  recentYears: number;
  recentAnomaly: number | null;
  aboveCount: number;
  missingDays: number;
  classification: Classification;
}

export function explainBaselineAnomaly(f: BaselineAnomalyFacts, level: ExplanationLevel, lang: Language): string[] {
  const city = localCityName(f.cityId, f.cityName, lang);
  const baselineLabel = `${f.baselineStart}–${f.baselineEnd}`;
  const recentLabel = `${f.recentStart}–${f.recentEnd}`;

  if (
    f.classification === 'insufficient_data' ||
    f.baselineMean === null ||
    f.recentMean === null ||
    f.recentAnomaly === null
  ) {
    if (lang === 'hi') {
      return [
        `इस तुलना के लिए आधार अवधि (${baselineLabel}) में कम से कम 10 और हाल की अवधि (${recentLabel}) में कम से कम 5 पूर्ण वर्ष चाहिए। वर्तमान चयन में क्रमशः ${f.baselineYears} और ${f.recentYears} पूर्ण वर्ष हैं।`,
      ];
    }
    return [
      `This comparison needs at least 10 complete years in the baseline period (${baselineLabel}) and at least 5 in the recent period (${recentLabel}). The current selection has ${f.baselineYears} and ${f.recentYears} complete years, so a conclusion is not supported.`,
    ];
  }

  const anomaly = f.recentAnomaly;
  const absAnomaly = n2(Math.abs(anomaly));
  const share = f.recentYears > 0 ? (f.aboveCount / f.recentYears) * 100 : 0;

  if (lang === 'hi') {
    const base = `आधार अवधि ${baselineLabel} का औसत वार्षिक तापमान ${n1(f.baselineMean)}°C था (${f.baselineYears} पूर्ण वर्ष)। हाल की अवधि ${recentLabel} का औसत ${n1(f.recentMean)}°C रहा (${f.recentYears} पूर्ण वर्ष)।`;
    const anomalySentence = `यानी हाल की अवधि आधार से ${absAnomaly}°C ${anomaly >= 0 ? 'अधिक गर्म' : 'अधिक ठंडी'} है (विसंगति ${s2(anomaly)}°C)।`;
    const countSentence = `हाल की अवधि के ${f.recentYears} में से ${f.aboveCount} वर्षों का औसत आधार औसत से ऊपर था।`;
    if (level === 'beginner') {
      return [
        `${city} में ${recentLabel} का औसत तापमान ${n1(f.recentMean)}°C रहा, जबकि ${baselineLabel} का आधार औसत ${n1(f.baselineMean)}°C था।`,
        `हाल की अवधि आधार से ${absAnomaly}°C ${anomaly >= 0 ? 'अधिक गर्म' : 'अधिक ठंडी'} है। ${f.recentYears} में से ${f.aboveCount} वर्ष आधार औसत से ऊपर थे।`,
      ];
    }
    if (level === 'student') {
      return [
        base,
        anomalySentence,
        countSentence,
        'आधार औसत (baseline) कई वर्षों का औसत है जिससे तुलना की जाती है। विसंगति (anomaly) बताती है कि कोई मान आधार से कितना ऊपर या नीचे है; आधार बदलने पर विसंगति का मान भी बदल सकता है।',
      ];
    }
    return [
      base,
      anomalySentence,
      countSentence,
      `ASTRION आधार से 0.3°C या अधिक के अंतर को तभी "समर्थित" मानता है जब हाल के कम से कम 70% वर्ष आधार औसत की उसी ओर हों; 0.15°C से कम अंतर को "समर्थित नहीं" माना जाता है। ${anomaly < 0 ? `ऊपर गिने गए वर्षों के स्थान पर नीचे के वर्षों का अनुपात ${n1(100 - share)}% है।` : `ऊपर के वर्षों का अनुपात ${n1(share)}% है।`}`,
      `केवल पूर्ण वर्ष शामिल हैं; चयनित अवधि में ${f.missingDays} दैनिक तापमान मान अनुपलब्ध थे। ERA5 ग्रिड्ड पुनर्विश्लेषण अनुमान है, सीधा स्टेशन माप नहीं। यह वर्णनात्मक तुलना है — यह कारण सिद्ध नहीं करती और भविष्य का अनुमान नहीं देती।`,
    ];
  }

  const base = `The baseline period ${baselineLabel} had a mean annual temperature of ${n1(f.baselineMean)}°C for ${city} (${f.baselineYears} complete years). The recent period ${recentLabel} averaged ${n1(f.recentMean)}°C (${f.recentYears} complete years).`;
  const anomalySentence = `The recent period is ${absAnomaly}°C ${anomaly >= 0 ? 'warmer' : 'cooler'} than the baseline (anomaly ${s2(anomaly)}°C).`;
  const countSentence = `${f.aboveCount} of the ${f.recentYears} recent years were above the baseline mean.`;

  if (level === 'beginner') {
    return [
      `For ${city}, the recent period ${recentLabel} averaged ${n1(f.recentMean)}°C, compared with the ${baselineLabel} baseline average of ${n1(f.baselineMean)}°C.`,
      `The recent period is ${absAnomaly}°C ${anomaly >= 0 ? 'warmer' : 'cooler'} than the baseline. ${f.aboveCount} of the ${f.recentYears} recent years were above the baseline mean.`,
    ];
  }
  if (level === 'student') {
    return [
      base,
      anomalySentence,
      countSentence,
      'A baseline is a long-term average used for comparison. An anomaly tells you how far a value is above or below that baseline — so changing the baseline changes the anomaly value.',
    ];
  }
  const consistentShare = anomaly >= 0 ? share : 100 - share;
  return [
    base,
    anomalySentence,
    countSentence,
    `ASTRION classifies a difference of at least 0.3°C as supported only when at least 70% of recent years fall on the same side of the baseline mean; differences below 0.15°C are classified as not supported, and values in between (or with inconsistent years) as partially supported. Here ${n1(consistentShare)}% of recent years fall on the ${anomaly >= 0 ? 'above-baseline' : 'below-baseline'} side.`,
    `Only complete years are included; ${f.missingDays} daily temperature values were missing within the selected range. ERA5 is a gridded reanalysis estimate, not a station measurement. This is a descriptive comparison: it does not establish a cause and makes no future projection.`,
  ];
}
