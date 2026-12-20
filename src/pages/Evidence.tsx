/**
 * Evidence Engine — interactive scientific experiment workspace.
 *
 * Six guided scientific questions, answered by a deterministic reasoning
 * engine. Every number comes from the bundled datasets; every conclusion is
 * classified with a documented rule; every answer states its evidence, missing
 * information and limitations. No language model is involved.
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  CloudSun,
  Copy,
  Download,
  FileJson,
  Info,
  ListChecks,
  MessageSquareText,
  NotebookPen,
  Orbit,
  Plus,
  Printer,
  RotateCcw,
  Save,
  ShieldQuestion,
  Sparkles,
  Square,
  Table2,
  Volume2,
  X,
} from 'lucide-react';
import type { AnnualClimateRecord, ClimateDataset, EvidenceResult, GuidedInvestigationId } from '../types';
import { readIntParam, usePageTitle, useUi } from '../app/hooks';
import {
  MAX_SELECTED_PLANETS,
  useActivity,
  useCompareStore,
  useDataStore,
  useInvestigations,
  usePreferences,
} from '../app/store';
import {
  DEFAULT_BASELINE,
  DEFAULT_CITY_B_ID,
  DEFAULT_CITY_ID,
  DEFAULT_PERIOD_SELECTION,
  DEFAULT_RANGE,
  DEFAULT_RECENT,
  GUIDED_INVESTIGATIONS,
  getGuidedMeta,
  keywordExamples,
  matchGuidedQuestion,
  runGuidedInvestigation,
  type GuidedRequest,
} from '../engine/reasoning';
import { aggregateAnnual, computeAnomalies } from '../engine/statistics/climate';
import { mean } from '../engine/statistics/core';
import {
  EARTH_PERIOD_DAYS,
  earthSizedPlanets,
  eqTempHistogram,
  getPlanet,
  getTrappistPlanets,
} from '../engine/space/exoplanets';
import { EvidenceChart, OrbitSchematic } from '../components/charts';
import { CitySelect, SegmentedControl, YearSelect } from '../components/controls';
import { GlossaryTerm } from '../components/glossary';
import { CLASSIFICATION_META, ClassificationBadge, ErrorState, LoadingBlock } from '../components/ui';
import { downloadText } from '../utils/download';
import { buildReadAloudText, speechLang } from '../utils/readAloud';
import { useReadAloud } from '../app/useReadAloud';
import { classNames, formatIsoDate, formatNumber, formatSigned, slugify } from '../utils/format';

const RULE_NOTES: Record<GuidedInvestigationId, { en: string[]; hi: string[] }> = {
  'climate-temperature-trend': {
    en: [
      'Annual mean temperature = arithmetic mean of that year’s daily mean temperatures. Only complete years (every day present) are used.',
      'Trend = ordinary least squares of annual mean temperature on calendar year; reported per decade with a 95% confidence interval from the t distribution (n − 2 degrees of freedom).',
      'Classification: fewer than 15 complete years → insufficient data; total fitted change below 0.2 °C → not supported; 95% CI excludes zero → supported; otherwise → partially supported.',
      'The 5-year curve is a trailing moving average shown only after 5 consecutive complete years.',
    ],
    hi: [
      'वार्षिक औसत तापमान = उस वर्ष के दैनिक औसत तापमानों का अंकगणितीय औसत। केवल पूर्ण वर्ष (हर दिन उपलब्ध) उपयोग होते हैं।',
      'प्रवृत्ति = कैलेंडर वर्ष पर वार्षिक औसत तापमान का साधारण न्यूनतम वर्ग (OLS) प्रतिगमन; प्रति दशक ढलान और t-वितरण (n − 2 स्वतंत्रता कोटि) से 95% विश्वास अंतराल।',
      'वर्गीकरण: 15 से कम पूर्ण वर्ष → अपर्याप्त डेटा; कुल समायोजित परिवर्तन 0.2 °C से कम → समर्थित नहीं; 95% अंतराल में शून्य नहीं → समर्थित; अन्यथा → आंशिक रूप से समर्थित।',
      '5-वर्षीय वक्र पूर्ववर्ती चल औसत है, जो लगातार 5 पूर्ण वर्ष पूरे होने पर ही दिखाया जाता है।',
    ],
  },
  'climate-rainfall-compare': {
    en: [
      'Each year’s rainfall total is the SUM of that year’s daily precipitation totals (mm) — never an average of daily rainfall.',
      'Mean annual rainfall = arithmetic mean of annual totals across complete years. Only years with every day present are used for both cities.',
      'Classification: fewer than 5 complete years for either city → insufficient data; difference below 5% of the drier city’s mean → partially supported; otherwise supported when the wetter city wins at least 60% of shared complete years and there are at least 5 shared years, else partially supported.',
      'The app checks rainy days (≥ 2.5 mm, IMD) in the Climate Lab, but the comparison itself uses rainfall totals only.',
    ],
    hi: [
      'प्रत्येक वर्ष का वर्षा कुल उस वर्ष की दैनिक वर्षा का योग (मिमी) है — दैनिक वर्षा का औसत कभी नहीं।',
      'औसत वार्षिक वर्षा = पूर्ण वर्षों के वार्षिक कुलों का अंकगणितीय औसत। दोनों शहरों के लिए केवल वे वर्ष उपयोग होते हैं जिनमें हर दिन उपलब्ध है।',
      'वर्गीकरण: किसी भी शहर के 5 से कम पूर्ण वर्ष → अपर्याप्त डेटा; अंतर अधिक शुष्क शहर के औसत का 5% से कम → आंशिक रूप से समर्थित; अन्यथा अधिक गीला शहर कम से कम 5 साझा वर्षों में से 60% या अधिक में अधिक गीला रहे तो समर्थित, वरना आंशिक रूप से समर्थित।',
      'ऐप क्लाइमेट लैब में वर्षा दिवस (≥ 2.5 मिमी, IMD) दिखाता है, परंतु यह तुलना केवल वर्षा कुलों पर आधारित है।',
    ],
  },
  'climate-baseline-anomaly': {
    en: [
      'Baseline mean = mean of annual mean temperatures over complete years inside the stated baseline period. Anomaly = value − baseline mean.',
      'Recent anomaly = mean annual temperature of complete years in the recent period minus the baseline mean.',
      'Classification: fewer than 10 complete baseline years or fewer than 5 recent years → insufficient data; |anomaly| < 0.15 °C → not supported; |anomaly| ≥ 0.3 °C and at least 70% of recent years on the same side of the baseline → supported; otherwise → partially supported.',
      'Changing the baseline changes the anomaly; the baseline is always printed next to the result.',
    ],
    hi: [
      'आधार औसत = बताई गई आधार अवधि के पूर्ण वर्षों के वार्षिक औसत तापमानों का औसत। विसंगति = मान − आधार औसत।',
      'हाल की विसंगति = हाल की अवधि के पूर्ण वर्षों के औसत वार्षिक तापमान से आधार औसत घटाकर।',
      'वर्गीकरण: आधार में 10 से कम या हाल की अवधि में 5 से कम पूर्ण वर्ष → अपर्याप्त डेटा; |विसंगति| < 0.15 °C → समर्थित नहीं; |विसंगति| ≥ 0.3 °C और कम से कम 70% हाल के वर्ष आधार की उसी ओर → समर्थित; अन्यथा → आंशिक रूप से समर्थित।',
      'आधार बदलने से विसंगति बदल जाती है; आधार सदैव परिणाम के साथ दिखाया जाता है।',
    ],
  },
  'space-earth-sized': {
    en: [
      'Working definition: “Earth-sized” = radius between 0.8 and 1.4 R⊕ (ASTRION convention, not an official NASA category).',
      'The archive row is used only if radius is reported; planets without an equilibrium-temperature estimate are excluded from the temperature summary and counted as missing.',
      'Equilibrium temperature is the archive’s blackbody estimate (pl_eqt), not a surface temperature. The 200–350 K band is a descriptive comparison range, not a habitability boundary.',
      'Conclusion = not supported when Earth-sized planets exist and carry temperature estimates that span far beyond Earth-like conditions. No causal or habitability claim is made.',
    ],
    hi: [
      'कार्य-परिभाषा: “पृथ्वी-आकार” = त्रिज्या 0.8 से 1.4 R⊕ के बीच (ASTRION की परंपरा, आधिकारिक NASA श्रेणी नहीं)।',
      'आर्काइव पंक्ति तभी उपयोग होती है जब त्रिज्या उपलब्ध हो; जिन ग्रहों का संतुलन तापमान अनुमान नहीं है वे तापमान सारांश से बाहर हैं और अनुपलब्ध गिने जाते हैं।',
      'संतुलन तापमान आर्काइव का ब्लैकबॉडी अनुमान (pl_eqt) है, सतह का तापमान नहीं। 200–350 K की सीमा वर्णनात्मक तुलना-श्रेणी है, निवास-योग्यता की सीमा नहीं।',
      'निष्कर्ष = समर्थित नहीं, जब पृथ्वी-आकार के ग्रह मौजूद हों और उनके तापमान अनुमान पृथ्वी-जैसी स्थितियों से बहुत दूर तक फैले हों। कोई कारण या निवास-योग्यता का दावा नहीं किया जाता।',
    ],
  },
  'space-trappist-differences': {
    en: [
      'All archive rows whose host star is TRAPPIST-1, ordered by orbital period (b → h).',
      'Ranges, hottest and coolest planets are computed only from non-null values; missing values are counted and reported.',
      'Incident stellar flux (S⊕) and equilibrium temperature (K) come directly from PSCompPars; uncertainties are shown in the Space Lab but not propagated here.',
      'The orbit illustration is schematic (circular orbits, spacing by relative orbital period) and is not to scale.',
    ],
    hi: [
      'आर्काइव की सभी पंक्तियाँ जिनका host star TRAPPIST-1 है, परिक्रमा काल के क्रम में (b → h)।',
      'परास, सबसे गर्म और सबसे ठंडा ग्रह केवल उपलब्ध (non-null) मानों से निकाले जाते हैं; अनुपलब्ध मान गिने और बताए जाते हैं।',
      'आपतित तारकीय फ्लक्स (S⊕) और संतुलन तापमान (K) सीधे PSCompPars से हैं; अनिश्चितताएँ स्पेस लैब में दिखती हैं, यहाँ आगे नहीं बढ़ाई जातीं।',
      'कक्षा-चित्रण योजनाबद्ध है (वृत्ताकार कक्षाएँ, सापेक्ष परिक्रमा काल के अनुसार अंतर) और पैमाने पर नहीं है।',
    ],
  },
  'space-shorter-period': {
    en: [
      'The selected planets are matched by exact name against the archive snapshot; unknown names are ignored.',
      'A planet is counted as shorter-period when its reported orbital period is less than Earth’s sidereal period of 365.256 days (1 au, reference constant).',
      'Planets without a reported period are excluded from the count, listed as missing, and downgrade the classification to partially supported.',
      'Classification: no planet with a period → insufficient data; any selected planet missing a period → partially supported; otherwise → supported. The result applies only to the selected planets.',
    ],
    hi: [
      'चयनित ग्रह आर्काइव स्नैपशॉट में सटीक नाम से मिलाए जाते हैं; अज्ञात नाम छोड़ दिए जाते हैं।',
      'ग्रह को कम-परिक्रमा-काल तब गिना जाता है जब उसका रिपोर्टेड परिक्रमा काल पृथ्वी के नक्षत्रीय काल 365.256 दिन (1 खगोलीय इकाई, संदर्भ स्थिरांक) से कम हो।',
      'बिना परिक्रमा काल वाले ग्रह गिनती से बाहर हैं, अनुपलब्ध सूची में हैं, और वर्गीकरण को आंशिक रूप से समर्थित कर देते हैं।',
      'वर्गीकरण: किसी ग्रह का काल नहीं → अपर्याप्त डेटा; कोई चयनित ग्रह बिना काल → आंशिक रूप से समर्थित; अन्यथा → समर्थित। परिणाम केवल चयनित ग्रहों पर लागू होता है।',
    ],
  },
};

const CARD_TITLES: Record<GuidedInvestigationId, { en: string; hi: string }> = {
  'climate-temperature-trend': { en: 'Is my city getting warmer?', hi: 'क्या मेरा शहर गर्म हो रहा है?' },
  'climate-rainfall-compare': { en: 'Which city receives more rain?', hi: 'किस शहर में अधिक वर्षा होती है?' },
  'climate-baseline-anomaly': { en: 'Does the baseline change the result?', hi: 'क्या आधार परिणाम बदल देता है?' },
  'space-earth-sized': { en: 'Does Earth-sized mean Earth-like?', hi: 'क्या पृथ्वी-आकार का अर्थ पृथ्वी-जैसा है?' },
  'space-trappist-differences': { en: 'How different are seven neighbouring worlds?', hi: 'सात पड़ोसी दुनियाँ कितनी भिन्न हैं?' },
  'space-shorter-period': { en: 'How long is a year on another planet?', hi: 'किसी अन्य ग्रह पर वर्ष कितना लंबा है?' },
};

const CONCLUSION_STYLES: Record<EvidenceResult['conclusion']['classification'], string> = {
  supported: 'border-accent/35 bg-success-soft',
  partially_supported: 'border-warn/40 bg-warn-soft',
  not_supported: 'border-danger/40 bg-danger-soft',
  insufficient_data: 'border-line bg-surface-2',
};

function kindIcon(kind: 'climate' | 'space') {
  return kind === 'climate' ? CloudSun : Orbit;
}

/* --------------------------- Mini library previews ----------------------- */

interface PreviewData {
  temps: number[];
  rainA: number | null;
  rainB: number | null;
  rainAName: string;
  rainBName: string;
  anomalyBars: number[];
  histCounts: number[];
  trappistRadii: (number | null)[];
  periodBars: { name: string; period: number | null }[];
}

function MiniPreview({ id, data }: { id: GuidedInvestigationId; data: PreviewData | null }) {
  if (!data) return <div className="h-12 w-full rounded-lg bg-surface-2" aria-hidden="true" />;
  if (id === 'climate-temperature-trend' || id === 'climate-baseline-anomaly') {
    const vals = id === 'climate-temperature-trend' ? data.temps : data.anomalyBars;
    if (vals.length < 2) return <div className="h-12 w-full rounded-lg bg-surface-2" aria-hidden="true" />;
    const min = Math.min(...vals);
    const max = Math.max(...vals);
    const span = max - min || 1;
    const pts = vals.map((v, i) => `${(i / (vals.length - 1)) * 118 + 1},${38 - ((v - min) / span) * 30}`);
    return (
      <svg viewBox="0 0 120 42" className="h-12 w-full" role="img" aria-label={id === 'climate-temperature-trend' ? 'Annual mean temperature preview' : 'Anomaly bars preview'}>
        {id === 'climate-baseline-anomaly' ? (
          <>
            <line x1="1" y1="23" x2="119" y2="23" stroke="var(--color-ink-soft)" strokeDasharray="3 3" strokeWidth="1" />
            <polyline points={pts.join(' ')} fill="none" stroke="#234A8C" strokeWidth="1.8" />
          </>
        ) : (
          <polyline points={pts.join(' ')} fill="none" stroke="#234A8C" strokeWidth="1.8" />
        )}
      </svg>
    );
  }
  if (id === 'climate-rainfall-compare') {
    const max = Math.max(data.rainA ?? 0, data.rainB ?? 0, 1);
    const hA = data.rainA !== null ? Math.max(3, (data.rainA / max) * 30) : 0;
    const hB = data.rainB !== null ? Math.max(3, (data.rainB / max) * 30) : 0;
    return (
      <svg viewBox="0 0 120 42" className="h-12 w-full" role="img" aria-label={`Mean annual rainfall preview: ${data.rainAName} and ${data.rainBName}`}>
        <rect x="26" y={38 - hA} width="24" height={hA} rx="2" fill="#5B84C4" />
        <rect x="70" y={38 - hB} width="24" height={hB} rx="2" fill="#A66B21" />
        <line x1="8" y1="38" x2="112" y2="38" stroke="#B9C5D1" strokeWidth="1" />
      </svg>
    );
  }
  if (id === 'space-earth-sized') {
    const max = Math.max(...data.histCounts, 1);
    return (
      <svg viewBox="0 0 120 42" className="h-12 w-full" role="img" aria-label="Equilibrium temperature histogram preview for Earth-sized planets">
        {data.histCounts.map((c, i) => {
          const h = c > 0 ? Math.max(2, (c / max) * 34) : 1;
          return <rect key={i} x={2 + i * 9.7} y={38 - h} width="7.4" height={h} rx="1.5" fill={i === 4 ? '#234A8C' : '#5B84C4'} opacity={c > 0 ? 0.9 : 0.25} />;
        })}
      </svg>
    );
  }
  if (id === 'space-trappist-differences') {
    return (
      <svg viewBox="0 0 120 42" className="h-12 w-full" role="img" aria-label="Seven TRAPPIST-1 planets drawn to proportional radius">
        {data.trappistRadii.map((r, i) => {
          const rad = r !== null ? Math.max(3, Math.min(9, r * 5.5)) : 3;
          return <circle key={i} cx={10 + i * 16.5} cy="22" r={rad} fill={i % 2 === 0 ? '#234A8C' : '#5B84C4'} opacity="0.88" />;
        })}
      </svg>
    );
  }
  const bars = data.periodBars;
  const maxLog = Math.log10(EARTH_PERIOD_DAYS + 1);
  return (
    <svg viewBox="0 0 120 42" className="h-12 w-full" role="img" aria-label="Selected planet orbital periods compared with Earth">
      <line x1="90" y1="4" x2="90" y2="38" stroke="#A66B21" strokeDasharray="3 3" strokeWidth="1.4" />
      {bars.slice(0, 5).map((b, i) => {
        const w = b.period !== null && b.period > 0 ? Math.max(3, (Math.log10(b.period + 1) / maxLog) * 74) : 2;
        return <rect key={b.name} x="6" y={6 + i * 6.5} width={w} height="4.4" rx="2" fill={b.period !== null && b.period < EARTH_PERIOD_DAYS ? '#234A8C' : '#5B84C4'} opacity={b.period === null ? 0.25 : 0.9} />;
      })}
    </svg>
  );
}

/* ---------------------- Signature baseline experiment -------------------- */

function BaselineExperiment({
  climate,
  cityId,
  recentStart,
  recentEnd,
  baselineStart,
  baselineEnd,
  onPick,
}: {
  climate: ClimateDataset;
  cityId: string;
  recentStart: number;
  recentEnd: number;
  baselineStart: number;
  baselineEnd: number;
  onPick: (start: number, end: number) => void;
}) {
  const { t, language, level } = useUi();
  const minYear = Number(climate.dates[0].slice(0, 4));
  const maxYear = Number(climate.dates[climate.dates.length - 1].slice(0, 4));
  const city = climate.cities.find((c) => c.id === cityId) ?? climate.cities[0];

  const annual: AnnualClimateRecord[] = useMemo(
    () => aggregateAnnual(city, climate.dates, minYear, maxYear),
    [city, climate.dates, minYear, maxYear],
  );
  const completeTemp = useMemo(() => annual.filter((r) => r.tempComplete && r.meanTemp !== null), [annual]);

  const presets = useMemo(() => {
    const candidates = [
      { start: minYear, end: minYear + 9 },
      { start: minYear, end: minYear + 19 },
      { start: minYear + 10, end: maxYear - 5 },
      { start: minYear, end: maxYear - 5 },
    ];
    const seen = new Set<string>();
    return candidates.filter((p) => {
      const key = `${p.start}-${p.end}`;
      if (seen.has(key) || p.start < minYear || p.end > maxYear || p.end - p.start + 1 < 10) return false;
      seen.add(key);
      return true;
    });
  }, [minYear, maxYear]);

  const baselineValues = completeTemp.filter((r) => r.year >= baselineStart && r.year <= baselineEnd).map((r) => r.meanTemp as number);
  const recentValues = completeTemp.filter((r) => r.year >= recentStart && r.year <= recentEnd).map((r) => r.meanTemp as number);
  const baselineMean = mean(baselineValues);
  const recentMean = mean(recentValues);
  const recentAnomaly = baselineMean !== null && recentMean !== null ? recentMean - baselineMean : null;

  const presetInfo = useMemo(
    () =>
      presets.map((p) => {
        const bVals = completeTemp.filter((r) => r.year >= p.start && r.year <= p.end).map((r) => r.meanTemp as number);
        const bMean = mean(bVals);
        const rMean = mean(completeTemp.filter((r) => r.year >= recentStart && r.year <= recentEnd).map((r) => r.meanTemp as number));
        const anomaly = bMean !== null && rMean !== null ? rMean - bMean : null;
        const outcome = runGuidedInvestigation(
          { id: 'climate-baseline-anomaly', cityId: city.id, baselineStart: p.start, baselineEnd: p.end, recentStart, recentEnd },
          { climate },
          language,
          level,
        );
        return {
          ...p,
          years: bVals.length,
          anomaly,
          classification: outcome.ok ? outcome.result.conclusion.classification : null,
        };
      }),
    [presets, completeTemp, recentStart, recentEnd, city.id, climate, language, level],
  );

  const W = 640;
  const H = 186;
  const padL = 38;
  const padR = 14;
  const padT = 14;
  const padB = 22;
  const firstYear = completeTemp[0]?.year ?? minYear;
  const lastYear = completeTemp[completeTemp.length - 1]?.year ?? maxYear;
  const allVals = completeTemp.map((r) => r.meanTemp as number).concat(baselineMean !== null ? [baselineMean] : []);
  const yMin = Math.min(...allVals) - 0.35;
  const yMax = Math.max(...allVals) + 0.35;
  const xOf = (year: number) => padL + ((year - firstYear) / Math.max(1, lastYear - firstYear)) * (W - padL - padR);
  const yOf = (value: number) => padT + (1 - (value - yMin) / Math.max(0.1, yMax - yMin)) * (H - padT - padB);
  const rawPath = completeTemp.map((r, i) => `${i === 0 ? 'M' : 'L'}${xOf(r.year).toFixed(1)},${yOf(r.meanTemp as number).toFixed(1)}`).join(' ');
  const refY = baselineMean !== null ? yOf(baselineMean) : padT;
  const recentX1 = xOf(Math.max(firstYear, recentStart));
  const recentX2 = xOf(Math.min(lastYear, recentEnd));
  const activePreset = presets.some((p) => p.start === baselineStart && p.end === baselineEnd);

  return (
    <section className="card mt-4 min-w-0 p-4 sm:p-5" aria-labelledby="baseline-exp-heading" data-testid="baseline-experiment">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="sci-label">{t('Dynamic baseline experiment', 'गतिशील आधार प्रयोग')}</p>
          <h3 id="baseline-exp-heading" className="mt-0.5 text-base font-semibold leading-snug text-ink">
            {t('Same raw series. Move the reference period.', 'वही कच्ची श्रृंखला। संदर्भ अवधि खिसकाइए।')}
          </h3>
        </div>
        <span className="badge bg-surface-2 text-ink-soft">{city.name}</span>
      </div>

      <div className="mt-3 flex flex-wrap gap-1.5" role="group" aria-label={t('Valid baseline periods', 'वैध आधार अवधि')}>
        {presetInfo.map((p) => {
          const active = p.start === baselineStart && p.end === baselineEnd;
          return (
            <button
              key={`${p.start}-${p.end}`}
              type="button"
              aria-pressed={active}
              onClick={() => onPick(p.start, p.end)}
              className={classNames(
                'rounded-xl border px-2.5 py-1.5 text-left text-[0.7rem] transition-colors',
                active ? 'border-accent/60 bg-success-soft/70 text-ink shadow-[var(--shadow-neu-inset)]' : 'border-line/70 bg-surface text-ink-soft hover:text-ink',
              )}
            >
              <span className="mono block font-semibold text-ink">
                {p.start}–{p.end}
              </span>
              <span className="mono mt-0.5 block text-[0.66rem]">
                {p.anomaly !== null ? `${formatSigned(p.anomaly, 2)} °C` : '—'}
              </span>
              {p.classification ? (
                <span className="mt-0.5 block text-[0.62rem] leading-tight text-ink-soft">{CLASSIFICATION_META[p.classification][language === 'hi' ? 'hi' : 'en']}</span>
              ) : null}
            </button>
          );
        })}
        {!activePreset ? (
          <span className="inline-flex items-center rounded-xl border border-accent/50 bg-success-soft/50 px-2.5 py-1.5 text-[0.66rem] font-medium text-ink">
            {t('Custom', 'कस्टम')}: {baselineStart}–{baselineEnd}
          </span>
        ) : null}
      </div>

      <div className="inset-field mt-3 overflow-hidden p-2">
        <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label={t(`Annual mean temperature line for ${city.name} with a moving baseline reference line at ${baselineMean !== null ? formatNumber(baselineMean, 2) : '—'} °C`, `${city.name} की वार्षिक औसत तापमान रेखा, गतिशील आधार संदर्भ रेखा ${baselineMean !== null ? formatNumber(baselineMean, 2) : '—'} °C पर`)}>
          {[0, 0.25, 0.5, 0.75, 1].map((f) => {
            const y = padT + f * (H - padT - padB);
            const val = yMax - f * (yMax - yMin);
            return (
              <g key={f}>
                <line x1={padL} y1={y} x2={W - padR} y2={y} stroke="rgba(82,100,116,0.18)" strokeDasharray="3 4" />
                <text x={padL - 6} y={y + 3} textAnchor="end" fontSize="9" fill="var(--color-ink-soft)" fontFamily='"IBM Plex Mono", monospace'>
                  {formatNumber(val, 1)}°
                </text>
              </g>
            );
          })}
          <rect
            x={recentX1}
            y={padT}
            width={Math.max(2, recentX2 - recentX1)}
            height={H - padT - padB}
            fill="rgba(166,107,33,0.08)"
            rx="3"
          />
          <text x={Math.min(recentX2, W - padR) - 2} y={padT + 11} textAnchor="end" fontSize="9" fill="#A66B21" fontFamily='"IBM Plex Mono", monospace'>
            {t('recent', 'हाल')} {recentStart}–{recentEnd}
          </text>
          <path d={rawPath} fill="none" stroke="#5B84C4" strokeWidth="1.8" strokeLinejoin="round" />
          {completeTemp.map((r) => (
            <circle key={r.year} cx={xOf(r.year)} cy={yOf(r.meanTemp as number)} r="2" fill="#5B84C4" opacity="0.6" />
          ))}
          <g className="baseline-ref-line" style={{ transform: `translateY(${refY}px)`, transition: 'transform 450ms cubic-bezier(0.22, 1, 0.36, 1)' }}>
            <line x1={padL} y1={0} x2={W - padR} y2={0} stroke="#234A8C" strokeWidth="2" strokeDasharray="7 4" />
            <rect x={W - padR - 136} y={-16} width="132" height="14" rx="4" fill="#234A8C" />
            <text x={W - padR - 70} y={-6} textAnchor="middle" fontSize="8.6" fill="#F1F5F9" fontFamily='"IBM Plex Mono", monospace'>
              {t('baseline', 'आधार')} {baselineMean !== null ? `${formatNumber(baselineMean, 2)} °C` : '—'}
            </text>
          </g>
          <text x={padL} y={H - 6} fontSize="9" fill="var(--color-ink-soft)" fontFamily='"IBM Plex Mono", monospace'>
            {firstYear}
          </text>
          <text x={W - padR} y={H - 6} textAnchor="end" fontSize="9" fill="var(--color-ink-soft)" fontFamily='"IBM Plex Mono", monospace'>
            {lastYear}
          </text>
        </svg>
      </div>

      <div className="mt-3 grid gap-2 sm:grid-cols-3">
        {[
          { label: t('Baseline mean', 'आधार औसत'), value: baselineMean !== null ? `${formatNumber(baselineMean, 2)} °C` : '—', hint: t(`${baselineValues.length} complete years`, `${baselineValues.length} पूर्ण वर्ष`) },
          { label: t('Recent mean', 'हाल का औसत'), value: recentMean !== null ? `${formatNumber(recentMean, 2)} °C` : '—', hint: `${recentStart}–${recentEnd}` },
          { label: t('Recalculated anomaly', 'पुनर्गणित विसंगति'), value: recentAnomaly !== null ? `${formatSigned(recentAnomaly, 2)} °C` : '—', hint: recentAnomaly !== null && Math.abs(recentAnomaly) >= 0.3 ? t('magnitude ≥ 0.3 °C', 'परिमाण ≥ 0.3 °C') : t('smaller magnitude', 'छोटा परिमाण') },
        ].map((item) => (
          <div key={item.label} className="surface-soft px-3 py-2">
            <p className="text-[0.64rem] font-semibold uppercase tracking-wide text-ink-soft">{item.label}</p>
            <p className="mono mt-0.5 text-base font-semibold text-ink">{item.value}</p>
            <p className="text-[0.66rem] text-ink-soft">{item.hint}</p>
          </div>
        ))}
      </div>

      <details className="mt-3 rounded-xl border border-line/60 bg-surface/60 px-3 py-2">
        <summary className="cursor-pointer text-xs font-semibold text-ink-soft">{t('Show formula', 'सूत्र दिखाइए')}</summary>
        <div className="mt-2 space-y-1 text-xs leading-relaxed text-ink-soft">
          <p className="mono text-ink">anomaly = recent mean − baseline mean</p>
          <p className="mono text-ink">
            {recentAnomaly !== null && baselineMean !== null && recentMean !== null
              ? `${formatSigned(recentAnomaly, 2)} °C = ${formatNumber(recentMean, 2)} °C − ${formatNumber(baselineMean, 2)} °C`
              : '—'}
          </p>
          <p>
            {t(
              `Only complete years inside each period enter the mean (baseline: ${baselineValues.length} years; recent: ${recentValues.length} years). Incomplete or future years are never used.`,
              `प्रत्येक अवधि के केवल पूर्ण वर्ष औसत में जाते हैं (आधार: ${baselineValues.length} वर्ष; हाल: ${recentValues.length} वर्ष)। अपूर्ण या भविष्य के वर्ष कभी उपयोग नहीं होते।`,
            )}
          </p>
        </div>
      </details>
    </section>
  );
}

/* --------------------------------- Page ---------------------------------- */

export default function EvidencePage() {
  const { t, language, level } = useUi();
  const setLevel = usePreferences((s) => s.setExplanationLevel);
  const [searchParams, setSearchParams] = useSearchParams();

  const climate = useDataStore((s) => s.climate);
  const exoplanets = useDataStore((s) => s.exoplanets);
  const climateStatus = useDataStore((s) => s.climateStatus);
  const exoplanetStatus = useDataStore((s) => s.exoplanetStatus);
  const climateError = useDataStore((s) => s.climateError);
  const exoplanetError = useDataStore((s) => s.exoplanetError);
  const ensureClimate = useDataStore((s) => s.ensureClimate);
  const ensureExoplanets = useDataStore((s) => s.ensureExoplanets);
  const retryClimate = useDataStore((s) => s.retryClimate);
  const retryExoplanets = useDataStore((s) => s.retryExoplanets);

  const planetSelection = useCompareStore((s) => s.planetSelection);
  const setPlanets = useCompareStore((s) => s.setPlanets);
  const saveInvestigation = useInvestigations((s) => s.saveInvestigation);
  const addRecent = useActivity((s) => s.addRecent);

  const [askText, setAskText] = useState('');
  const [askMessage, setAskMessage] = useState<{ tone: 'ok' | 'none'; text: string } | null>(null);
  const [savedId, setSavedId] = useState<string | null>(null);
  const [copyNote, setCopyNote] = useState<string | null>(null);
  const [planetQuery, setPlanetQuery] = useState('');
  const [planetError, setPlanetError] = useState<string | null>(null);
  const [showTable, setShowTable] = useState(true);
  const [hypotheses, setHypotheses] = useState<Record<string, string>>({});
  const { supported: speechSupported, speaking, speak, stop: stopSpeaking } = useReadAloud();

  usePageTitle(t('Evidence Engine', 'साक्ष्य इंजन'));

  useEffect(() => {
    void ensureClimate();
    void ensureExoplanets();
  }, [ensureClimate, ensureExoplanets]);

  const rawQ = searchParams.get('q');
  const activeId: GuidedInvestigationId = GUIDED_INVESTIGATIONS.some((m) => m.id === rawQ) ? (rawQ as GuidedInvestigationId) : 'climate-temperature-trend';
  const activeIndex = GUIDED_INVESTIGATIONS.findIndex((m) => m.id === activeId);

  const minYear = climate ? Number(climate.dates[0].slice(0, 4)) : DEFAULT_RANGE.startYear;
  const maxYear = climate ? Number(climate.dates[climate.dates.length - 1].slice(0, 4)) : DEFAULT_RANGE.endYear;

  const update = useCallback(
    (patch: Record<string, string | null>) => {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          for (const [key, value] of Object.entries(patch)) {
            if (value === null) next.delete(key);
            else next.set(key, value);
          }
          return next;
        },
        { replace: true },
      );
    },
    [setSearchParams],
  );

  const goToQuestion = useCallback(
    (id: GuidedInvestigationId) => {
      setAskMessage(null);
      setSavedId(null);
      setPlanetError(null);
      setSearchParams({ q: id }, { replace: true });
    },
    [setSearchParams],
  );

  const cityIdFrom = (raw: string | null, fallback: string): string => {
    if (climate && raw && climate.cities.some((c) => c.id === raw)) return raw;
    if (climate && !climate.cities.some((c) => c.id === fallback)) return climate.cities[0].id;
    return fallback;
  };

  const urlPlanets = searchParams.get('planets');
  const planetList = useMemo(() => {
    if (urlPlanets) return urlPlanets.split(',').map((s) => s.trim()).filter(Boolean);
    return planetSelection.length > 0 ? planetSelection : [...DEFAULT_PERIOD_SELECTION];
  }, [urlPlanets, planetSelection]);

  const request = useMemo<GuidedRequest>(() => {
    const p = searchParams;
    if (activeId === 'climate-temperature-trend') {
      return {
        id: activeId,
        cityId: cityIdFrom(p.get('city'), DEFAULT_CITY_ID),
        startYear: readIntParam(p, 'start', DEFAULT_RANGE.startYear, minYear, maxYear),
        endYear: readIntParam(p, 'end', DEFAULT_RANGE.endYear, minYear, maxYear),
        baselineStart: readIntParam(p, 'bstart', DEFAULT_BASELINE.startYear, minYear, maxYear),
        baselineEnd: readIntParam(p, 'bend', DEFAULT_BASELINE.endYear, minYear, maxYear),
      };
    }
    if (activeId === 'climate-rainfall-compare') {
      const a = cityIdFrom(p.get('a'), DEFAULT_CITY_ID);
      let b = cityIdFrom(p.get('b'), DEFAULT_CITY_B_ID);
      if (b === a && climate && climate.cities.length > 1) {
        b = climate.cities.find((c) => c.id !== a)?.id ?? b;
      }
      return {
        id: activeId,
        cityAId: a,
        cityBId: b,
        startYear: readIntParam(p, 'start', DEFAULT_RANGE.startYear, minYear, maxYear),
        endYear: readIntParam(p, 'end', DEFAULT_RANGE.endYear, minYear, maxYear),
      };
    }
    if (activeId === 'climate-baseline-anomaly') {
      return {
        id: activeId,
        cityId: cityIdFrom(p.get('city'), DEFAULT_CITY_ID),
        baselineStart: readIntParam(p, 'bstart', DEFAULT_BASELINE.startYear, minYear, maxYear),
        baselineEnd: readIntParam(p, 'bend', DEFAULT_BASELINE.endYear, minYear, maxYear),
        recentStart: readIntParam(p, 'rstart', DEFAULT_RECENT.startYear, minYear, maxYear),
        recentEnd: readIntParam(p, 'rend', DEFAULT_RECENT.endYear, minYear, maxYear),
      };
    }
    if (activeId === 'space-shorter-period') {
      return { id: activeId, planetNames: planetList };
    }
    return { id: activeId };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeId, searchParams, climate, minYear, maxYear, planetList]);

  const needsClimate = activeId.startsWith('climate');
  const datasetReady = needsClimate ? climateStatus === 'ready' && Boolean(climate) : exoplanetStatus === 'ready' && Boolean(exoplanets);
  const datasetLoading = needsClimate ? climateStatus === 'idle' || climateStatus === 'loading' : exoplanetStatus === 'idle' || exoplanetStatus === 'loading';
  const datasetError = needsClimate ? climateError : exoplanetError;

  const outcome = useMemo(() => {
    if (!datasetReady) return null;
    return runGuidedInvestigation(request, { climate, exoplanets }, language, level);
  }, [datasetReady, request, climate, exoplanets, language, level]);

  const result = outcome && outcome.ok ? outcome.result : null;
  const runError = outcome && !outcome.ok ? outcome.error : null;

  /* Data-backed previews for the six visual library cards. */
  const previewData = useMemo<PreviewData | null>(() => {
    if (!climate) return null;
    const jam = climate.cities.find((c) => c.id === 'jamshedpur') ?? climate.cities[0];
    const ran = climate.cities.find((c) => c.id === 'ranchi') ?? climate.cities[1] ?? jam;
    const jamAnnual = aggregateAnnual(jam, climate.dates, minYear, maxYear);
    const ranAnnual = aggregateAnnual(ran, climate.dates, minYear, maxYear);
    const completeTemp = jamAnnual.filter((r) => r.tempComplete && r.meanTemp !== null);
    const temps = completeTemp.map((r) => r.meanTemp as number);
    const rainA = mean(jamAnnual.filter((r) => r.precipComplete && r.precipTotal !== null).map((r) => r.precipTotal as number));
    const rainB = mean(ranAnnual.filter((r) => r.precipComplete && r.precipTotal !== null).map((r) => r.precipTotal as number));
    const anom = computeAnomalies(jamAnnual, 'meanTemp', 1991, Math.min(2010, maxYear));
    const anomalyBars = anom.points.map((p) => p.anomaly);
    const earthSized = exoplanets ? earthSizedPlanets(exoplanets.planets) : [];
    const histCounts = exoplanets ? eqTempHistogram(earthSized).map((b) => b.count) : [];
    const trappistRadii = exoplanets ? getTrappistPlanets(exoplanets.planets).map((p) => p.radius) : [];
    const periodBars = exoplanets
      ? DEFAULT_PERIOD_SELECTION.map((name) => {
          const p = getPlanet(exoplanets.planets, name);
          return { name, period: p?.period ?? null };
        })
      : [];
    return {
      temps,
      rainA,
      rainB,
      rainAName: jam.name,
      rainBName: ran.name,
      anomalyBars,
      histCounts,
      trappistRadii,
      periodBars,
    };
  }, [climate, exoplanets, minYear, maxYear]);

  /* Record a recent item and refresh the save confirmation when the investigation changes. */
  const resultKey = result ? `${result.id}|${result.question}|${result.conclusion.classification}|${language}` : '';

  /* Stop any read-aloud in progress when the spoken content changes (result, level or language). */
  useEffect(() => {
    stopSpeaking();
  }, [resultKey, level, stopSpeaking]);

  const onToggleReadAloud = () => {
    if (!result) return;
    if (speaking) {
      stopSpeaking();
      return;
    }
    const label = CLASSIFICATION_META[result.conclusion.classification][language === 'hi' ? 'hi' : 'en'];
    speak(buildReadAloudText(result, label, language), speechLang(language));
  };

  useEffect(() => {
    if (!result) return;
    addRecent({
      kind: 'evidence',
      title: language === 'hi' ? getGuidedMeta(result.id).shortHi : getGuidedMeta(result.id).shortEn,
      route: `/evidence?q=${result.id}`,
    });
    setSavedId(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resultKey]);

  const onAsk = (event: React.FormEvent) => {
    event.preventDefault();
    const text = askText.trim();
    if (text.length < 4) {
      setAskMessage({ tone: 'none', text: t('Type a longer question (at least a few words).', 'कम से कम कुछ शब्दों का प्रश्न लिखिए।') });
      return;
    }
    const match = matchGuidedQuestion(text);
    if (match) {
      goToQuestion(match.id);
      setAskMessage({
        tone: 'ok',
        text: t(
          `Keyword match → opened “${CARD_TITLES[match.id].en}”. This is a readable keyword matcher, not an AI model; review the result and adjust the controls if needed.`,
          `कीवर्ड मैच → “${CARD_TITLES[match.id].hi}” खुला। यह एक पठनीय कीवर्ड मैचर है, AI मॉडल नहीं; परिणाम देखिए और आवश्यकता हो तो नियंत्रण बदलिए।`,
        ),
      });
    } else {
      setAskMessage({
        tone: 'none',
        text: t(
          'Not supported: ASTRION can only answer its six guided questions. It does not have a language model or general knowledge base, so it will not guess. Pick one of the six questions below.',
          'समर्थित नहीं: ASTRION केवल अपने छह निर्देशित प्रश्नों का उत्तर दे सकता है। इसके पास भाषा मॉडल या सामान्य ज्ञान आधार नहीं है, इसलिए यह अनुमान नहीं लगाएगा। नीचे से छह प्रश्नों में से एक चुनिए।',
        ),
      });
    }
  };

  const onSave = () => {
    if (!result) return;
    const params: Record<string, string | number | boolean> = {};
    searchParams.forEach((value, key) => {
      if (key !== 'ask') params[key] = value;
    });
    params.q = result.id;
    const id = saveInvestigation({
      title: t(getGuidedMeta(result.id).shortEn, getGuidedMeta(result.id).shortHi),
      kind: 'evidence',
      question: result.question,
      route: '/evidence',
      params,
      findings: result.findings,
      conclusion: { classification: result.conclusion.classification, statement: result.conclusion.statement },
      explanation: result.explanation.join('\n\n'),
      limitations: [...result.missingInformation, ...result.limitations],
      sources: result.sources,
      periodLabel: result.periodLabel,
      units: language,
    });
    setSavedId(id);
  };

  const onCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopyNote(t('Link copied to clipboard.', 'लिंक क्लिपबोर्ड पर कॉपी हो गया।'));
    } catch {
      setCopyNote(t('Copying is blocked in this browser — copy the address bar URL instead.', 'इस ब्राउज़र में कॉपी करना अवरुद्ध है — कृपया एड्रेस बार का URL कॉपी करें।'));
    }
    window.setTimeout(() => setCopyNote(null), 4000);
  };

  const onDownloadTable = () => {
    if (!result) return;
    const escapeCell = (cell: string) => (/[",\n]/.test(cell) ? `"${cell.replace(/"/g, '""')}"` : cell);
    const csv = [result.evidenceColumns, ...result.evidenceRows].map((row) => row.map(escapeCell).join(',')).join('\n');
    downloadText(`astrion-evidence-${result.id}-${slugify(result.question)}.csv`, csv);
  };

  const onDownloadJson = () => {
    if (!result) return;
    downloadText(`astrion-evidence-${result.id}.json`, JSON.stringify(result, null, 2), 'application/json');
  };

  const onAddPlanet = () => {
    if (!exoplanets) return;
    const q = planetQuery.trim();
    if (!q) return;
    const match = exoplanets.planets.find((p) => p.name.toLowerCase() === q.toLowerCase());
    if (!match) {
      setPlanetError(t(`No planet named “${q}” exists in the archive snapshot. Pick a name from the suggestions.`, `आर्काइव स्नैपशॉट में “${q}” नाम का कोई ग्रह नहीं है। सुझावों में से नाम चुनिए।`));
      return;
    }
    if (planetList.includes(match.name)) {
      setPlanetError(t(`${match.name} is already selected.`, `${match.name} पहले से चयनित है।`));
      return;
    }
    if (planetList.length >= MAX_SELECTED_PLANETS) {
      setPlanetError(t(`You can compare up to ${MAX_SELECTED_PLANETS} planets. Remove one first.`, `आप अधिकतम ${MAX_SELECTED_PLANETS} ग्रहों की तुलना कर सकते हैं। पहले एक हटाइए।`));
      return;
    }
    const next = [...planetList, match.name];
    setPlanetError(null);
    setPlanetQuery('');
    setPlanets(next);
    update({ planets: next.join(',') });
  };

  const removePlanet = (name: string) => {
    const next = planetList.filter((n) => n !== name);
    setPlanetError(null);
    setPlanets(next);
    update({ planets: next.length > 0 ? next.join(',') : null });
  };

  const resetPlanets = () => {
    setPlanetError(null);
    setPlanets([...DEFAULT_PERIOD_SELECTION]);
    update({ planets: null });
  };

  const useLabSelection = () => {
    if (planetSelection.length === 0) return;
    setPlanetError(null);
    update({ planets: planetSelection.join(',') });
  };

  const planetSuggestions = useMemo(() => {
    if (!exoplanets) return [];
    const q = planetQuery.trim().toLowerCase();
    if (!q) return [];
    return exoplanets.planets
      .filter((p) => p.name.toLowerCase().includes(q))
      .slice(0, 40)
      .map((p) => p.name);
  }, [exoplanets, planetQuery]);

  const cities = climate?.cities ?? [];
  const prevMeta = GUIDED_INVESTIGATIONS[(activeIndex - 1 + GUIDED_INVESTIGATIONS.length) % GUIDED_INVESTIGATIONS.length];
  const nextMeta = GUIDED_INVESTIGATIONS[(activeIndex + 1) % GUIDED_INVESTIGATIONS.length];
  const climateRetrieved = climate ? formatIsoDate(climate.retrieval.retrievedAt.slice(0, 10)) : '';

  const tempReq = request.id === 'climate-temperature-trend' ? request : null;
  const rainReq = request.id === 'climate-rainfall-compare' ? request : null;
  const anomReq = request.id === 'climate-baseline-anomaly' ? request : null;

  const setupControls = needsClimate ? (
    <div className="inset-field p-3">
      {!climate ? (
        <p className="text-xs text-ink-soft">{t('Loading cities…', 'शहर लोड हो रहे हैं…')}</p>
      ) : tempReq ? (
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-[minmax(8.5rem,1.35fr)_repeat(4,minmax(0,1fr))]">
          <div className="col-span-2 sm:col-span-1">
            <CitySelect label={t('City', 'शहर')} value={tempReq.cityId} onChange={(city) => update({ city })} cities={cities} />
          </div>
          <YearSelect label={t('Start year', 'आरंभ वर्ष')} value={tempReq.startYear} onChange={(year) => update({ start: String(year) })} min={minYear} max={maxYear} />
          <YearSelect label={t('End year', 'अंतिम वर्ष')} value={tempReq.endYear} onChange={(year) => update({ end: String(year) })} min={minYear} max={maxYear} />
          <YearSelect label={t('Baseline start', 'आधार आरंभ')} value={tempReq.baselineStart} onChange={(year) => update({ bstart: String(year) })} min={minYear} max={maxYear} />
          <YearSelect label={t('Baseline end', 'आधार अंत')} value={tempReq.baselineEnd} onChange={(year) => update({ bend: String(year) })} min={minYear} max={maxYear} />
        </div>
      ) : rainReq ? (
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-[repeat(2,minmax(8.5rem,1.25fr))_repeat(2,minmax(0,0.85fr))]">
          <CitySelect label={t('City A', 'शहर A')} value={rainReq.cityAId} onChange={(city) => update({ a: city })} cities={cities} />
          <CitySelect label={t('City B', 'शहर B')} value={rainReq.cityBId} onChange={(city) => update({ b: city })} cities={cities} excludeId={rainReq.cityAId} />
          <YearSelect label={t('Start year', 'आरंभ वर्ष')} value={rainReq.startYear} onChange={(year) => update({ start: String(year) })} min={minYear} max={maxYear} />
          <YearSelect label={t('End year', 'अंतिम वर्ष')} value={rainReq.endYear} onChange={(year) => update({ end: String(year) })} min={minYear} max={maxYear} />
        </div>
      ) : anomReq ? (
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-[minmax(8.5rem,1.35fr)_repeat(4,minmax(0,1fr))]">
          <div className="col-span-2 sm:col-span-1">
            <CitySelect label={t('City', 'शहर')} value={anomReq.cityId} onChange={(city) => update({ city })} cities={cities} />
          </div>
          <YearSelect label={t('Baseline start', 'आधार आरंभ')} value={anomReq.baselineStart} onChange={(year) => update({ bstart: String(year) })} min={minYear} max={maxYear} />
          <YearSelect label={t('Baseline end', 'आधार अंत')} value={anomReq.baselineEnd} onChange={(year) => update({ bend: String(year) })} min={minYear} max={maxYear} />
          <YearSelect label={t('Recent start', 'हाल आरंभ')} value={anomReq.recentStart} onChange={(year) => update({ rstart: String(year) })} min={minYear} max={maxYear} />
          <YearSelect label={t('Recent end', 'हाल अंत')} value={anomReq.recentEnd} onChange={(year) => update({ rend: String(year) })} min={minYear} max={maxYear} />
        </div>
      ) : null}
      <p className="mt-2 text-[0.7rem] leading-relaxed text-ink-soft">
        {t(
          `ERA5 snapshot · retrieved ${climateRetrieved} · only complete years enter averages, trends and anomalies.`,
          `ERA5 स्नैपशॉट · ${climateRetrieved} को प्राप्त · औसत, प्रवृत्ति और विसंगतियों में केवल पूर्ण वर्ष।`,
        )}
      </p>
    </div>
  ) : null;

  const spaceSetup =
    activeId === 'space-shorter-period' && exoplanets ? (
      <div className="inset-field p-3">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-semibold text-ink">{t('Selected planets', 'चयनित ग्रह')}</span>
          <div className="flex flex-wrap gap-1.5">
            <button type="button" className="btn btn-secondary btn-sm" onClick={resetPlanets}>
              <RotateCcw size={13} aria-hidden="true" />
              {t('Reset to suggested 5', 'सुझाए 5 पर लौटें')}
            </button>
            {planetSelection.length > 0 ? (
              <button type="button" className="btn btn-secondary btn-sm" onClick={useLabSelection}>
                <Orbit size={13} aria-hidden="true" />
                {t('Use my Space Lab selection', 'स्पेस लैब का चयन उपयोग करें')}
              </button>
            ) : null}
          </div>
        </div>
        <ul className="mb-2.5 flex flex-wrap gap-1.5" aria-label={t('Selected planets', 'चयनित ग्रह')}>
          {planetList.map((name) => (
            <li key={name} className="inline-flex items-center gap-1 rounded-lg bg-surface px-2 py-0.5 text-xs font-semibold text-ink">
              {name}
              <button
                type="button"
                className="rounded p-0.5 text-ink-soft hover:bg-surface-2 hover:text-danger"
                onClick={() => removePlanet(name)}
                aria-label={t(`Remove ${name}`, `${name} हटाएँ`)}
              >
                <X size={13} aria-hidden="true" />
              </button>
            </li>
          ))}
          {planetList.length === 0 ? <li className="text-xs text-ink-soft">{t('No planets selected yet.', 'अभी कोई ग्रह चयनित नहीं है।')}</li> : null}
        </ul>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
          <div className="min-w-0 flex-1">
            <label htmlFor="planet-add" className="label">
              {t('Add a planet from the archive snapshot', 'आर्काइव स्नैपशॉट से ग्रह जोड़ें')}
            </label>
            <input
              id="planet-add"
              className="input"
              list="planet-suggestions"
              placeholder={t('Start typing, e.g. “Kepler-”, “TOI-”, “Proxima”', 'टाइप करें, जैसे “Kepler-”, “TOI-”, “Proxima”')}
              value={planetQuery}
              onChange={(event) => {
                setPlanetQuery(event.target.value);
                setPlanetError(null);
              }}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  event.preventDefault();
                  onAddPlanet();
                }
              }}
              aria-invalid={planetError ? 'true' : undefined}
              aria-describedby={planetError ? 'planet-add-error' : undefined}
            />
            <datalist id="planet-suggestions">
              {planetSuggestions.map((name) => (
                <option key={name} value={name} />
              ))}
            </datalist>
          </div>
          <button type="button" className="btn btn-primary sm:mb-[1px]" onClick={onAddPlanet} disabled={planetQuery.trim() === ''}>
            <Plus size={15} aria-hidden="true" />
            {t('Add planet', 'ग्रह जोड़ें')}
          </button>
        </div>
        {planetError ? (
          <p id="planet-add-error" className="mt-2 text-xs font-medium text-danger" role="alert">
            {planetError}
          </p>
        ) : null}
      </div>
    ) : null;

  const statusChips = [
    { key: 'dataset', label: t('Dataset', 'डेटासेट'), done: datasetReady },
    { key: 'computed', label: t('Evidence', 'साक्ष्य'), done: Boolean(result) },
    { key: 'conclusion', label: t('Conclusion', 'निष्कर्ष'), done: Boolean(result?.conclusion) },
  ];

  return (
    <div className="page-enter">
      <header className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <p className="sci-label mb-1">{t('Interactive experiment workspace', 'इंटरैक्टिव प्रयोग कार्यक्षेत्र')}</p>
          <h1 className="h-page text-ink">{t('Evidence Engine', 'साक्ष्य इंजन')}</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {statusChips.map((chip) => (
            <span
              key={chip.key}
              className={classNames(
                'inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[0.68rem] font-semibold',
                chip.done ? 'bg-success-soft text-accent-strong' : 'bg-surface-2 text-ink-soft',
              )}
            >
              <span className={classNames('h-1.5 w-1.5 rounded-full', chip.done ? 'bg-accent' : 'bg-ink-soft/40')} aria-hidden="true" />
              {chip.label}
            </span>
          ))}
          <Link to="/sources" className="btn btn-ghost btn-sm">
            <BookOpen size={14} aria-hidden="true" />
            {t('Methods', 'विधियाँ')}
          </Link>
        </div>
      </header>

      {/* Visual investigation library */}
      <section aria-label={t('Investigation library', 'जाँच पुस्तकालय')} className="mb-4">
        <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3" role="group" aria-label={t('Guided questions', 'निर्देशित प्रश्न')}>
          {GUIDED_INVESTIGATIONS.map((meta) => {
            const Icon = kindIcon(meta.kind);
            const active = meta.id === activeId;
            const title = CARD_TITLES[meta.id];
            return (
              <button
                key={meta.id}
                type="button"
                aria-pressed={active}
                data-testid={`guided-question-${meta.id}`}
                onClick={() => goToQuestion(meta.id)}
                className={classNames(
                  'flex min-w-0 items-center gap-3 rounded-2xl border px-3 py-2.5 text-left transition-colors',
                  active ? 'border-accent/60 bg-surface shadow-[var(--shadow-neu-inset)]' : 'border-white/60 bg-surface/75 shadow-[var(--shadow-neu-sm)] hover:bg-surface',
                )}
              >
                <span className="min-w-0 flex-1">
                  <span className={classNames('flex items-center gap-1.5 text-[0.64rem] font-semibold uppercase tracking-wide', active ? 'text-accent-strong' : 'text-ink-soft')}>
                    <Icon size={12} aria-hidden="true" />
                    {meta.kind === 'climate' ? t('Climate', 'जलवायु') : t('Space', 'अंतरिक्ष')}
                  </span>
                  <span className="mt-0.5 block text-[0.84rem] font-semibold leading-snug text-ink">{t(title.en, title.hi)}</span>
                </span>
                <span className="w-24 shrink-0 sm:w-28">
                  <MiniPreview id={meta.id} data={previewData} />
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Controls + ask */}
      <section className="mb-4 grid gap-3 lg:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]" aria-label={t('Experiment controls', 'प्रयोग नियंत्रण')}>
        <div className="card min-w-0 p-3.5 sm:p-4">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <span className="sci-label">{t('Experiment setup', 'प्रयोग सेटअप')}</span>
            <div className="flex items-center gap-2">
              <span className="text-[0.68rem] text-ink-soft">{t('Explanation', 'व्याख्या')}</span>
              <SegmentedControl
                label={t('Explanation level', 'व्याख्या स्तर')}
                value={level}
                onChange={setLevel}
                options={[
                  { value: 'beginner', label: t('Beginner', 'शुरुआती') },
                  { value: 'student', label: t('Student', 'विद्यार्थी') },
                  { value: 'advanced', label: t('Advanced', 'उन्नत') },
                ]}
              />
            </div>
          </div>
          {setupControls}
          {spaceSetup}
          <details className="group mt-2.5 rounded-xl border border-line/60 bg-surface/60 px-3 py-2">
            <summary className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-ink-soft">
              <ChevronRight size={14} aria-hidden="true" className="transition-transform group-open:rotate-90" />
              {t('Write a hypothesis before reading the result', 'परिणाम पढ़ने से पहले परिकल्पना लिखिए')}
            </summary>
            <label htmlFor="evidence-hypothesis" className="label mt-2">
              {t('What do you expect the data to show, and why?', 'आपको क्या लगता है डेटा क्या दिखाएगा, और क्यों?')}
            </label>
            <textarea
              id="evidence-hypothesis"
              className="input min-h-[3.5rem] w-full resize-y"
              value={hypotheses[activeId] ?? ''}
              onChange={(event) => setHypotheses((prev) => ({ ...prev, [activeId]: event.target.value }))}
              placeholder={t('Your prediction in your own words…', 'अपने शब्दों में आपका अनुमान…')}
            />
          </details>
        </div>

        <div className="card min-w-0 p-3.5 sm:p-4">
          <div className="mb-2 flex items-center gap-2">
            <MessageSquareText size={15} className="shrink-0 text-accent" aria-hidden="true" />
            <h2 id="ask-heading" className="text-xs font-semibold text-ink">
              {t('Ask in your own words', 'अपने शब्दों में पूछिए')}
            </h2>
            <span className="text-[0.64rem] text-ink-soft">{t('keyword matcher', 'कीवर्ड मैचर')}</span>
          </div>
          <form onSubmit={onAsk} className="flex flex-col gap-2">
            <label htmlFor="ask-input" className="sr-only">
              {t('Ask a question in your own words', 'अपने शब्दों में प्रश्न पूछें')}
            </label>
            <input
              id="ask-input"
              className="input w-full min-w-0"
              type="text"
              value={askText}
              onChange={(event) => setAskText(event.target.value)}
              placeholder={t('e.g. “Which city gets more rainfall?”', 'जैसे “किस शहर में अधिक वर्षा होती है?”')}
              autoComplete="off"
            />
            <button type="submit" className="btn btn-secondary self-start">
              <Sparkles size={14} aria-hidden="true" />
              {t('Match to a guided question', 'निर्देशित प्रश्न से मिलाएँ')}
            </button>
          </form>
          <div className="mt-2 flex flex-wrap items-center gap-1">
            {keywordExamples(language).slice(0, 3).map((example) => (
              <button
                key={example}
                type="button"
                className="rounded-md border border-line/70 bg-surface px-1.5 py-0.5 text-[0.65rem] text-ink-soft hover:text-ink"
                onClick={() => {
                  setAskText(example);
                  setAskMessage(null);
                }}
              >
                {example}
              </button>
            ))}
          </div>
          {askMessage ? (
            <div
              className={classNames(
                'mt-2 rounded-xl border px-2.5 py-1.5 text-[0.7rem] leading-relaxed',
                askMessage.tone === 'ok' ? 'border-accent/35 bg-success-soft text-ink' : 'border-warn/35 bg-warn-soft text-ink',
              )}
              role="status"
              data-testid="ask-message"
            >
              {askMessage.text}
            </div>
          ) : null}
        </div>
      </section>

      {/* Result workspace */}
      <section aria-label={t('Investigation result', 'जाँच परिणाम')} aria-live="polite" data-testid="evidence-result">
        {datasetLoading ? <LoadingBlock label={t('Loading the bundled scientific dataset…', 'बंडल वैज्ञानिक डेटासेट लोड हो रहा है…')} /> : null}
        {!datasetLoading && datasetError ? (
          <ErrorState
            title={t('The dataset could not be loaded', 'डेटासेट लोड नहीं हो सका')}
            message={datasetError}
            onRetry={() => void (needsClimate ? retryClimate() : retryExoplanets())}
          />
        ) : null}
        {!datasetLoading && !datasetError && runError ? <ErrorState title={t('The investigation could not run', 'जाँच नहीं चल सकी')} message={runError} /> : null}
        {result ? (
          <>
          <div className="grid items-start gap-4 xl:grid-cols-12">
            {/* 65–70%: interactive visualisation */}
            <div className="min-w-0 space-y-4 xl:col-span-8">
              <div className="space-y-4">
                <EvidenceChart spec={result.chart} />
                {result.chart.kind === 'trappist' ? <OrbitSchematic planets={result.chart.planets} /> : null}
              </div>

              {anomReq && climate ? (
                <BaselineExperiment
                  climate={climate}
                  cityId={anomReq.cityId}
                  recentStart={anomReq.recentStart}
                  recentEnd={anomReq.recentEnd}
                  baselineStart={anomReq.baselineStart}
                  baselineEnd={anomReq.baselineEnd}
                  onPick={(start, end) => update({ bstart: String(start), bend: String(end) })}
                />
              ) : null}

              {/* Conclusion */}
              <div className={classNames('rounded-2xl border p-4 sm:p-5 print-break-avoid', CONCLUSION_STYLES[result.conclusion.classification])} data-testid="conclusion-banner">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="section-label">{t('Conclusion', 'निष्कर्ष')}</p>
                  <ClassificationBadge classification={result.conclusion.classification} className="!bg-surface/85 !text-ink" />
                </div>
                <p className="mt-2 text-[0.95rem] font-medium leading-relaxed text-ink" data-testid="conclusion-statement">
                  {result.conclusion.statement}
                </p>
              </div>

              {/* Evidence table */}
              <div className="card min-w-0 p-4 sm:p-5">
                <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                  <h2 className="flex items-center gap-2 text-sm font-semibold">
                    <Table2 size={16} className="text-accent" aria-hidden="true" />
                    {t('Evidence table', 'साक्ष्य तालिका')}
                    <span className="mono text-[0.68rem] font-normal text-ink-soft">{result.evidenceRows.length} {t('rows', 'पंक्तियाँ')}</span>
                  </h2>
                  <div className="flex flex-wrap gap-1.5 no-print">
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => setShowTable((v) => !v)} aria-expanded={showTable}>
                      {showTable ? t('Hide table', 'तालिका छिपाएँ') : t('Show table', 'तालिका दिखाएँ')}
                    </button>
                    <button type="button" className="btn btn-ghost btn-sm" onClick={onDownloadTable}>
                      <Download size={14} aria-hidden="true" />
                      CSV
                    </button>
                  </div>
                </div>
                {showTable ? (
                  <div className="scroll-area max-h-72 rounded-xl border border-line/60" tabIndex={0} role="region" aria-label={t('Evidence table (scrollable)', 'साक्ष्य तालिका (स्क्रॉल करने योग्य)')}>
                    <table className="table-sci">
                      <thead className="sticky top-0 z-10 bg-surface-2">
                        <tr>
                          {result.evidenceColumns.map((col) => (
                            <th key={col} scope="col">
                              {col}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {result.evidenceRows.map((row, rowIndex) => (
                          <tr key={rowIndex}>
                            {row.map((cell, cellIndex) => (
                              <td key={cellIndex} className={classNames('whitespace-nowrap', /^[−+-]?[\d,.]/.test(cell) || cell === '—' ? 'mono' : '')}>
                                {cell}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p className="text-sm text-ink-soft">
                    {t(`${result.evidenceRows.length} rows hidden. Use “Show table” or download the CSV.`, `${result.evidenceRows.length} पंक्तियाँ छिपी हैं। “तालिका दिखाएँ” या CSV डाउनलोड करें।`)}
                  </p>
                )}
                <p className="mt-2 text-[0.7rem] text-ink-soft">
                  {t(`Source: ${result.datasetName}. Calculated values are ASTRION’s own.`, `स्रोत: ${result.datasetName}। गणना किए मान ASTRION के अपने हैं।`)}
                </p>
              </div>

              {/* Actions */}
              <div className="card flex flex-col gap-2.5 p-4 sm:p-5 no-print">
                <div className="flex flex-wrap items-center gap-2">
                  <button type="button" className="btn btn-primary" onClick={onSave} data-testid="save-investigation">
                    {savedId ? <Check size={16} aria-hidden="true" /> : <Save size={16} aria-hidden="true" />}
                    {savedId ? t('Saved', 'सहेजा गया') : t('Save investigation', 'जाँच सहेजें')}
                  </button>
                  <Link to="/investigations" className="btn btn-secondary">
                    <NotebookPen size={15} aria-hidden="true" />
                    {t('My Investigations', 'मेरी जाँचें')}
                  </Link>
                  <button type="button" className="btn btn-secondary" onClick={() => window.print()}>
                    <Printer size={15} aria-hidden="true" />
                    {t('Print report', 'रिपोर्ट प्रिंट करें')}
                  </button>
                  <button type="button" className="btn btn-secondary" onClick={() => void onCopyLink()}>
                    <Copy size={15} aria-hidden="true" />
                    {t('Copy link', 'लिंक कॉपी करें')}
                  </button>
                  <button type="button" className="btn btn-secondary" onClick={onDownloadJson}>
                    <FileJson size={15} aria-hidden="true" />
                    {t('JSON', 'JSON')}
                  </button>
                </div>
                {savedId ? (
                  <p className="text-sm text-accent-strong" role="status" data-testid="save-confirmation">
                    {t('Saved to My Investigations with your current language and level. Add notes there.', 'आपकी वर्तमान भाषा और स्तर के साथ मेरी जाँचें में सहेजा गया। वहाँ नोट्स जोड़िए।')}{' '}
                    <Link to="/investigations" className="underline underline-offset-2">
                      {t('Open saved investigations →', 'सहेजी जाँचें खोलें →')}
                    </Link>
                  </p>
                ) : null}
                {copyNote ? (
                  <p className="text-sm text-ink-soft" role="status">
                    {copyNote}
                  </p>
                ) : null}
              </div>
            </div>

            {/* 30–35%: evidence & findings */}
            <div className="min-w-0 space-y-4 xl:col-span-4">
              <div className="card p-4">
                <p className="section-label mb-1">{t('Question', 'प्रश्न')}</p>
                <h2 className="text-lg font-bold leading-snug tracking-tight" data-testid="result-question">
                  {result.question}
                </h2>
                <dl className="mt-2.5 space-y-1.5 text-xs">
                  <div className="flex gap-2">
                    <dt className="w-20 shrink-0 font-semibold text-ink-soft">{t('Dataset', 'डेटासेट')}</dt>
                    <dd className="min-w-0 text-ink">{result.datasetName}</dd>
                  </div>
                  <div className="flex gap-2">
                    <dt className="w-20 shrink-0 font-semibold text-ink-soft">{t('Scope', 'दायरा')}</dt>
                    <dd className="mono min-w-0 text-ink">{result.periodLabel}</dd>
                  </div>
                </dl>
                <details className="mt-2 text-xs text-ink-soft">
                  <summary className="cursor-pointer font-semibold">{t('About this dataset', 'इस डेटासेट के बारे में')}</summary>
                  <p className="mt-1.5 leading-relaxed">{result.datasetDescription}</p>
                </details>
              </div>

              <div className="card p-4 print-break-avoid">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <h2 className="flex items-center gap-1.5 text-sm font-semibold">
                    <BookOpen size={15} className="text-accent" aria-hidden="true" />
                    {t('Explanation', 'व्याख्या')}
                  </h2>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm no-print"
                      onClick={onToggleReadAloud}
                      disabled={!speechSupported || !result}
                      aria-pressed={speaking}
                      aria-label={
                        !speechSupported
                          ? t('Read aloud is not available in this browser', 'इस ब्राउज़र में पढ़कर सुनाना उपलब्ध नहीं है')
                          : undefined
                      }
                      title={
                        speechSupported
                          ? t('Read the result aloud', 'परिणाम पढ़कर सुनाइए')
                          : t('Read aloud is not available in this browser', 'इस ब्राउज़र में पढ़कर सुनाना उपलब्ध नहीं है')
                      }
                      data-testid="read-aloud"
                    >
                      {speaking ? <Square size={12} aria-hidden="true" /> : <Volume2 size={14} aria-hidden="true" />}
                      {speaking ? t('Stop', 'रोकें') : t('Read aloud', 'पढ़कर सुनाइए')}
                    </button>
                    <span className="badge bg-surface-2 text-[0.64rem] text-ink-soft">
                      {level === 'beginner' ? t('Beginner', 'शुरुआती') : level === 'student' ? t('Student', 'विद्यार्थी') : t('Advanced', 'उन्नत')}
                    </span>
                  </div>
                </div>
                <div className="space-y-2 text-sm leading-relaxed text-ink" data-testid="explanation-text">
                  {result.explanation.map((paragraph, index) => (
                    <p key={index}>{paragraph}</p>
                  ))}
                </div>
                <p className="mt-2.5 border-t border-line/60 pt-2 text-[0.68rem] leading-relaxed text-ink-soft">
                  {t(
                    'Template text generated from the computed numbers — no language model.',
                    'गणना की गई संख्याओं से बना टेम्पलेट पाठ — कोई भाषा मॉडल नहीं।',
                  )}
                </p>
              </div>

            </div>
          </div>

          <div className="card mt-4 p-4 sm:p-5">
            <h2 className="mb-2.5 flex items-center gap-1.5 text-sm font-semibold">
              <ListChecks size={15} className="text-accent" aria-hidden="true" />
              {t('Computed findings', 'गणना किए गए निष्कर्ष')}
            </h2>
            <dl className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4">
              {result.findings.map((finding, index) => (
                <div key={`${finding.label}-${index}`} className="inset-field min-w-0 px-3 py-2.5">
                  <dt className="text-[0.64rem] font-semibold uppercase tracking-wide text-ink-soft">{finding.label}</dt>
                  <dd className="mono mt-0.5 break-words text-[0.84rem] font-semibold leading-snug text-ink">{finding.value}</dd>
                  {finding.hint ? <dd className="mt-0.5 text-[0.66rem] leading-snug text-ink-soft">{finding.hint}</dd> : null}
                </div>
              ))}
            </dl>
          </div>

          <div className="mt-4 grid gap-4 md:grid-cols-3">
            <div className="card p-4">
              <h2 className="mb-1.5 flex items-center gap-1.5 text-sm font-semibold">
                <ShieldQuestion size={15} className="text-warn" aria-hidden="true" />
                {t('Missing information', 'अनुपलब्ध जानकारी')}
              </h2>
              <ul className="list-disc space-y-1 pl-4 text-xs leading-relaxed text-ink-soft">
                {result.missingInformation.map((item, index) => (
                  <li key={index}>{item}</li>
                ))}
              </ul>
            </div>

            <div className="card p-4">
              <h2 className="mb-1.5 flex items-center gap-1.5 text-sm font-semibold">
                <Info size={15} className="text-accent-2" aria-hidden="true" />
                {t('Limitations', 'सीमाएँ')}
              </h2>
              <ul className="list-disc space-y-1 pl-4 text-xs leading-relaxed text-ink-soft">
                {result.limitations.map((item, index) => (
                  <li key={index}>{item}</li>
                ))}
              </ul>
            </div>

            <div className="card p-4">
              <h2 className="mb-1.5 text-sm font-semibold">{t('Sources', 'स्रोत')}</h2>
              <ul className="space-y-1.5">
                {result.sources.map((source) => (
                  <li key={source.label} className="text-xs leading-relaxed">
                    {source.url.startsWith('#') ? (
                      <Link to={source.url.replace(/^#/, '')} className="font-medium text-accent-strong underline decoration-accent/40 underline-offset-2">
                        {source.label}
                      </Link>
                    ) : (
                      <a href={source.url} target="_blank" rel="noopener noreferrer" className="font-medium text-accent-strong underline decoration-accent/40 underline-offset-2">
                        {source.label}
                      </a>
                    )}
                    {source.note ? <span className="block text-[0.68rem] text-ink-soft">{source.note}</span> : null}
                  </li>
                ))}
              </ul>
            </div>
          </div>
          </>
        ) : null}
      </section>

      {/* Bottom methodology + navigation */}
      {result ? (
        <div className="mt-4 space-y-3">
          <details className="card group p-4 sm:p-5">
            <summary className="flex cursor-pointer items-center gap-2 text-sm font-semibold">
              <ChevronRight size={16} aria-hidden="true" className="transition-transform group-open:rotate-90" />
              {t('Methodology — how this result was computed', 'कार्यप्रणाली — यह परिणाम कैसे निकाला गया')}
            </summary>
            <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-ink-soft">
              {(language === 'hi' ? RULE_NOTES[result.id].hi : RULE_NOTES[result.id].en).map((note, index) => (
                <li key={index}>{note}</li>
              ))}
              <li>
                <Link to="/sources" className="font-medium text-accent-strong underline underline-offset-2">
                  {t('Full methods, formulas and thresholds', 'पूरी विधियाँ, सूत्र और सीमाएँ')}
                </Link>
              </li>
            </ul>
          </details>

          <nav className="flex flex-col justify-between gap-2 sm:flex-row no-print" aria-label={t('Other guided questions', 'अन्य निर्देशित प्रश्न')}>
            <button type="button" className="btn btn-secondary justify-start" onClick={() => goToQuestion(prevMeta.id)}>
              <ChevronLeft size={16} aria-hidden="true" />
              <span className="truncate">{t(CARD_TITLES[prevMeta.id].en, CARD_TITLES[prevMeta.id].hi)}</span>
            </button>
            <button type="button" className="btn btn-primary justify-between sm:justify-center" onClick={() => goToQuestion(nextMeta.id)} data-testid="next-question">
              <span className="truncate">{t('Next', 'अगला')}: {t(CARD_TITLES[nextMeta.id].en, CARD_TITLES[nextMeta.id].hi)}</span>
              <ChevronRight size={16} aria-hidden="true" />
            </button>
          </nav>
        </div>
      ) : null}

      {/* Quick links + glossary */}
      <section className="mt-4 grid gap-2 md:grid-cols-3 no-print">
        <Link to="/climate" className="card-flat flex items-center gap-2.5 px-3 py-2.5 transition-colors hover:bg-surface">
          <CloudSun size={17} className="shrink-0 text-accent" aria-hidden="true" />
          <span className="min-w-0">
            <span className="block truncate text-xs font-semibold">{t('Climate Lab', 'क्लाइमेट लैब')}</span>
            <span className="block truncate text-[0.68rem] text-ink-soft">{t('8 cities · 1991–2025', '8 शहर · 1991–2025')}</span>
          </span>
        </Link>
        <Link to="/space" className="card-flat flex items-center gap-2.5 px-3 py-2.5 transition-colors hover:bg-surface">
          <Orbit size={17} className="shrink-0 text-accent-2" aria-hidden="true" />
          <span className="min-w-0">
            <span className="block truncate text-xs font-semibold">{t('Space Lab', 'स्पेस लैब')}</span>
            <span className="block truncate text-[0.68rem] text-ink-soft">{t('6,488 exoplanets', '6,488 बाह्यग्रह')}</span>
          </span>
        </Link>
        <Link to="/sources" className="card-flat flex items-center gap-2.5 px-3 py-2.5 transition-colors hover:bg-surface">
          <BookOpen size={17} className="shrink-0 text-warn" aria-hidden="true" />
          <span className="min-w-0">
            <span className="block truncate text-xs font-semibold">{t('Sources & methods', 'स्रोत और विधियाँ')}</span>
            <span className="block truncate text-[0.68rem] text-ink-soft">{t('Formulas, thresholds, limits', 'सूत्र, सीमाएँ, बाधाएँ')}</span>
          </span>
        </Link>
      </section>
      <p className="mt-3 text-[0.68rem] leading-relaxed text-ink-soft">
        {t('Key ideas:', 'मुख्य विचार:')}{' '}
        <GlossaryTerm id="correlation-causation">{t('Correlation is not causation', 'सहसंबंध कारण नहीं है')}</GlossaryTerm> ·{' '}
        <GlossaryTerm id="practical-significance">{t('Practical-significance thresholds', 'व्यावहारिक-महत्व सीमाएँ')}</GlossaryTerm> ·{' '}
        <GlossaryTerm id="missing-data">{t('Missing data (null)', 'अनुपलब्ध डेटा (null)')}</GlossaryTerm>
      </p>
      <div className="sr-only" aria-live="polite">
        {result ? `${result.question} — ${CLASSIFICATION_META[result.conclusion.classification][language === 'hi' ? 'hi' : 'en']}` : ''}
      </div>
    </div>
  );
}
